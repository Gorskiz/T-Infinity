import {
  AuthEnvironmentMaintainScope,
  AuthFilesystemReadScope,
  AuthOrchestrationOperateScope,
  KeybindingsConfig,
  STATIC_KEYBINDING_COMMANDS,
  T3Appearance,
  T3Preferences,
  T3ModelPreferences,
  CommandId,
  DEFAULT_MODEL,
  DEFAULT_PROVIDER_INTERACTION_MODE,
  EnvironmentId,
  ProjectId,
  ProviderInstanceId,
  T3ImportError,
  type T3ImportInput,
  type T3ImportResult,
  ThreadId,
  type OrchestratorMcpImportedMessage,
} from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import * as NodeSqliteClient from "@t3tools/shared/nodeSqliteClient";
import { readPublishedThemes } from "../environmentTheme.ts";
import * as Schema from "effect/Schema";
import * as FileSystem from "effect/FileSystem";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as SqlClient from "effect/sql/SqlClient";
import * as SecureRandom from "effect/crypto/SecureRandom";
import type { AuthenticatedSession } from "../auth/EnvironmentAuth.ts";
import { ServerConfig } from "../config.ts";
import { ThreadImportService } from "../orchestration-v2/ThreadImportService.ts";
import { ProjectService } from "./ProjectService.ts";

type Selection = Extract<T3ImportInput, { action: "import" }>;
const isImportError = Schema.is(T3ImportError);
const failure = (message: string) => new T3ImportError({ message });

const preview = Effect.gen(function* () {
  const db = yield* SqlClient.SqlClient;
  const projects = yield* db<
    Selection["project"]
  >`SELECT project_id AS id, title, workspace_root AS workspaceRoot FROM projection_projects WHERE deleted_at IS NULL ORDER BY title COLLATE NOCASE`;
  const threads = yield* db<{
    id: ThreadId;
    projectId: ProjectId;
    title: string;
    updatedAt: string;
    archived: number;
  }>`
 SELECT t.thread_id AS id,t.project_id AS projectId,t.title,t.updated_at AS updatedAt,t.archived_at IS NOT NULL AS archived
 FROM orchestration_v2_projection_threads t JOIN projection_projects p ON t.project_id=p.project_id
 WHERE t.deleted_at IS NULL AND p.deleted_at IS NULL ORDER BY t.updated_at DESC`;
  return {
    action: "preview" as const,
    projects,
    threads: threads.map((t) => ({ ...t, archived: Boolean(t.archived) })),
  };
});

const readSelection = Effect.fn("T3Import.readSelection")(function* (input: Selection) {
  const db = yield* SqlClient.SqlClient;
  const [project] = yield* db<
    Selection["project"]
  >`SELECT project_id AS id,title,workspace_root AS workspaceRoot FROM projection_projects
 WHERE project_id=${input.project.id} AND workspace_root=${input.project.workspaceRoot} AND deleted_at IS NULL`;
  if (!project) return yield* failure("The source project changed. Refresh the preview.");
  if (!input.threadId) return { project, thread: null };
  const [thread] = yield* db<{
    title: string;
  }>`SELECT title FROM orchestration_v2_projection_threads
 WHERE thread_id=${input.threadId} AND project_id=${project.id} AND deleted_at IS NULL`;
  if (!thread)
    return yield* failure("This conversation no longer belongs to the selected project.");
  const messages = yield* db<OrchestratorMcpImportedMessage>`
 SELECT role,json_extract(payload_json,'$.text') AS text,created_at AS createdAt
 FROM orchestration_v2_projection_messages WHERE thread_id=${input.threadId}
 AND role IN ('user','assistant') AND streaming=0 AND length(trim(json_extract(payload_json,'$.text')))>0
 ORDER BY created_at,rowid`;
  if (messages.some((m) => typeof m.text !== "string" || !Number.isFinite(Date.parse(m.createdAt))))
    return yield* failure("This conversation contains an unsupported message.");
  if (!messages.length) return yield* failure("No completed messages were available.");
  return { project, thread: { id: input.threadId, title: thread.title, messages } };
});

