import AntDesign from "@react-native-vector-icons/ant-design";
import Feather from "@react-native-vector-icons/feather";
import FontAwesome from "@react-native-vector-icons/fontawesome";
import React, { useContext, useMemo, useState } from "react";
import { StyleSheet, View, Text, AccessibilityInfo } from "react-native";
import { openExternalLink } from "../../../utils/openExternalLink";

import Awards from "./PostParts/Awards";
import CompactPostMedia from "./PostParts/CompactPostMedia";
import PostMedia from "./PostParts/PostMedia";
import SubredditIcon from "./PostParts/SubredditIcon";
import { vote } from "../../../api/gql/Vote";
import { Post, VoteOption } from "../../../api/Posts";
import { saveItem } from "../../../api/gql/Save";
import { URLRoutes } from "../../../app/stack";
import { PostInteractionProvider } from "../../../contexts/PostInteractionContext";
import { PostSettingsContext } from "../../../contexts/SettingsContexts/PostSettingsContext";
import { ThemeContext } from "../../../contexts/SettingsContexts/ThemeContext";
import {
  isPostSeen,
  markPostSeen,
  markPostUnseen,
} from "../../../db/functions/SeenPosts";
import URL from "../../../utils/URL";
import RedditURL from "../../../utils/RedditURL";
import { useRoute, useURLNavigation } from "../../../utils/navigation";
import Slideable from "../../UI/Slideable";
import { FiltersContext } from "../../../contexts/SettingsContexts/FiltersContext";
import { GesturesContext } from "../../../contexts/SettingsContexts/GesturesContext";
import useComponentActions from "../../../utils/useComponentActions";
import useContextMenu from "../../../utils/useContextMenu";
import { Touchable } from "react-native-gesture-handler";
import * as Haptics from "expo-haptics";
import { shareURL } from "../../../utils/sharing";
import { textDirectionStyle } from "../../../utils/textDirection";
import useWriteWithToast from "../../../utils/useWriteWithToast";

type PostComponentProps = {
  post: Post;
  setPost: (post: Post) => void;
  deletePost?: () => void;
  onPostOpen?: (url: string) => void;
};

