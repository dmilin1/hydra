import { Image } from "expo-image";
import { openExternalLink } from "../../../../../utils/openExternalLink";
import React, { useContext } from "react";
import { Text, StyleSheet, View } from "react-native";

import { PostDetail } from "../../../../../api/PostDetail";
import { Post } from "../../../../../api/Posts";
import { PostInteractionContext } from "../../../../../contexts/PostInteractionContext";
import { DataModeContext } from "../../../../../contexts/SettingsContexts/DataModeContext";
import { PostSettingsContext } from "../../../../../contexts/SettingsContexts/PostSettingsContext";
import { ThemeContext } from "../../../../../contexts/SettingsContexts/ThemeContext";
import { useURLNavigation } from "../../../../../utils/navigation";
import RedditURL from "../../../../../utils/RedditURL";
import { Touchable } from "react-native-gesture-handler";

export default function Link({ post }: { post: Post | PostDetail }) {
  const { theme } = useContext(ThemeContext);
  const { linkDescriptionLength } = useContext(PostSettingsContext);
  const { pushURL } = useURLNavigation();

  const { currentDataMode } = useContext(DataModeContext);
  const { interactedWithPost } = useContext(PostInteractionContext);

  const url = post.externalLink ?? post.crossCommentLink;

  return (
    <Touchable
      style={[
        styles.externalLinkContainer,
        {
          borderColor: theme.tint,
        },
      ]}
      activeOpacity={post.openGraphData?.image ? 0.8 : 0.5}
      animationDuration={{ in: 0, out: 150 }}
      onPress={() => {
        if (!url) return;
        interactedWithPost();
        try {
          new RedditURL(url);
          pushURL(url);
        } catch (_) {
          openExternalLink(url);
        }
      }}
    >
      {post.openGraphData?.image && post.openGraphData?.title ? (
        <>
          {currentDataMode === "normal" && (
            <Image
              source={post.openGraphData.image}
              contentFit="cover"
              style={{ height: 200, borderRadius: 10 }}
              transition={250}
              recyclingKey={post.openGraphData?.image}
            />
          )}
          <Text
            numberOfLines={1}
            style={[
              styles.title,
              {
                color: theme.text,
              },
            ]}
          >
            {post.openGraphData.title}
          </Text>
          {post.openGraphData.description && linkDescriptionLength !== 0 && (
            <Text
              style={[
                styles.descriptionText,
                {
                  color: theme.subtleText,
                },
              ]}
              numberOfLines={linkDescriptionLength}
            >
              {post.openGraphData.description}
            </Text>
          )}
          <Text
            numberOfLines={1}
            style={[
              styles.linkText,
              {
                color: theme.subtleText,
              },
            ]}
          >
            {url}
          </Text>
        </>
      ) : (
        <View style={styles.compactRow}>
          {post.openGraphData?.favicon && currentDataMode === "normal" && (
            <Image
              source={post.openGraphData.favicon}
              style={styles.favicon}
              recyclingKey={post.openGraphData.favicon}
            />
          )}
          <View style={styles.compactText}>
            <Text numberOfLines={1} style={{ color: theme.text }}>
              {post.openGraphData?.title ?? url}
            </Text>
            {post.openGraphData?.title && (
              <Text
                numberOfLines={1}
                style={[styles.compactLinkText, { color: theme.subtleText }]}
              >
                {url}
              </Text>
            )}
          </View>
        </View>
      )}
    </Touchable>
  );
}

const styles = StyleSheet.create({
  externalLinkContainer: {
    marginVertical: 10,
    marginHorizontal: 10,
    borderRadius: 10,
    borderWidth: 3,
    gap: 10,
  },
  title: {
    paddingHorizontal: 10,
  },
  descriptionText: {
    fontSize: 13,
    paddingHorizontal: 10,
  },
  linkText: {
    paddingHorizontal: 10,
    paddingBottom: 5,
    fontSize: 11,
  },
  compactRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    gap: 10,
  },
  favicon: {
    width: 32,
    height: 32,
    borderRadius: 6,
  },
  compactText: {
    flex: 1,
    gap: 2,
  },
  compactLinkText: {
    fontSize: 11,
  },
});
