import { WS_METHODS } from "@t3tools/contracts";
import {
  createEnvironmentRpcCommand,
  createEnvironmentRpcQueryAtomFamily,
} from "@t3tools/client-runtime/state/runtime";

import { connectionAtomRuntime } from "../connection/runtime";

export const roomCodex = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "environment-data:t-infinity:room-codex",
  tag: WS_METHODS.roomCodex,
});

export const importT3 = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "environment-data:t-infinity:import",
  tag: WS_METHODS.t3Import,
});

export const agentSessionScan = createEnvironmentRpcQueryAtomFamily(connectionAtomRuntime, {
  label: "environment-data:agent-sessions:scan",
  tag: WS_METHODS.agentSessionsScan,
  staleTimeMs: 30_000,
  idleTtlMs: 5 * 60_000,
});

export const agentSessionImport = createEnvironmentRpcCommand(connectionAtomRuntime, {
  label: "environment-data:agent-sessions:import",
  tag: WS_METHODS.agentSessionsImport,
});