export default function PostComponent({
  post,
  setPost,
  deletePost,
  onPostOpen,
}: PostComponentProps) {
  const { params } = useRoute<URLRoutes | "SearchPage">();
  const { pushURL } = useURLNavigation();
  const { theme } = useContext(ThemeContext);
  const runWrite = useWriteWithToast();
  const {
    postCompactMode,
    subredditAtTop,
    postTitleLength,
    postTextLength,
    showPostFlair,
    showPostAwards,
    showFeedVoteButtons,
    showThumbnailsOnRightSide,
  } = useContext(PostSettingsContext);

  const { postSwipeOptions } = useContext(GesturesContext);

  const { toggleFilterSubreddit } = useContext(FiltersContext);

  const openContextMenu = useContextMenu();

  const isOnMultiSubredditPage =
    params && "url" in params && params.url
      ? new RedditURL(params.url).isCombinedSubredditFeed()
      : true;

  const seen = isPostSeen(post);

  const [_, rerender] = useState(0);

  const {
    accessibilityActions,
    handleAction,
    handleAccessibilityAction,
    handleLongPress,
  } = useComponentActions([
    {
      label: "Read post contents",
      isLongPressOption: false,
      handle: async () => {
        let text = "";
        if (post.externalLink) {
          text += `An external link to ${new URL(post.externalLink).getPrettyHostName()}. `;
        }
        if (post.text.trim().length > 0) {
          text += `Post contents: ${post.text.trim()}. `;
        }
        if (post.videos.length > 0) {
          text += "A video. ";
        } else if (post.images.length > 0) {
          text += `${post.images.length} ${post.images.length === 1 ? "image" : "images"}. `;
        }
        if (post.poll) {
          text += "A poll. ";
        }
        AccessibilityInfo.announceForAccessibility(
          text.length > 0 ? text : "No post contents",
        );
      },
    },
    {
      label: `Open external link to ${post.externalLink ? new URL(post.externalLink).getPrettyHostName() : ""}`,
      isAllowed: !!post.externalLink,
      isLongPressOption: false,
      handle: async () => {
        if (!post.externalLink) return;
        try {
          new RedditURL(post.externalLink);
          pushURL(post.externalLink);
        } catch (_) {
          openExternalLink(post.externalLink);
        }
      },
    },
    {
      label: "Upvote",
      handle: async () => await voteOnPost(VoteOption.UpVote),
    },
    {
      label: "Downvote",
      handle: async () => await voteOnPost(VoteOption.DownVote),
    },
    {
      label: seen ? "Mark as Unread" : "Mark as Read",
      handle: async () => setSeenValue(!seen),
    },
    {
      label: "Filter Subreddit",
      isAllowed: !!deletePost,
      handle: async () => {
        const result = await openContextMenu({
          options: [
            "Filter for a day",
            "Filter for a week",
            "Filter forever",
          ] as const,
        });
        if (!result) return;
        let expiresAt: number | true;
        if (result === "Filter for a day") {
          expiresAt = Date.now() + 24 * 60 * 60 * 1000;
        } else if (result === "Filter for a week") {
          expiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
        } else {
          expiresAt = true;
        }
        toggleFilterSubreddit(post.subreddit, expiresAt);
        deletePost?.();
      },
    },
    {
      label: post.saved ? "Unsave" : "Save",
      handle: async () => {
        const saved = await runWrite(post.saved ? "unsave" : "save", () =>
          saveItem(post, !post.saved),
        );
        if (saved) setPost({ ...post, saved: !post.saved });
      },
    },
    {
      label: "Share",
      handle: async () => {
        await shareURL(post.link);
      },
    },
  ]);

  const currentVoteColor =
    post.userVote === VoteOption.UpVote
      ? theme.upvote
      : post.userVote === VoteOption.DownVote
        ? theme.downvote
        : theme.subtleText;

  const setSeenValue = async (value: boolean) => {
    if (value) {
      await markPostSeen(post);
    } else {
      await markPostUnseen(post);
    }
    rerender((prev) => prev + 1);
  };

  const voteOnPost = async (voteOption: VoteOption) => {
    const result = await runWrite("vote", () => vote(post, voteOption));
    if (result === undefined) return;
    setPost({
      ...post,
      upvotes: post.upvotes - post.userVote + result,
      userVote: result,
    });
  };

  const accessibilityLabel = useMemo(() => {
    let text = post.title.trim();
    if (post.videos.length > 0) {
      text += ` with a video`;
    } else if (post.images.length > 0) {
      text +=
        ` with ${post.images.length} ` +
        (post.images.length === 1 ? "image" : "images");
    }
    if (post.poll) {
      text += ` with a poll`;
    }
    if (post.externalLink) {
      text += ` with an external link to ${new URL(post.externalLink).getPrettyHostName()}`;
    }
    text += ` with ${post.upvotes} ${post.upvotes === 1 ? "upvote" : "upvotes"} and ${post.commentCount} ${post.commentCount === 1 ? "comment" : "comments"}`;
    const awardCount = post.awards.reduce((sum, award) => sum + award.count, 0);
    if (showPostAwards && awardCount) {
      text += ` and ${awardCount} ${awardCount === 1 ? "award" : "awards"}`;
    }
    text += ` by ${post.author}`;
    text += ` in the ${post.subreddit} subreddit`;
    text += `. Posted ${post.timeSince}`;
    return text;
  }, [post.id, showPostAwards]);

  return (
    <PostInteractionProvider
      /**
       * memoize so consumers don't re-render when this component re-renders
       */
      onPostInteraction={useMemo(
        () => () => {
          setSeenValue(true);
        },
        [post.id],
      )}
    >
      <Slideable
        options={[
          {
            name: "upvote",
            icon: <Feather name="arrow-up" />,
            size: 38,
            color: theme.upvote,
            action: () => handleAction("Upvote"),
          },
          {
            name: "downvote",
            icon: <Feather name="arrow-down" />,
            size: 38,
            color: theme.downvote,
            action: () => handleAction("Downvote"),
          },
          {
            name: "hide",
            icon: <Feather name={seen ? "eye-off" : "eye"} />,
            color: theme.showHide,
            action: () =>
              handleAction(seen ? "Mark as Unread" : "Mark as Read"),
          },
          {
            name: "bookmark",
            icon: <FontAwesome name={post.saved ? "bookmark" : "bookmark-o"} />,
            color: theme.bookmark,
            action: () => handleAction(post.saved ? "Unsave" : "Save"),
          },
          {
            name: "share",
            icon: <FontAwesome name="share" />,
            color: theme.share,
            action: () => handleAction("Share"),
          },
        ]}
        shortLeftName={postSwipeOptions.right}
        longLeftName={postSwipeOptions.farRight}
        shortRightName={postSwipeOptions.left}
        longRightName={postSwipeOptions.farLeft}
      >
        <Touchable
          accessible={true}
          accessibilityLabel={accessibilityLabel}
          accessibilityRole="button"
          accessibilityHint="Open the post"
          accessibilityActions={accessibilityActions}
          onAccessibilityAction={handleAccessibilityAction}
          style={[
            styles.postContainer,
            {
              backgroundColor: theme.background,
              flexDirection: postCompactMode
                ? showThumbnailsOnRightSide
                  ? "row-reverse"
                  : "row"
                : "column",
              justifyContent: showThumbnailsOnRightSide
                ? "space-between"
                : "flex-start",
              opacity: seen ? 0.75 : 1,
            },
          ]}
          onPress={() => {
            setSeenValue(true);
            if (onPostOpen) {
              onPostOpen(post.link);
            } else {
              pushURL(post.link);
            }
          }}
          onLongPress={async () => {
            handleLongPress();
          }}
        >
          {postCompactMode && (
            <View>
              <CompactPostMedia post={post} />
            </View>
          )}
          <View
            style={[
              styles.bodyContainer,
              postCompactMode &&
                showFeedVoteButtons && {
                  flex: 1,
                  minWidth: 0,
                },
            ]}
          >
            {subredditAtTop && isOnMultiSubredditPage && (
              <Touchable
                style={[
                  styles.subredditAtTopContainer,
                  styles.subredditContainer,
                ]}
                activeOpacity={0.5}
                onPress={() =>
                  pushURL(`https://www.reddit.com/r/${post.subreddit}`)
                }
              >
                <SubredditIcon subredditIcon={post.subredditIcon} />
                <Text
                  style={[
                    styles.subredditAtTopText,
                    {
                      color: theme.subtleText,
                    },
                  ]}
                >
                  {post.subreddit}
                </Text>
              </Touchable>
            )}
            <Text
              numberOfLines={postTitleLength}
              style={[
                {
                  fontSize: postCompactMode ? 16 : 17,
                  color: theme.text,
                },
                textDirectionStyle(post.title),
              ]}
            >
              {post.title.trim()}
            </Text>
            {showPostFlair && post.postFlair && (
              <View
                style={[
                  styles.postFlairContainer,
                  {
                    marginTop: postCompactMode ? 2 : 5,
                    marginBottom: postCompactMode ? -3 : -5,
                    backgroundColor: theme.divider,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.postFlair,
                    {
                      color: theme.text,
                    },
                  ]}
                >
                  {post.postFlair.text}
                </Text>
              </View>
            )}
            <View
              style={[
                styles.postBody,
                {
                  marginVertical: postCompactMode ? 3 : 5,
                  marginHorizontal: -10,
                },
              ]}
            >
              {!postCompactMode && (
                <PostMedia
                  post={post}
                  maxLines={postTextLength}
                  renderHTML={false}
                  onChange={(changes) => setPost({ ...post, ...changes })}
                />
              )}
            </View>
            <View style={showFeedVoteButtons ? styles.feedFooter : undefined}>
              <View style={styles.footerLeft}>
                <View
                  style={[
                    styles.subAndAuthorContainer,
                    showFeedVoteButtons && { flexWrap: "nowrap" },
                  ]}
                >
                  {post.isStickied && (
                    <AntDesign
                      name="pushpin"
                      style={[
                        styles.stickiedIcon,
                        {
                          color: theme.moderator,
                        },
                      ]}
                    />
                  )}
                  {!subredditAtTop && isOnMultiSubredditPage && (
                    <Touchable
                      style={styles.subredditContainer}
                      activeOpacity={0.5}
                      onPress={() =>
                        pushURL(`https://www.reddit.com/r/${post.subreddit}`)
                      }
                    >
                      <SubredditIcon subredditIcon={post.subredditIcon} />
                      <Text
                        style={[
                          styles.boldedSmallText,
                          {
                            color: theme.subtleText,
                          },
                        ]}
                      >
                        {post.subreddit}{" "}
                      </Text>
                    </Touchable>
                  )}
                  <Text
                    style={[
                      styles.smallText,
                      {
                        color: theme.subtleText,
                      },
                    ]}
                  >
                    by{" "}
                  </Text>
                  <Touchable
                    style={
                      showFeedVoteButtons
                        ? { flexShrink: 1, minWidth: 0 }
                        : undefined
                    }
                    activeOpacity={0.5}
                    onPress={() =>
                      pushURL(`https://www.reddit.com/user/${post.author}`)
                    }
                  >
                    <Text
                      numberOfLines={showFeedVoteButtons ? 1 : undefined}
                      ellipsizeMode="tail"
                      style={[
                        styles.boldedSmallText,
                        {
                          color: post.isModerator
                            ? theme.moderator
                            : theme.subtleText,
                        },
                      ]}
                    >
                      {post.author}
                    </Text>
                  </Touchable>
                </View>
                <View style={styles.metadataContainer}>
                  <Feather
                    name={
                      !showFeedVoteButtons &&
                      post.userVote === VoteOption.DownVote
                        ? "arrow-down"
                        : "arrow-up"
                    }
                    size={18}
                    color={currentVoteColor}
                  />
                  <Text
                    style={[styles.metadataText, { color: currentVoteColor }]}
                  >
                    {post.upvotes}
                  </Text>
                  <Feather
                    name="message-square"
                    size={18}
                    color={theme.subtleText}
                  />
                  <Text
                    style={[
                      styles.metadataText,
                      {
                        color: theme.subtleText,
                      },
                    ]}
                  >
                    {post.commentCount}
                  </Text>
                  <Feather name="clock" size={18} color={theme.subtleText} />
                  <Text
                    numberOfLines={showFeedVoteButtons ? 1 : undefined}
                    ellipsizeMode="tail"
                    style={[
                      styles.metadataText,
                      { color: theme.subtleText },
                      showFeedVoteButtons && {
                        flexShrink: 1,
                        minWidth: 0,
                      },
                    ]}
                  >
                    {post.timeSince}
                  </Text>
                  {showPostAwards && (
                    <Awards awards={post.awards} theme={theme} iconSize={16} />
                  )}
                </View>
              </View>
              {showFeedVoteButtons && (
                <View style={styles.feedVoteButtons}>
                  <Touchable
                    style={[
                      styles.feedVoteButton,
                      postCompactMode && styles.compactFeedVoteButton,
                      post.userVote === VoteOption.UpVote && {
                        backgroundColor: theme.upvote,
                      },
                    ]}
                    hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      voteOnPost(VoteOption.UpVote);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      post.userVote === VoteOption.UpVote
                        ? "Remove upvote"
                        : "Upvote"
                    }
                    accessibilityState={{
                      selected: post.userVote === VoteOption.UpVote,
                    }}
                  >
                    <Feather
                      name="arrow-up"
                      size={postCompactMode ? 24 : 28}
                      color={
                        post.userVote === VoteOption.UpVote
                          ? theme.text
                          : theme.subtleText
                      }
                    />
                  </Touchable>

                  <Touchable
                    style={[
                      styles.feedVoteButton,
                      postCompactMode && styles.compactFeedVoteButton,
                      post.userVote === VoteOption.DownVote && {
                        backgroundColor: theme.downvote,
                      },
                    ]}
                    hitSlop={{ top: 3, bottom: 3, left: 3, right: 3 }}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      voteOnPost(VoteOption.DownVote);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={
                      post.userVote === VoteOption.DownVote
                        ? "Remove downvote"
                        : "Downvote"
                    }
                    accessibilityState={{
                      selected: post.userVote === VoteOption.DownVote,
                    }}
                  >
                    <Feather
                      name="arrow-down"
                      size={postCompactMode ? 24 : 28}
                      color={
                        post.userVote === VoteOption.DownVote
                          ? theme.text
                          : theme.subtleText
                      }
                    />
                  </Touchable>
                </View>
              )}
            </View>
          </View>
          {post.saved && (
            <View
              style={[
                styles.bookmarkNotch,
                {
                  borderColor: theme.bookmark,
                },
              ]}
            />
          )}
        </Touchable>
        <View
          style={{
            backgroundColor: theme.divider,
            height: postCompactMode ? 1 : 10,
          }}
        />
      </Slideable>
    </PostInteractionProvider>
  );
}

