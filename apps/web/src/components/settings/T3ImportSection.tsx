import { useAtomValue } from "@effect/atom-react";
import { useRouter } from "@tanstack/react-router";
import { scopeThreadRef } from "@t3tools/client-runtime/environment";
import { squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import {
  EnvironmentId,
  type T3ImportResult,
  type T3ImportInput,
  type ThreadId,
} from "@t3tools/contracts";
import { useRef, useState } from "react";
import { T, useGT } from "gt-react";
import { updateClientSettings } from "../../hooks/useSettings";
import { importT3 } from "../../state/agentSessions";
import { hostEnvironmentIdAtom } from "../../state/primaryEnvironment";
import { serverEnvironment } from "../../state/server";
import { useAtomCommand } from "../../state/use-atom-command";
import { buildThreadRouteParams } from "../../threadRoutes";
import { getCustomThemes, installCustomTheme, publishedThemeDefinitions } from "../../themePalette";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogPopup,
  DialogPanel,
  DialogFooter,
} from "../ui/dialog";
import { Input } from "../ui/input";
import { SettingsRow, SettingsSection } from "./settingsLayout";

type Preview = Extract<T3ImportResult, { action: "preview" }>;
type Job = Extract<T3ImportInput, { action: "import" }>;
type Project = Job["project"];

export function T3ImportSection({ environmentId }: { environmentId: EnvironmentId | null }) {
  const host = useAtomValue(hostEnvironmentIdAtom);
  return host && (!environmentId || environmentId === host) ? (
    <LocalImport key={host} environmentId={EnvironmentId.make(host)} />
  ) : null;
}

