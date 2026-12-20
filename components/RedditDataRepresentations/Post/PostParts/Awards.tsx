import { Image } from "expo-image";
import { Alert, StyleProp, StyleSheet, Text, ViewStyle } from "react-native";
import { Touchable } from "react-native-gesture-handler";

import { Award } from "../../../../api/Posts";
import { Theme } from "../../../../constants/Themes";

type AwardsProps = {
  awards: Award[];
  theme: Theme;
  iconSize: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * The most given award's icon and the total count; tapping lists them all.
 * Props only, no hooks or context reads: CommentTopBar renders it inside
 * CommentComponent's cached JSX.
 */
export default function Awards({
  awards,
  theme,
  iconSize,
  style,
}: AwardsProps) {
  if (!awards.length) return null;
  const total = awards.reduce((sum, award) => sum + award.count, 0);
  return (
    <Touchable
      style={[styles.container, style]}
      activeOpacity={0.2}
      animationDuration={{ in: 0, out: 150 }}
      accessibilityRole="button"
      accessibilityLabel={`${total} ${total === 1 ? "award" : "awards"}`}
      onPress={() =>
        Alert.alert(
          "Awards",
          awards.map((award) => `${award.name} ×${award.count}`).join("\n"),
        )
      }
    >
      <Image
        source={{ uri: awards[0].icon }}
        style={{ width: iconSize, height: iconSize }}
      />
      <Text style={[styles.total, { color: theme.subtleText }]}>{total}</Text>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
  },
  total: {
    fontSize: 14,
    marginLeft: 2,
  },
});
