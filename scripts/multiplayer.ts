#!/usr/bin/env node
import { Entry, json, pattern } from "@t3tools/shared/roomEntry";
import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Terminal from "effect/Terminal";
import * as Console from "effect/Console";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import { Command, Flag } from "effect/cli";

const decode = Schema.decodeUnknownEffect(json);
const encode = Schema.encodeEffect(json);
export const publish = Effect.fn("Room.publish")(function* (room: string, entry: Entry) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const body = yield* encode(entry);
  const id = SecureRandom.uuidV7Unsafe();
  const pending = path.join(room, id + ".partial");
  const target = path.join(room, id + ".turn.json");
  yield* fs.writeFileString(pending, body, { flag: "wx" });
  yield* fs
    .rename(pending, target)
    .pipe(Effect.onError(() => fs.remove(pending, { force: true }).pipe(Effect.ignore)));
});

export const readNew = Effect.fn("Room.readNew")(function* (room: string, seen: Set<string>) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const files = (yield* fs.readDirectory(room))
    .filter((name) => pattern.test(name) && !seen.has(name))
    .sort();
  const entries: Entry[] = [];
  for (const name of files) {
    const file = path.join(room, name);
    const info = yield* fs.lstat(file);
    if (info.type !== "File" || Number(info.size) > 524288) continue;
    const entry = yield* decode(yield* fs.readFileString(file)).pipe(Effect.option);
    if (entry._tag === "Some") {
      entries.push(entry.value);
      seen.add(name);
    }
  }
  return entries;
});

const safe = (text: string) =>
  text.replace(/[\p{Cc}\p{Cf}]/gu, (char) => (char === "\n" ? "\n  " : " "));

const show = Effect.fn("Room.show")(function* (room: string, seen: Set<string>) {
  for (const entry of yield* readNew(room, seen)) {
    yield* Console.log("[" + safe(entry.author) + "] " + safe(entry.prompt));
    if (entry.reply) yield* Console.log("  Codex > " + safe(entry.reply));
  }
});

const room = Flag.String("room").pipe(Flag.withDescription("Existing private shared directory"));
const message = { room, author: Flag.String("author"), prompt: Flag.String("message") };
const post = Command.make("post", message, ({ room, author, prompt }) =>
  publish(room, { author, prompt, reply: "" }),
);
const follow = (directory: string) => {
  const seen = new Set<string>();
  return Effect.forever(show(directory, seen).pipe(Effect.tap(() => Effect.sleep("1 second"))));
};
const watch = Command.make("watch", { room }, ({ room }) => follow(room));
const join = Command.make(
  "join",
  { room, author: message.author },
  Effect.fn("Room.join")(function* ({ room, author }) {
    const terminal = yield* Terminal.Terminal;
    yield* Console.log("Chat only. Enter to post | /quit");
    yield* Console.log("Messages are shared. Names are unverified.");
    const chat = Effect.gen(function* () {
      while (true) {
        const line = (yield* terminal.readLine).trim();
        if (line === "/quit") return;
        if (!line) continue;
        if (line.startsWith("/")) {
          yield* Console.log("Agent commands are disabled. Enter a message or /quit.");
          continue;
        }
        const action = publish(room, { author, prompt: line, reply: "" });
        yield* action.pipe(Effect.catch(() => Console.error("Could not post. Check room access.")));
      }
    });
    yield* Effect.raceFirst(chat, follow(room));
  }),
);
const command = Command.make("multiplayer").pipe(
  Command.withSubcommands([
    Command.make("history", { room }, ({ room }) => show(room, new Set())),
    watch,
    post,
    join,
  ]),
);

if (import.meta.main) {
  Command.run(command, { version: "0.1.0" }).pipe(
    Effect.provide(NodeServices.layer),
    NodeRuntime.runMain,
  );
}