function LocalImport({ environmentId }: { environmentId: EnvironmentId }) {
  const gt = useGT();
  const allowed = useAtomValue(importT3.permissionAtom(environmentId));
  const request = useAtomCommand(importT3, { reportFailure: false });
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const saveModels = useAtomCommand(serverEnvironment.updateSettings, { reportFailure: false });
  const saveRule = useAtomCommand(serverEnvironment.upsertKeybinding, { reportFailure: false });
  const stop = useRef(false);
  const [status, setStatus] = useState("");
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState(new Set<string>());
  const [preferences, setPreferences] = useState(false);
  const [models, setModels] = useState(false);
  const [appearance, setAppearance] = useState(false);
  const [themes, setThemes] = useState(false);
  const [shortcuts, setShortcuts] = useState(false);
  const [limit, setLimit] = useState(40);
  if (!allowed) return null;
  const scan = async () => {
    setOpen(true);
    setPreview(null);
    setError("");
    setStatus("");
    setBusy(true);
    setSelected(new Set());
    setFilter("");
    setLimit(40);
    setAppearance(false);
    setPreferences(false);
    setModels(false);
    setThemes(false);
    setShortcuts(false);
    try {
      const response = await request({ environmentId, input: { action: "preview" } });
      if (response._tag !== "Success") throw squashAtomCommandFailure(response);
      if (response.value.action === "preview") setPreview(response.value);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : gt`Cannot read your local T3 Code profile.`,
      );
    } finally {
      setBusy(false);
    }
  };
  const projects = new Map(preview?.projects.map((p) => [p.id, p]));
  const jobs: Job[] = [];
  const covered = new Set<string>();
  for (const thread of preview?.threads ?? []) {
    const project = projects.get(thread.projectId);
    if (project && selected.has("t" + thread.id)) {
      jobs.push({ action: "import", project, threadId: thread.id });
      covered.add(project.id);
    }
  }
  for (const project of projects.values())
    if (selected.has("p" + project.id) && !covered.has(project.id))
      jobs.push({ action: "import", project, threadId: null });
  const run = async (items: Job[], continueChat: boolean) => {
    if (!preview || busy) return;
    stop.current = false;
    setBusy(true);
    setError("");
    setStatus("");
    let created = 0,
      existing = 0,
      failed = 0;
    const errors: string[] = [];
    try {
      for (const item of items) {
        if (stop.current) break;
        setStatus(gt`Importing ${created + existing + failed + 1} of ${items.length}`);
        const result = await request({ environmentId, input: item });
        if (result._tag !== "Success") {
          const cause = squashAtomCommandFailure(result);
          failed++;
          if (errors.length < 3)
            errors.push(
              item.project.title +
                " · " +
                (cause instanceof Error ? cause.message : gt`Import failed`),
            );
          continue;
        }
        if (result.value.action !== "import") continue;
        if (result.value.created) created++;
        else existing++;
        if (continueChat && result.value.threadId) {
          setOpen(false);
          await router.navigate({
            to: "/$environmentId/$threadId",
            params: buildThreadRouteParams(scopeThreadRef(environmentId, result.value.threadId)),
          });
          return;
        }
      }
      if (!continueChat && !stop.current) {
        if (preferences || appearance)
          await updateClientSettings({
            ...(preferences && preview.preferences),
            ...(appearance && preview.appearance),
          });
        if (models && preview.models) {
          const saved = await saveModels({ environmentId, input: { patch: preview.models } });
          if (saved._tag !== "Success") throw squashAtomCommandFailure(saved);
        }
        if (themes)
          for (const theme of publishedThemeDefinitions(preview.themes)) {
            if (!getCustomThemes().some((t) => t.id === theme.id)) installCustomTheme(theme);
          }
        if (shortcuts)
          for (const rule of preview.keybindings) {
            if (stop.current) break;
            const result = await saveRule({ environmentId, input: rule });
            if (result._tag !== "Success") throw squashAtomCommandFailure(result);
          }
      }
      setStatus(
        (stop.current ? gt`Stopped. ` : gt`Finished. `) +
          gt`${created} new, ${existing} already imported, ${failed} failed.`,
      );
      setError(errors.join("\n"));
    } catch (cause) {
      setStatus("");
      setError(
        cause instanceof Error ? cause.message : gt`Import stopped. Retry to skip existing copies.`,
      );
    } finally {
      setBusy(false);
    }
  };
  const query = filter.trim().toLowerCase().replaceAll("%3a", ":");
  const matches = (p: Project) =>
    [p.title, p.workspaceRoot, p.id].some((v) => v.toLowerCase().includes(query));
  const visible =
    preview?.threads.filter((t) => {
      const p = projects.get(t.projectId);
      return (
        p &&
        (matches(p) ||
          t.title.toLowerCase().includes(query) ||
          t.id.toLowerCase().includes(query) ||
          query.includes(t.id.toLowerCase()))
      );
    }) ?? [];
  const folders = preview?.projects.filter(matches) ?? [];
  const toggle = (ids: string[], on: boolean) =>
    setSelected((before) => {
      const next = new Set(before);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  const projectKeys = (p: Project) => [
    "p" + p.id,
    ...(preview?.threads.filter((t) => t.projectId === p.id).map((t) => "t" + t.id) ?? []),
  ];
  const chooseThread = (p: Project, threadId: ThreadId) =>
    run([{ action: "import", project: p, threadId }], true);
  return (
    <SettingsSection id="t-infinity-import" title={gt`T3 Code Infinity (Multiplayer Fork)`}>
      <SettingsRow
        title={gt`Import from T3 Code`}
        description={gt`Copy local conversations or continue one in a private T-Infinity thread.`}
        control={
          <Button variant="outline" size="sm" onClick={() => void scan()}>
            <T>Review import</T>
          </Button>
        }
      />
      <Dialog
        open={open}
        onOpenChange={(value) => {
          if (!busy) setOpen(value);
        }}
      >
        <DialogPopup className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              <T>Import from T3 Code</T>
            </DialogTitle>
            <p className="text-sm text-muted-foreground">
              <T>
                Copies completed user and assistant text once. Both apps use the same files. Threads
                open at the project root, without worktrees, attachments, credentials or running
                agents. Existing copies stay unchanged.
              </T>
            </p>
          </DialogHeader>
          <DialogPanel>
            {preview ? (
              <div className="space-y-3 text-sm">
                <Input
                  placeholder={gt`Search projects or conversations, or paste a thread ID`}
                  aria-label={gt`Search T3 Code`}
                  value={filter}
                  disabled={busy}
                  onChange={(e) => {
                    setFilter(e.target.value);
                    setLimit(40);
                  }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      toggle(
                        [...folders.map((p) => "p" + p.id), ...visible.map((t) => "t" + t.id)],
                        true,
                      )
                    }
                  >
                    {query ? gt`Select matches` : gt`Select all`}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => setSelected(new Set())}
                  >
                    <T>Clear selection</T>
                  </Button>
                  <span className="text-muted-foreground">{gt`${visible.length} conversations`}</span>
                </div>
                <details>
                  <summary className="cursor-pointer">{gt`Projects (${folders.length})`}</summary>
                  {folders.map((p) => (
                    <div className="flex items-center gap-2 py-1" key={p.id}>
                      <Checkbox
                        aria-label={p.title}
                        disabled={busy}
                        checked={selected.has("p" + p.id)}
                        onCheckedChange={(v) => toggle(["p" + p.id], v)}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate">{p.title}</div>
                        <div className="break-all text-xs text-muted-foreground">
                          {p.workspaceRoot}
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => toggle(projectKeys(p), true)}
                      >
                        <T>Select with chats</T>
                      </Button>
                    </div>
                  ))}
                </details>
                <div className="max-h-[36vh] overflow-y-auto divide-y divide-border">
                  {visible.slice(0, limit).map((t) => {
                    const p = projects.get(t.projectId);
                    return p ? (
                      <div key={t.id} className="flex items-center gap-3 py-2">
                        <Checkbox
                          disabled={busy}
                          checked={selected.has("t" + t.id)}
                          aria-label={t.title}
                          onCheckedChange={(v) => toggle(["t" + t.id], v)}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="line-clamp-2 break-words font-medium">{t.title}</div>
                          <div className="break-all text-xs text-muted-foreground">
                            {p.title} · {t.updatedAt.slice(0, 10)} {t.archived ? gt`Archived` : ""}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void chooseThread(p, t.id)}
                        >
                          <T>Continue in T-Infinity</T>
                        </Button>
                      </div>
                    ) : null;
                  })}
                  {visible.length > limit && (
                    <Button size="sm" variant="ghost" onClick={() => setLimit(limit + 40)}>
                      <T>Show more</T>
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap gap-4 border-t pt-3">
                  {preview.preferences && (
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={preferences}
                        disabled={busy}
                        onCheckedChange={setPreferences}
                      />
                      <T>Chat, sidebar, browser, voice and general preferences</T>
                    </label>
                  )}
                  {preview.models && Object.keys(preview.models).length > 0 && (
                    <label className="flex items-center gap-2">
                      <Checkbox checked={models} disabled={busy} onCheckedChange={setModels} />
                      <T>Model defaults, favorites and thread preferences</T>
                    </label>
                  )}
                  {preview.appearance && (
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={appearance}
                        disabled={busy}
                        onCheckedChange={setAppearance}
                      />
                      <T>Replace display preferences</T>
                    </label>
                  )}
                  {preview.themes.length > 0 && (
                    <label className="flex items-center gap-2">
                      <Checkbox checked={themes} disabled={busy} onCheckedChange={setThemes} />
                      <T>Add theme palettes</T>
                    </label>
                  )}
                  {preview.keybindings.length > 0 && (
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={shortcuts}
                        disabled={busy}
                        onCheckedChange={setShortcuts}
                      />
                      <T>Merge keyboard shortcuts</T>
                    </label>
                  )}
                </div>
              </div>
            ) : busy ? (
              <T>Reading local projects…</T>
            ) : null}
            {status && (
              <p role="status" className="mt-2 text-sm">
                {status}
              </p>
            )}
            {error && (
              <p role="alert" className="mt-2 whitespace-pre-wrap text-sm text-destructive">
                {error}
              </p>
            )}
          </DialogPanel>
          <DialogFooter>
            {busy ? (
              <Button
                variant="outline"
                disabled={!preview}
                onClick={() => {
                  stop.current = true;
                }}
              >
                <T>Stop after current item</T>
              </Button>
            ) : (
              <>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  <T>Close</T>
                </Button>
                <Button variant="outline" onClick={() => void scan()}>
                  <T>Refresh</T>
                </Button>
                <Button
                  disabled={
                    !jobs.length && !preferences && !models && !appearance && !themes && !shortcuts
                  }
                  onClick={() => void run(jobs, false)}
                >
                  {jobs.length ? gt`Import selected (${jobs.length})` : gt`Import settings`}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogPopup>
      </Dialog>
    </SettingsSection>
  );
}
