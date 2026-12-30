import Feather from "@react-native-vector-icons/feather";
import React, { useContext } from "react";
import { StyleSheet, View, Text } from "react-native";

import { Post } from "../../../../../api/Posts";
import { ThemeContext } from "../../../../../contexts/SettingsContexts/ThemeContext";
import { useURLNavigation } from "../../../../../utils/navigation";
import PostMedia, { PostMediaChanges } from "../PostMedia";
import SubredditIcon from "../SubredditIcon";
import { PostSettingsContext } from "../../../../../contexts/SettingsContexts/PostSettingsContext";
import { Touchable } from "react-native-gesture-handler";
import { textDirectionStyle } from "../../../../../utils/textDirection";

type CrossPostProps = {
  post: Post;
  onChange?: (changes: PostMediaChanges) => void;
};

export default function CrossPost({ post, onChange }: CrossPostProps) {
  const { theme } = useContext(ThemeContext);
  const { pushURL } = useURLNavigation();
  const { postTextLength } = useContext(PostSettingsContext);

  return (
    <Touchable
      onPress={() => pushURL(post.link)}
      style={[styles.container, { borderColor: theme.divider }]}
    >
      <Text
        numberOfLines={2}
        style={[
          styles.title,
          { color: theme.text },
          textDirectionStyle(post.title),
        ]}
      >
        {post.title}
      </Text>

      <View style={styles.mediaContainer}>
        <PostMedia
          post={post}
          renderHTML={false}
          maxLines={postTextLength}
          onChange={onChange}
        />
      </View>

      <View style={styles.footer}>
        <View style={styles.header}>
          <Touchable
            style={styles.subredditContainer}
            activeOpacity={0.5}
            animationDuration={{ in: 0, out: 150 }}
            onPress={() =>
              pushURL(`https://www.reddit.com/r/${post.subreddit}`)
            }
          >
            <SubredditIcon subredditIcon={post.subredditIcon} />
            <Text style={[styles.subredditText, { color: theme.subtleText }]}>
              r/{post.subreddit}
            </Text>
          </Touchable>
        </View>

        <View style={styles.metadataContainer}>
          <View style={styles.metadataItem}>
            <Feather name="arrow-up" size={16} color={theme.subtleText} />
            <Text style={[styles.metadataText, { color: theme.subtleText }]}>
              {post.upvotes}
            </Text>
          </View>
          <View style={styles.metadataItem}>
            <Feather name="message-square" size={16} color={theme.subtleText} />
            <Text style={[styles.metadataText, { color: theme.subtleText }]}>
              {post.commentCount}
            </Text>
          </View>
          <View style={styles.metadataItem}>
            <Feather name="clock" size={16} color={theme.subtleText} />
            <Text style={[styles.metadataText, { color: theme.subtleText }]}>
              {post.timeSince}
            </Text>
          </View>
        </View>
      </View>
    </Touchable>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 10,
    marginVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    overflow: "hidden",
  },
  title: {
    fontSize: 16,
    fontWeight: "500",
    padding: 12,
    paddingBottom: 0,
    marginBottom: -5,
  },
  mediaContainer: {
    width: "100%",
  },
  footer: {
    padding: 12,
    paddingTop: 0,
    marginTop: -5,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  subredditContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  subredditText: {
    fontSize: 14,
    fontWeight: "600",
    marginLeft: 4,
  },
  metadataContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  metadataItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  metadataText: {
    fontSize: 14,
    marginLeft: 4,
  },
});
