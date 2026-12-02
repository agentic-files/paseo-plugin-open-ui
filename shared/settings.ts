import { defineSettings } from "@getpaseo/plugin";
import { z } from "zod";

export const openUiSettings = defineSettings({
  id: "preferences",
  scope: "host",
  version: 1,
  schema: z.object({
    allowCdnLibraries: z.boolean().default(true),
    allowMapTilesAndPhotos: z.boolean().default(true),
    extraFolders: z.string().default(""),
  }),
});

export type OpenUiSettingsValues = z.output<(typeof openUiSettings)["schema"]>;

export const OPEN_UI_DEFAULT_SETTINGS: OpenUiSettingsValues = {
  allowCdnLibraries: true,
  allowMapTilesAndPhotos: true,
  extraFolders: "",
};

export function parseFolders(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((folder) => folder.trim())
    .filter((folder) => folder !== "");
}
