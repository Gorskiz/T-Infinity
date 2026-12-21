import "~/index.css";
import { expect, it, vi } from "vite-plus/test";
import { render } from "../../../test/render";
import { CodexPanel } from "./PrivateRoomCodex";
import type { RoomCodexInput, RoomCodexResult } from "@t3tools/contracts";

it("requires confirmation and only stages a completed private reply on request", async () => {
  const confirm = vi.fn();
  const review = vi.fn();
  const execute = vi.fn(async (input: RoomCodexInput): Promise<RoomCodexResult> =>
    input.action === "status"
      ? {
          state: "ready",
          account: "alice",
          ticket: "unique",
          models: [{ slug: "demo", display_name: "Demo" }],
        }
      : { state: "answer", text: "Private answer" },
  );
  await using screen = await render(
    <CodexPanel confirm={confirm} execute={execute} review={review} draftBusy={false} />,
  );
  const click = (name: string) => screen.getByRole("button", { name, exact: true }).click();
  await click("Private Codex");
  await screen.getByRole("textbox", { name: "Private prompt" }).fill("My prompt");
  confirm.mockResolvedValueOnce(false);
  await click("Ask Codex privately");
  expect(execute).toHaveBeenCalledTimes(1);
  confirm.mockResolvedValueOnce(true);
  await click("Ask Codex privately");
  await expect
    .element(screen.getByRole("textbox", { name: "Private reply" }))
    .toHaveValue("Private answer");
  expect(execute).toHaveBeenLastCalledWith({
    action: "ask",
    prompt: "My prompt",
    model: "demo",
    ticket: "unique",
  });
  expect(review).not.toHaveBeenCalled();
  await click("Review in room draft (first 8,192 characters)");
  expect(review).toHaveBeenCalledExactlyOnceWith("Private answer");
});
