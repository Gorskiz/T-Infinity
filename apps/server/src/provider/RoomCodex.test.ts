import { AuthAdministrativeClientScopes } from "@t3tools/contracts";
import { expect, it } from "vite-plus/test";
import { ownsDesktop, makeTurnGate } from "./RoomCodex.ts";

it("denies paired clients even with administrative scopes", () => {
  const session = {
    subject: "desktop-bootstrap",
    method: "bearer-access-token",
    scopes: AuthAdministrativeClientScopes,
  } as const;
  expect(ownsDesktop(session)).toBe(true);
  expect(ownsDesktop({ ...session, subject: "peer" })).toBe(false);
  expect(ownsDesktop({ ...session, method: "browser-session-cookie" })).toBe(false);
  expect(ownsDesktop({ ...session, scopes: [] })).toBe(false);
});

it("binds a single turn to one local session, account and authorized catalog", () => {
  const gate = makeTurnGate();
  const grant = { ticket: "one", session: "alice", account: "profile1", models: ["allowed"] };
  gate.issue(grant);
  expect(gate.consume("one", "bob", "allowed")).toBeUndefined();
  expect(gate.consume("one", "alice", "other")).toBeUndefined();
  expect(gate.consume("one", "alice", "allowed")).toBe("profile1");
  expect(gate.consume("one", "alice", "allowed")).toBeUndefined();
  gate.issue({ ...grant, ticket: "two" });
  gate.clear();
  expect(gate.consume("two", "alice", "allowed")).toBeUndefined();
  gate.issue({ ...grant, ticket: "three" });
  gate.issue({ ...grant, ticket: "four", account: "profile2" });
  expect(gate.consume("three", "alice", "allowed")).toBeUndefined();
  expect(gate.consume("four", "alice", "allowed")).toBe("profile2");
});
