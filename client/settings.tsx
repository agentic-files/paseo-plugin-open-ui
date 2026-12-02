import { useRpc, useSettings, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
  SettingsAction,
  SettingsCard,
  SettingsInput,
  SettingsRow,
  SettingsSection,
  SettingsSwitch,
} from "@getpaseo/plugin/client/ui";
import React from "react";
import { Text, View } from "react-native";
import { installSkillRpc, skillStatusRpc, type SkillState, type SkillStatus } from "../shared/rpc";
import { openUiSettings } from "../shared/settings";

const STATE_LABELS: Record<SkillState, string> = {
  missing: "Not linked",
  current: "Linked",
  outdated: "Linked to an older copy of the plugin",
  foreign: "A different folder is already here",
};

const OVERALL_MESSAGES: Record<SkillState, string> = {
  missing: "Some agents cannot see the skill yet.",
  current: "Every agent folder is linked.",
  outdated: "A plugin update needs the links repaired.",
  foreign: "An existing folder kept its place and was not touched.",
};

function AgentSkillSection({ theme }: { theme: PluginSurfaceProps["theme"] }) {
  const fetchStatus = useRpc(skillStatusRpc);
  const install = useRpc(installSkillRpc);
  const [status, setStatus] = React.useState<SkillStatus | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  React.useEffect(() => {
    let live = true;
    fetchStatus({})
      .then((next) => {
        if (live) setStatus(next);
      })
      .catch((failure: unknown) => {
        if (live) setError(failure instanceof Error ? failure.message : String(failure));
      });
    return () => {
      live = false;
    };
  }, [fetchStatus]);

  const installNow = React.useCallback(() => {
    setPending(true);
    setError(null);
    install({})
      .then((next) => setStatus(next))
      .catch((failure: unknown) => setError(failure instanceof Error ? failure.message : String(failure)))
      .finally(() => setPending(false));
  }, [install]);

  return (
    <SettingsSection title="Agent skill">
      <SettingsCard>
        <SettingsAction
          label="open-ui"
          hint={status ? OVERALL_MESSAGES[status.state] : error ?? "Checking installed links…"}
          actionLabel={pending ? "Installing…" : "Install / Repair skill"}
          disabled={pending}
          onPress={installNow}
        />
        {status?.targets.map((target) => (
          <SettingsRow key={target.path} label={target.path} hint={STATE_LABELS[target.state]} />
        ))}
      </SettingsCard>
    </SettingsSection>
  );
}

export function OpenUiSettingsScreen({ theme }: PluginSurfaceProps) {
  const settings = useSettings(openUiSettings);
  const [folders, setFolders] = React.useState<string | null>(null);

  if (settings.status === "loading") {
    return (
      <View style={{ padding: 16 }}>
        <Text style={{ color: theme.colors.foregroundMuted, fontSize: 13 }}>Loading settings…</Text>
      </View>
    );
  }

  if (settings.status !== "ready") {
    return (
      <View style={{ padding: 16 }}>
        <Text style={{ color: theme.colors.statusDanger, fontSize: 13 }}>{settings.error}</Text>
      </View>
    );
  }

  const { values, revision, save } = settings;

  return (
    <View style={{ gap: 16 }}>
      <AgentSkillSection theme={theme} />

      <SettingsSection title="Libraries and network">
        <SettingsCard>
          <SettingsSwitch
            label="Allow CDN libraries"
            hint="Lets blocks import three, gsap, d3 and chart.js and load scripts and styles from the allowed CDNs."
            value={values.allowCdnLibraries}
            onValueChange={(allowCdnLibraries) => {
              void save({ ...values, allowCdnLibraries }, revision);
            }}
          />
          <SettingsSwitch
            label="Allow map tiles and photos"
            hint="Lets blocks load OpenStreetMap tiles and Wikimedia photos."
            value={values.allowMapTilesAndPhotos}
            onValueChange={(allowMapTilesAndPhotos) => {
              void save({ ...values, allowMapTilesAndPhotos }, revision);
            }}
          />
        </SettingsCard>
      </SettingsSection>

      <SettingsSection title="Files">
        <SettingsCard>
          <SettingsInput
            label="Extra folders"
            hint="Comma-separated folders, besides the workspace, thread storage and /tmp, that loadWorkspaceFile can read."
            initialValue={values.extraFolders}
            placeholder="~/dev/scratch"
            onChangeText={setFolders}
          />
          <SettingsAction
            label="Apply folder changes"
            actionLabel="Save"
            disabled={folders === null || folders === values.extraFolders}
            onPress={() => {
              if (folders !== null) void save({ ...values, extraFolders: folders }, revision);
            }}
          />
        </SettingsCard>
      </SettingsSection>
    </View>
  );
}
