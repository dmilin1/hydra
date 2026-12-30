import AntDesign from "@react-native-vector-icons/ant-design";
import { BlurView } from "expo-blur";
import React, { useContext, useRef, useState } from "react";
import { Text, StyleSheet, View, Platform } from "react-native";

import CrossPost from "./PostMediaParts/CrossPost";
import ImageViewer from "./PostMediaParts/ImageViewer";
import Link from "./PostMediaParts/Link";
import PollViewer from "./PostMediaParts/PollViewer";
import VideoPlayer from "./PostMediaParts/VideoPlayer";
import { PostDetail } from "../../../../api/PostDetail";
import { Post } from "../../../../api/Posts";
import { PostSettingsContext } from "../../../../contexts/SettingsContexts/PostSettingsContext";
import { ThemeContext } from "../../../../contexts/SettingsContexts/ThemeContext";
import RenderHtml from "../../../HTML/RenderHTML";
import { extractThemeFromText } from "../../../../utils/colors";
import ThemeImport from "../../../UI/Themes/ThemeImport";
import { CustomTheme } from "../../../../constants/Themes";
import { Touchable } from "react-native-gesture-handler";
import { textDirectionStyle } from "../../../../utils/textDirection";

export type PostMediaChanges = Partial<Pick<Post, "poll" | "crossPost">>;

type PostMediaProps = {
  post: Post | PostDetail;
  renderHTML?: boolean;
  maxLines?: number;
  /** Without it, the post is static: its poll can't be voted in. */
  onChange?: (changes: PostMediaChanges) => void;
};

export default function PostMedia({
  post,
  renderHTML = true,
  maxLines,
  onChange,
}: PostMediaProps) {
  const { theme } = useContext(ThemeContext);
  const { blurNSFW, blurSpoilers } = useContext(PostSettingsContext);

  const isBlurable =
    (blurNSFW && post.isNSFW) || (blurSpoilers && post.isSpoiler);

  const [blur, setBlur] = useState(isBlurable);

  const lastLoadedPost = useRef(post.id);
  if (lastLoadedPost.current !== post.id) {
    // Component was recycled by FlashList. Need to reset state.
    // https://shopify.github.io/flash-list/docs/recycling
    lastLoadedPost.current = post.id;
    setBlur(isBlurable);
  }

  let postText = post.text;
  let customThemes: CustomTheme[] = [];
  if (!renderHTML) {
    const { customThemes: custThemes, remainingText } = extractThemeFromText(
      post.text,
    );
    postText = remainingText;
    customThemes = custThemes;
  }

  const { crossPost } = post;

  return crossPost ? (
    <CrossPost
      post={crossPost}
      onChange={
        onChange &&
        ((changes) => onChange({ crossPost: { ...crossPost, ...changes } }))
      }
    />
  ) : (
    /**
     * Must not be flattened. Otherwise the blur cover gets inserted directly into the post's RNGH
     * Touchable, whose iOS underlay sublayer at index 0 shifts later inserts below their siblings,
     * drawing the post contents on top of the blur cover in recycled cells.
     */
    <View collapsable={false}>
      {/* On Android, the blur cover becomes see-thru when the post has been read. Making the contents invisible fixes this problem. */}
      <View style={{ opacity: Platform.OS === "android" && blur ? 0 : 1 }}>
        {post.videos.length > 0 && !post.crossCommentLink ? (
          <View style={styles.videoContainer}>
            <VideoPlayer post={post} />
          </View>
        ) : post.images.length > 0 &&
          !post.crossCommentLink &&
          /**
           * This last condition is weird. If the post has an external link,
           * we usually don't want to render it because for news link posts,
           * we end up double rendering the images on them. However, if the
           * link has no open graph image, then it's safe to render any
           * images on it. One example of this is imgur link posts which have
           * images and an external link, but no open graph image.
           *
           * https://www.reddit.com/r/HydraClient/comments/1vj3g9c/why_isnt_the_image_in_this_post_showing_inline/
           * https://www.reddit.com/r/EufyCam/comments/1vj2qsr/this_was_a_fun_thumbnail_notification/
           */
          (!post.externalLink || !post.openGraphData?.image) ? (
          <View style={styles.imgContainer}>
            <ImageViewer
              images={post.images}
              aspectRatio={post.mediaAspectRatio}
              post={post}
            />
          </View>
        ) : null}
        {(post.externalLink || post.crossCommentLink) && <Link post={post} />}
        {renderHTML
          ? post.html && (
              <View style={styles.bodyHTMLContainer}>
                <RenderHtml html={post.html} />
              </View>
            )
          : postText &&
            maxLines !== 0 && (
              <View style={styles.bodyTextContainer}>
                <Text
                  numberOfLines={maxLines}
                  style={[
                    styles.bodyText,
                    {
                      color: theme.subtleText,
                    },
                    textDirectionStyle(postText),
                  ]}
                >
                  {postText.trim()}
                </Text>
              </View>
            )}
        {post.poll && (
          <View style={styles.pollContainer}>
            <PollViewer
              // Lists recycle this component for other posts.
              key={post.id}
              postName={post.name}
              poll={post.poll}
              onVoted={onChange && ((poll) => onChange({ poll }))}
            />
          </View>
        )}
        {customThemes.map((customTheme, i) => (
          <ThemeImport key={customTheme.name + i} customTheme={customTheme} />
        ))}
      </View>
      {isBlurable && blur && (
        <Touchable
          style={[
            styles.blurContainer,
            {
              backgroundColor:
                Platform.OS === "android" ? theme.background : undefined,
            },
          ]}
          onPress={() => setBlur(false)}
        >
          <BlurView intensity={80} style={styles.blur} />
          <View style={styles.blurIconContainer}>
            <View
              style={[
                styles.blurIconBox,
                {
                  backgroundColor: theme.background,
                },
              ]}
            >
              <AntDesign name="eye" size={22} color={theme.subtleText} />
              <Text style={{ color: theme.subtleText }}>
                {post.isNSFW ? "NSFW" : post.isSpoiler ? "Spoiler" : ""}
              </Text>
            </View>
          </View>
        </Touchable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  crossPostContainer: {
    marginHorizontal: 10,
    marginVertical: 10,
    borderRadius: 10,
    borderWidth: 3,
  },
  externalLinkContainer: {
    marginVertical: 10,
    marginHorizontal: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 3,
  },
  bodyTextContainer: {
    marginHorizontal: 10,
    marginVertical: 10,
  },
  bodyHTMLContainer: {
    marginHorizontal: 15,
  },
  bodyText: {
    fontSize: 15,
  },
  imgContainer: {
    marginVertical: 10,
  },
  videoContainer: {
    marginVertical: 10,
  },
  video: {
    flex: 1,
  },
  pollContainer: {
    marginVertical: 10,
    marginHorizontal: 10,
  },
  blurContainer: {
    position: "absolute",
    top: 0,
    width: "100%",
    height: "100%",
  },
  blur: {
    width: "100%",
    height: "100%",
  },
  blurIconContainer: {
    position: "absolute",
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  blurIconBox: {
    flexDirection: "row",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: "pink",
    alignItems: "center",
  },
});