const make = Effect.gen(function* () {
  const home = yield* HostProcess.HomeDirectory;
  const path = yield* Path.Path;
  const config = yield* ServerConfig;
  const projects = yield* ProjectService;
  const importer = yield* ThreadImportService;
  const crypto = yield* SecureRandom.SecureRandom;
  const fs = yield* FileSystem.FileSystem;
  const directory = path.join(home, ".t3", "userdata");
  const readJson = (file: string) =>
    fs
      .readFileString(path.join(directory, file))
      .pipe(Effect.flatMap(Schema.decodeUnknownEffect(Schema.fromJsonString(Schema.Unknown))));
  const source = NodeSqliteClient.layer({
    filename: path.join(home, ".t3", "userdata", "statev2.sqlite"),
    readonly: true,
  });
  const run = Effect.fn("T3Import.run")(function* (
    session: Pick<AuthenticatedSession, "subject" | "scopes">,
    input: T3ImportInput,
  ): Effect.fn.Return<T3ImportResult, T3ImportError> {
    if (
      config.mode !== "desktop" ||
      path.resolve(config.baseDir) !== path.resolve(home, ".t-infinity") ||
      session.subject !== "desktop-bootstrap" ||
      !(
        [
          AuthEnvironmentMaintainScope,
          AuthFilesystemReadScope,
          AuthOrchestrationOperateScope,
        ] as const
      ).every((scope) => session.scopes.includes(scope))
    ) {
      return yield* failure("Import requires the local T-Infinity desktop session.");
    }
    const readError = () =>
      failure(
        "Could not read the local T3 Code profile. Check that T3 Code is installed and up to date.",
      );
    if (input.action === "preview") {
      const catalog = yield* preview.pipe(Effect.provide(source), Effect.mapError(readError));
      const appearance = yield* readJson("client-settings.json").pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(T3Appearance)),
        Effect.orElseSucceed(() => null),
      );
      const preferences = yield* readJson("client-settings.json").pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(T3Preferences)),
        Effect.orElseSucceed(() => null),
      );
      const models = yield* readJson("settings.json").pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(T3ModelPreferences)),
        Effect.orElseSucceed(() => null),
      );
      const bindings = yield* readJson("keybindings.json").pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(KeybindingsConfig)),
        Effect.orElseSucceed(() => []),
      );
      const themes = yield* readPublishedThemes(path.join(directory, "themes")).pipe(
        Effect.provideService(FileSystem.FileSystem, fs),
      );
      return {
        ...catalog,
        preferences,
        models,
        appearance,
        keybindings: bindings.filter((rule) =>
          STATIC_KEYBINDING_COMMANDS.some((cmd) => cmd === rule.command),
        ),
        themes,
      };
    }
    const { project, thread } = yield* Effect.gen(function* () {
      const db = yield* SqlClient.SqlClient;
      return yield* db.withTransaction(readSelection(input));
    }).pipe(
      Effect.provide(source),
      Effect.mapError((e) => (isImportError(e) ? e : readError())),
    );
    const id = yield* crypto
      .uuidV4()
      .pipe(Effect.mapError(() => failure("Could not allocate a project ID.")));
    const target = yield* projects
      .bootstrap({
        projectId: ProjectId.make(id),
        commandId: CommandId.make("t-infinity:import:" + id),
        title: project.title,
        workspaceRoot: project.workspaceRoot,
        createWorkspaceRootIfMissing: false,
      })
      .pipe(
        Effect.mapError(() =>
          failure("Could not open the project folder. Check that it still exists."),
        ),
      );
    if (!thread)
      return {
        action: "import",
        projectId: target.project.id,
        threadId: null,
        created: target.created,
      };
    const result = yield* importer
      .importThread({
        source: {
          environmentId: EnvironmentId.make("environment:local-t3-code"),
          threadId: thread.id,
          handoffId: "t-infinity:local-copy:v1",
        },
        projectId: target.project.id,
        title: thread.title,
        messages: thread.messages,
        modelSelection: target.project.defaultModelSelection ?? {
          instanceId: ProviderInstanceId.make("codex"),
          model: DEFAULT_MODEL,
        },
        runtimeMode: "approval-required",
        interactionMode: DEFAULT_PROVIDER_INTERACTION_MODE,
        linkOrigin: undefined,
        localDesktopImport: true,
      })
      .pipe(Effect.mapError(() => failure("Could not save this conversation in T-Infinity.")));
    return {
      action: "import",
      projectId: result.projectId,
      threadId: result.threadId,
      created: result.created,
    };
  });
  return { run };
});

export class T3Import extends Context.Service<T3Import, Effect.Success<typeof make>>()(
  "t3/project/T3Import",
) {}
export const layer = Layer.effect(T3Import, make);
