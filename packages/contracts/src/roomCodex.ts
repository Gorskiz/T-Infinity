import * as Schema from "effect/Schema";

export const RoomCodexInput = Schema.Union([
  Schema.Struct({ action: Schema.Literals(["connect", "status", "disconnect", "cancel"]) }),
  Schema.Struct({
    action: Schema.Literal("ask"),
    ticket: Schema.String,
    model: Schema.String,
    prompt: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(8192)),
  }),
]);
export type RoomCodexInput = typeof RoomCodexInput.Type;
export const RoomCodexResult = Schema.Union([
  Schema.Struct({ state: Schema.Literal("open"), url: Schema.String }),
  Schema.Struct({
    state: Schema.Literal("ready"),
    ticket: Schema.String,
    account: Schema.String,
    models: Schema.Array(Schema.Struct({ slug: Schema.String, display_name: Schema.String })),
  }),
  Schema.Struct({ state: Schema.Literal("signed-out"), notice: Schema.optionalKey(Schema.String) }),
  Schema.Struct({ state: Schema.Literal("answer"), text: Schema.String }),
  Schema.Struct({
    state: Schema.Literals(["pending", "failed", "blocked", "busy", "cancelled", "setup", "limit"]),
  }),
]);
export type RoomCodexResult = typeof RoomCodexResult.Type;
export class RoomCodexError extends Schema.TaggedError<RoomCodexError>()("RoomCodexError", {
  message: Schema.String,
}) {}
