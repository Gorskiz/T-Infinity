import { createFileRoute } from "@tanstack/react-router";
import { MultiplayerSettingsPanel } from "../components/settings/MultiplayerSettingsPanel";
export const Route = createFileRoute("/_chat/settings/multiplayer")({
  component: MultiplayerSettingsPanel,
});
