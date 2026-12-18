import { T, useGT } from "gt-react";
import { useState } from "react";
import { updateClientSettings, useClientSettings } from "../../hooks/useSettings";
import { relayOrigin } from "../chat/roomRelay";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";
import { SettingsPageContainer, SettingsSection, SettingsRow } from "./settingsLayout";
import { T3ImportSection } from "./T3ImportSection";

export function MultiplayerSettingsPanel() {
  const gt = useGT();
  const name = useClientSettings((s) => s.multiplayerName);
  const viewer = useClientSettings((s) => s.multiplayerViewer);
  const stun = useClientSettings((s) => s.multiplayerStun);
  const relay = useClientSettings((s) => s.multiplayerRelay);
  const [draft, setDraft] = useState<{ name: string; relay: string } | null>(null);
  const [error, setError] = useState("");
  const values = draft ?? { name, relay };
  const save = async () => {
    let origin = "";
    try {
      if (values.relay.trim()) origin = relayOrigin(values.relay.trim());
    } catch {
      setError(gt`Use a ws:// or wss:// address without a path, credentials or query.`);
      return;
    }
    try {
      await updateClientSettings({ multiplayerName: values.name.trim(), multiplayerRelay: origin });
      setDraft(null);
      setError("");
    } catch {
      setError(gt`Could not save multiplayer preferences.`);
    }
  };
  return (
    <SettingsPageContainer>
      <SettingsSection
        id="multiplayer-defaults"
        title={gt`Multiplayer`}
        description={gt`Defaults for new rooms on this device. Existing connections keep their current permissions. Each participant uses their own agent account.`}
      >
        <SettingsRow
          title={gt`Display name`}
          description={gt`Shown when you post in shared conversations. You can change it in each room.`}
          control={
            <Input
              aria-label={gt`Display name`}
              placeholder={gt`Your name`}
              maxLength={64}
              value={values.name}
              onChange={(e) => setDraft({ ...values, name: e.target.value })}
            />
          }
        />
        <SettingsRow
          title={gt`Reconnect relay`}
          description={gt`Prefill the relay address when saving a connection. Each connection still needs your approval.`}
          control={
            <Input
              aria-label={gt`Reconnect relay`}
              placeholder="wss://relay.example.com"
              maxLength={512}
              value={values.relay}
              onChange={(e) => setDraft({ ...values, relay: e.target.value })}
            />
          }
        />
        {draft && (
          <div className="flex flex-wrap items-center justify-end gap-2 px-4 py-2">
            {error && (
              <span role="alert" className="text-sm text-destructive">
                {error}
              </span>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setDraft(null);
                setError("");
              }}
            >
              <T>Cancel</T>
            </Button>
            <Button size="sm" onClick={() => void save()}>
              <T>Save</T>
            </Button>
          </div>
        )}
        <SettingsRow
          title={gt`Start with viewer access`}
          description={gt`Select read-only access by default when creating or joining an invite.`}
          control={
            <Switch
              aria-label={gt`Start with viewer access`}
              checked={viewer}
              onCheckedChange={(value) => void updateClientSettings({ multiplayerViewer: value })}
            />
          }
        />
        <SettingsRow
          title={gt`Use Google STUN for different networks`}
          description={gt`Ask Google’s STUN server for your public network address when connecting. Leave off for local networks.`}
          control={
            <Switch
              aria-label={gt`Use Google STUN for different networks`}
              checked={stun}
              onCheckedChange={(value) => void updateClientSettings({ multiplayerStun: value })}
            />
          }
        />
      </SettingsSection>
      {window.desktopBridge && <T3ImportSection environmentId={null} />}
    </SettingsPageContainer>
  );
}