const styles = StyleSheet.create({
  feedFooter: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
  },
  feedVoteButtons: {
    flexDirection: "row",
    alignItems: "center",
    flexShrink: 0,
    gap: 5,
  },
  feedVoteButton: {
    width: 38,
    height: 38,
    borderRadius: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  compactFeedVoteButton: {
    width: 30,
    height: 30,
  },
  postContainer: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    gap: 10,
  },
  bodyContainer: {
    flexShrink: 1,
  },
  subredditContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  subredditAtTopContainer: {
    marginBottom: 5,
  },
  subredditAtTopText: {
    fontSize: 12,
  },
  postTitle: {
    paddingHorizontal: 10,
  },
  postFlairContainer: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 5,
    alignSelf: "flex-start",
  },
  postFlair: {},
  postBody: {
    flex: 1,
  },
  footerLeft: {
    flex: 1,
  },
  footerRight: {
    flex: 1,
  },
  subAndAuthorContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
  },
  stickiedIcon: {
    marginRight: 7,
    fontSize: 16,
  },
  smallText: {
    fontSize: 14,
  },
  boldedSmallText: {
    fontSize: 14,
    fontWeight: "600",
  },
  metadataContainer: {
    flexDirection: "row",
    marginTop: 7,
    alignItems: "center",
  },
  metadataText: {
    fontSize: 14,
    marginLeft: 3,
    marginRight: 12,
  },
  bookmarkNotch: {
    position: "absolute",
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    backgroundColor: "transparent",
    borderStyle: "solid",
    borderLeftWidth: 15,
    borderBottomWidth: 15,
    borderLeftColor: "transparent",
  },
});
