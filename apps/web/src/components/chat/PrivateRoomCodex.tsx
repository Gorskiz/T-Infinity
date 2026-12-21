import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId, RoomCodexInput, RoomCodexResult } from "@t3tools/contracts";
import { useGT } from "gt-react";
import { useState } from "react";
import { ensureLocalApi } from "../../localApi";
import { roomCodex } from "../../state/agentSessions";
import { useAtomCommand } from "../../state/use-atom-command";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";

export function PrivateRoomCodex({
  environmentId,
  draftBusy,
  review,
}: {
  environmentId: EnvironmentId;
  draftBusy: boolean;
  review: (value: string) => void;
}) {
  const allowed = useAtomValue(roomCodex.permissionAtom(environmentId));
  const request = useAtomCommand(roomCodex, { reportFailure: false });
  if (!allowed || !window.desktopBridge || window.desktopBridge.isCustomFrontend?.() !== false)
    return null;
  return (
    <CodexPanel
      confirm={(message) => ensureLocalApi().dialogs.confirm(message)}
      draftBusy={draftBusy}
      review={review}
      execute={async (input) => {
        const result = await request({ environmentId, input });
        return result._tag === "Success" ? result.value : { state: "failed" };
      }}
    />
  );
}

export function CodexPanel({
  confirm,
  review,
  execute,
  draftBusy,
}: {
  review: (value: string) => void;
  draftBusy: boolean;
  confirm: (message: string) => Promise<boolean>;
  execute: (input: RoomCodexInput) => Promise<RoomCodexResult>;
}) {
  const gt = useGT();
  const [result, setResult] = useState<RoomCodexResult>();
  const [busy, setBusy] = useState<RoomCodexInput["action"]>();
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState("");
  const [answer, setAnswer] = useState("");
  const run = async (input: RoomCodexInput) => {
    if (busy) return;
    setBusy(input.action);
    try {
      const next = await execute(input);
      if (next.state === "open") {
        const url = new URL(next.url);
        if (url.origin !== "https://auth.openai.com") throw new Error();
        await ensureLocalApi().shell.openExternal(next.url);
        setResult({ state: "pending" });
      } else {
        setResult(next);
        if (next.state === "ready")
          setModel(next.models.find((m) => m.slug === model)?.slug ?? next.models[0]?.slug ?? "");
        if (next.state === "answer") {
          setAnswer(next.text);
          setPrompt("");
        }
        if (next.state === "signed-out") {
          setAnswer("");
          setPrompt("");
          setModel("");
        }
      }
    } catch {
      setResult({ state: "failed" });
    } finally {
      setBusy(undefined);
    }
  };
  if (!result && !busy)
    return (
      <Button
        variant="outline"
        onClick={() => void run({ action: "status" })}
      >{gt`Private Codex`}</Button>
    );
  const ask = async () => {
    if (result?.state !== "ready" || busy || !model || !prompt.trim()) return;
    if (
      await confirm(
        gt`Send this private prompt to Codex using your ChatGPT plan?` +
          "\n\n" +
          result.account +
          " · " +
          model +
          "\n\n" +
          prompt,
      )
    ) {
      setAnswer("");
      await run({ action: "ask", prompt, model, ticket: result.ticket });
    }
  };
  return (
    <section
      className="flex flex-col gap-2 rounded-lg border p-3 text-sm"
      aria-label={gt`Private Codex`}
    >
      <strong>{gt`Private Codex`}</strong>
      <p className="text-xs text-muted-foreground">{gt`Uses your ChatGPT plan. Only this prompt goes to Codex. No room history or files are attached.`}</p>
      {busy ? (
        <div role="status">
          {gt`Working…`}{" "}
          {busy === "ask" && (
            <Button
              variant="ghost"
              onClick={() => void execute({ action: "cancel" }).catch(() => undefined)}
            >{gt`Cancel`}</Button>
          )}
        </div>
      ) : (
        <>
          {result?.state === "signed-out" && result.notice && <p role="status">{result.notice}</p>}
          {result?.state === "ready" && (
            <>
              <label className="flex flex-wrap items-center gap-2">
                <bdi>{result.account}</bdi>
                <select
                  aria-label={gt`Model`}
                  className="rounded border bg-background p-1"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                >
                  {result.models.map((m) => (
                    <option value={m.slug} key={m.slug}>
                      {m.display_name}
                    </option>
                  ))}
                </select>
              </label>
              <Textarea
                aria-label={gt`Private prompt`}
                placeholder={gt`Private prompt`}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                maxLength={8192}
              />
              <Button
                disabled={!prompt.trim() || !model}
                onClick={() => void ask()}
              >{gt`Ask Codex privately`}</Button>
            </>
          )}
          {answer && (
            <>
              <Textarea rows={5} readOnly value={answer} aria-label={gt`Private reply`} />
              <Button
                variant="outline"
                disabled={draftBusy}
                onClick={() => {
                  review(answer.slice(0, 8192));
                  setAnswer("");
                }}
              >{gt`Review in room draft (first 8,192 characters)`}</Button>
            </>
          )}
          {result?.state === "setup" ? (
            <p role="alert">{gt`Install the official Codex CLI, then restart T-Infinity.`}</p>
          ) : result?.state === "pending" ? (
            <p>{gt`Finish signing in using your browser, then check the connection.`}</p>
          ) : result && ["failed", "busy", "blocked", "limit"].includes(result.state) ? (
            <p role="alert">{gt`Codex unavailable. Check plan access and usage before trying again. No API key fallback.`}</p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {result?.state === "pending" ? (
              <Button onClick={() => void run({ action: "cancel" })}>{gt`Cancel`}</Button>
            ) : (
              result?.state !== "ready" &&
              result?.state !== "answer" && (
                <Button
                  onClick={() => void run({ action: "connect" })}
                >{gt`Sign in with ChatGPT`}</Button>
              )
            )}
            {result?.state !== "ready" && (
              <Button
                variant="outline"
                onClick={() => void run({ action: "status" })}
              >{gt`Check connection`}</Button>
            )}
            {result?.state !== "signed-out" && result?.state !== "pending" && (
              <Button
                variant="ghost"
                onClick={() => void run({ action: "disconnect" })}
              >{gt`Sign out`}</Button>
            )}
            <Button variant="ghost" onClick={() => setResult(undefined)}>{gt`Close`}</Button>
          </div>
        </>
      )}
    </section>
  );
}
