import {
  AuthEnvironmentMaintainScope,
  AuthOrchestrationOperateScope,
  AuthProvidersManageScope,
  ProviderInstanceId,
  RoomCodexError,
  type RoomCodexInput,
} from "@t3tools/contracts";
import * as HostProcess from "@t3tools/shared/HostProcess";
import { resolveSpawnCommand } from "@t3tools/shared/shell";
import * as Client from "effect-codex-app-server/client";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";
import * as SecureRandom from "effect/crypto/SecureRandom";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import type { AuthenticatedSession } from "../auth/EnvironmentAuth.ts";
import * as ServerConfig from "../config.ts";
import { makeCodexChatGptAuth } from "./CodexChatGptAuth.ts";
import { chatGptModels } from "./CodexChatGptModels.ts";
import * as CodexInstallation from "./CodexInstallation.ts";
import { multiplayerProviderBlock } from "./ProviderInstanceRegistryHydration.ts";
import { buildCodexInitializeParams } from "./CodexProvider.ts";

const name = "T-Infinity";
const failure = () =>
  new RoomCodexError({ message: "Private Codex request failed. No fallback was used." });
export const ownsDesktop = (session: Pick<AuthenticatedSession, "subject" | "method" | "scopes">) =>
  session.subject === "desktop-bootstrap" &&
  (session.method === "bearer-access-token" || session.method === "dpop-access-token") &&
  (
    [AuthEnvironmentMaintainScope, AuthOrchestrationOperateScope, AuthProvidersManageScope] as const
  ).every((s) => session.scopes.includes(s));

export function makeTurnGate() {
  let current:
    | { ticket: string; session: string; account: string; models: readonly string[] }
    | undefined;
  return {
    issue(value: NonNullable<typeof current>) {
      current = value;
    },
    clear() {
      current = undefined;
    },
    consume(ticket: string, session: string, model: string) {
      if (
        !current ||
        current.session !== session ||
        current.ticket !== ticket ||
        !current.models.includes(model)
      )
        return;
      const account = current.account;
      current = undefined;
      return account;
    },
  };
}

const ask = Effect.fn("RoomCodex.ask")(function* (
  binary: string,
  model: string,
  prompt: string,
  accessToken: string,
) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  // Windows launchers can briefly keep SQLite files open after the child exits.
  const dir = yield* Effect.acquireRelease(
    fs.makeTempDirectory({ prefix: "tinfinity-codex-" }),
    (dir) =>
      fs.remove(dir, { recursive: true, force: true }).pipe(
        Effect.retry({ times: 20, schedule: Schedule.spaced("100 millis") }),
        Effect.catch(() => Effect.logWarning("Temporary Codex folder cleanup failed.")),
      ),
  );
  const cwd = path.join(dir, "empty");
  yield* fs.makeDirectory(cwd);
  const host = yield* HostProcess.Environment;
  const env: NodeJS.ProcessEnv = {
    CODEX_HOME: path.join(dir, "codex"),
    ACCESS_TOKEN: accessToken,
    HOME: dir,
    USERPROFILE: dir,
  };
  yield* fs.makeDirectory(path.join(dir, "codex"));
  for (const key of ["PATH", "SystemRoot", "ComSpec", "PATHEXT", "TEMP", "TMP", "TMPDIR", "LANG"])
    if (host[key]) env[key] = host[key];
  const config = [
    'model_provider="openai_chatgpt_plan"',
    'model_providers.openai_chatgpt_plan={name="ChatGPT plan",base_url="https://api.openai.com/v1",env_key="ACCESS_TOKEN",wire_api="responses",requires_openai_auth=false,supports_websockets=false}',
    'shell_environment_policy.inherit="none"',
    "features.shell_tool=false",
    "features.view_image=false",
    "features.goals=false",
    "features.multi_agent=false",
    "agents.enabled=false",
    'web_search="disabled"',
    'history.persistence="none"',
  ];
  const command = yield* resolveSpawnCommand(
    binary,
    ["app-server", "--listen", "stdio://", ...config.flatMap((c) => ["-c", c])],
    { env, extendEnv: false },
  );
  const child = yield* (yield* ChildProcessSpawner.ChildProcessSpawner).spawn(
    ChildProcess.make(command.command, command.args, {
      cwd,
      env,
      extendEnv: false,
      shell: command.shell,
      forceKillAfter: "2 seconds",
    }),
  );
  const context = yield* Layer.build(Client.layerChildProcess(child));
  const client = Context.get(context, Client.CodexAppServerClient);
  const init = buildCodexInitializeParams();
  yield* client.request("initialize", {
    ...init,
    clientInfo: { ...init.clientInfo, name, title: name },
  });
  yield* client.notify("initialized", undefined);
  const { thread } = yield* client.request("thread/start", {
    cwd,
    ephemeral: true,
    approvalPolicy: "never",
    sandbox: "read-only",
    model,
    modelProvider: "openai_chatgpt_plan",
  });
  const done = yield* Deferred.make<string, RoomCodexError>();
  let answer = "";
  yield* client.handleServerNotification("item/completed", ({ threadId, item }) =>
    Effect.sync(() => {
      if (threadId === thread.id && item.type === "agentMessage") answer = item.text;
    }),
  );
  yield* client.handleServerNotification("turn/completed", ({ threadId, turn }) =>
    Effect.sync(() => {
      if (threadId === thread.id)
        Deferred.doneUnsafe(
          done,
          turn.status === "completed" && answer.trim()
            ? Effect.succeed(answer)
            : Effect.fail(failure()),
        );
    }),
  );
  yield* client.request("turn/start", {
    threadId: thread.id,
    input: [{ type: "text", text: prompt, text_elements: [] }],
    model,
  });
  return yield* Effect.raceFirst(Deferred.await(done), client.awaitTermination);
});

