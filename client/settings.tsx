import { useSettings, type PluginSurfaceProps } from "@getpaseo/plugin/client";
import {
  SettingsAction,
  SettingsCard,
  SettingsInput,
  SettingsSection,
  SettingsSwitch,
} from "@getpaseo/plugin/client/ui";
import React from "react";
import { Text, View } from "react-native";
import { openUiSettings } from "../shared/settings";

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
      <SettingsSection title="Agent instructions">
        <SettingsCard>
          <SettingsSwitch
            label="Teach new agents Open UI"
            hint="Adds a short system prompt that tells the agent to call open_ui_route before answering with an open-ui block."
            value={values.autoInstructions}
            onValueChange={(autoInstructions) => {
              void save({ ...values, autoInstructions }, revision);
            }}
          />
        </SettingsCard>
      </SettingsSection>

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
