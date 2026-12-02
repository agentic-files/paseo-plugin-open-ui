import type { PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { useRevealedText } from "@getpaseo/plugin/client/react-native";
import { Markdown } from "@getpaseo/plugin/client/ui";
import { View } from "react-native";
import type { OpenUiTextData } from "../shared/rpc";

export function OpenUiTextItem({ item }: PluginTimelineItemProps<OpenUiTextData>) {
  const revealed = useRevealedText(item.data.text, item.data.phase);
  return (
    <View testID="assistant-message">
      <Markdown>{revealed}</Markdown>
    </View>
  );
}