const make = Effect.gen(function* () {
  const config = yield* ServerConfig.ServerConfig;
  const home = yield* HostProcess.HomeDirectory;
  const path = yield* Path.Path;
  const enabled =
    config.mode === "desktop" &&
    path.resolve(config.baseDir) === path.resolve(home, ".t-infinity") &&
    !!multiplayerProviderBlock(yield* HostProcess.Environment);
  const installation = yield* CodexInstallation.CodexInstallation;
  const auth = yield* makeCodexChatGptAuth({
    instanceId: ProviderInstanceId.make("tinfinity_room_codex"),
    agentName: name,
  });
  const gate = makeTurnGate();
  let busy = false;
  let cancellation: Deferred.Deferred<void> | undefined;
  const run = Effect.fn("RoomCodex.run")(function* (
    session: AuthenticatedSession,
    input: RoomCodexInput,
  ) {
    if (!enabled || !ownsDesktop(session)) return { state: "blocked" } as const;
    if (input.action === "cancel" && cancellation) {
      yield* Deferred.succeed(cancellation, undefined);
      return { state: "cancelled" } as const;
    }
    if (busy) return { state: "busy" } as const;
    busy = true;
    const task = Effect.gen(function* () {
      const owner = session.sessionId;
      const state = auth.controller.subscribe(owner);
      if (input.action === "ask") {
        const key = gate.consume(input.ticket, owner, input.model);
        if (!key || !input.prompt.trim()) return { state: "blocked" } as const;
        cancellation = yield* Deferred.make<void>();
        const execute = Effect.gen(function* () {
          const credentials = yield* auth.access;
          if (
            !credentials.scopes.includes("chatgpt.tokens.use.direct") ||
            key !== (yield* auth.profileKey(credentials))
          )
            return { state: "blocked" } as const;
          const executable = yield* Effect.option(installation.acquire());
          if (Option.isNone(executable)) return { state: "setup" } as const;
          const text = yield* ask(
            executable.value.executablePath,
            input.model,
            input.prompt,
            credentials.accessToken,
          );
          return { state: "answer", text } as const;
        });
        return yield* Effect.raceFirst(
          Effect.scoped(execute),
          Deferred.await(cancellation).pipe(Effect.as({ state: "cancelled" } as const)),
        ).pipe(Effect.timeout("3 minutes"));
      }
      gate.clear();
      if (input.action === "disconnect") {
        const signedOut = yield* auth.controller.logout(Effect.void);
        return { state: "signed-out", notice: signedOut.message ?? "Signed out." } as const;
      }
      if (input.action === "connect") {
        yield* auth.controller.start(owner, Effect.void, "chatgpt");
        const waiting = yield* state.pipe(
          Stream.filter((s) => s.phase === "waiting" || s.phase === "failed"),
          Stream.runHead,
          Effect.timeout("30 seconds"),
        );
        if (Option.isSome(waiting) && waiting.value.authorizationUrl)
          return { state: "open", url: waiting.value.authorizationUrl } as const;
        return { state: "failed" } as const;
      }
      const flow = Option.getOrThrow(yield* Stream.runHead(state));
      if (input.action === "cancel") {
        if (flow.flowId) yield* auth.controller.cancel(owner, flow.flowId);
        return { state: "cancelled" } as const;
      }
      if (flow.phase === "waiting" || flow.phase === "verifying" || flow.phase === "starting")
        return { state: "pending" } as const;
      if (Option.isNone(yield* auth.read)) return { state: "signed-out" } as const;
      const credentials = yield* auth.access;
      if (!credentials.scopes.includes("chatgpt.tokens.use.direct"))
        return { state: "blocked" } as const;
      const models = (yield* chatGptModels(credentials.accessToken, [])).map((m) => ({
        slug: m.slug,
        display_name: m.name,
      }));
      if (!models.length) return { state: "blocked" } as const;
      const ticket = SecureRandom.uuidV4Unsafe();
      gate.issue({
        ticket,
        session: owner,
        account: yield* auth.profileKey(credentials),
        models: models.map((m) => m.slug),
      });
      return { state: "ready", account: credentials.email ?? "ChatGPT", models, ticket } as const;
    });
    return yield* task.pipe(
      Effect.ensuring(
        Effect.sync(() => {
          busy = false;
          cancellation = undefined;
        }),
      ),
      Effect.catchCause(() => Effect.succeed({ state: "failed" } as const)),
    );
  });
  return { run };
});
export class RoomCodex extends Context.Service<RoomCodex, Effect.Success<typeof make>>()(
  "t3/provider/RoomCodex",
) {}
export const layer = Layer.effect(RoomCodex, make);
