import {
  useMediaLibraryPermissions,
  launchImageLibraryAsync,
  UIImagePickerPreferredAssetRepresentationMode,
} from "expo-image-picker";
import React, { useContext, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Alert,
  ActivityIndicator,
  Image,
  Switch,
} from "react-native";
import { Touchable } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";

import { UploadedImage, uploadImages } from "../../api/gql/Media";
import {
  CaptchaError,
  MAX_GALLERY_IMAGES,
  PostAttachment,
  submitPost,
  usePostRequirements,
} from "../../api/gql/SubmitPost";
import { ModalContext } from "../../contexts/ModalContext";
import { ThemeContext } from "../../contexts/SettingsContexts/ThemeContext";
import { useDraftState } from "../../db/functions/Drafts";
import * as Snudown from "../../external/snudown";
import RenderHtml from "../HTML/RenderHTML";
import MarkdownEditor from "../UI/MarkdownEditor";
import SegmentedPicker from "../UI/SegmentedPicker";
import RedditURL from "../../utils/RedditURL";
import { PostFlair } from "../../api/PostFlair";
import { useAllowedPostFlairs } from "../../api/gql/PostFlair";
import useContextMenu from "../../utils/useContextMenu";
import WebView from "react-native-webview";
import KeyStore from "../../utils/KeyStore";
import { useMMKVBoolean } from "react-native-mmkv";

type NewPostProps = {
  contentSent: (text: string) => void;
  subreddit: string;
};

type PostType = "self" | "link" | "image";

const DRAFT_PREFIX = "newPostDraft-";
const SEND_REPLIES_KEY = "newPostSendReplies";

export default function NewPostEditor({
  contentSent,
  subreddit,
}: NewPostProps) {
  const { theme } = useContext(ThemeContext);
  const { setModal } = useContext(ModalContext);

  const openContextMenu = useContextMenu();

  const allowedPostFlairs = useAllowedPostFlairs(subreddit);
  const requirements = usePostRequirements(subreddit);
  // Like the official app, only demand a flair the user can actually pick.
  const isFlairRequired =
    !!requirements?.isFlairRequired && allowedPostFlairs.length > 0;

  const [title, setTitle, clearTitleDraft] = useDraftState(
    DRAFT_PREFIX + "title-" + subreddit,
  );
  const [text, setText, clearTextDraft] = useDraftState(
    DRAFT_PREFIX + "text-" + subreddit,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [kind, setKind] = useState<PostType>("self");

  const [linkUrl, setLinkUrl] = useState("");
  const [isUploadingImg, setIsUploadingImg] = useState(false);
  const [images, setImages] = useState<
    (UploadedImage & { localUri: string })[]
  >([]);
  // Until the requirements load, allow a gallery; submit checks the real cap.
  const maxImages = requirements?.maxImages ?? MAX_GALLERY_IMAGES;
  // Link and image posts can have a body too, unless the subreddit forbids
  // bodies. A text post keeps its editor so getRequirementProblem can explain.
  const showBody =
    kind === "self" || requirements?.bodyPolicy !== "NOT_ALLOWED";
  const body = showBody ? text : "";

  const [mediaAccess, requestMediaAccess] = useMediaLibraryPermissions();

  const [selectedFlair, setSelectedFlair] = useState<PostFlair | null>(null);

  const [submitThroughBrowser, setSubmitThroughBrowser] = useState(false);

  const [storedSendReplies, setSendReplies] = useMMKVBoolean(SEND_REPLIES_KEY);
  const sendReplies = storedSendReplies ?? true;

  const selectFlair = async () => {
    const flairNames = allowedPostFlairs.map((flair) => flair.text);
    const flair = await openContextMenu({
      options: isFlairRequired ? flairNames : ["No Flair", ...flairNames],
    });
    if (flair === "No Flair") {
      setSelectedFlair(null);
    } else {
      setSelectedFlair(allowedPostFlairs.find((f) => f.text === flair) ?? null);
    }
  };

  const getRequirementProblem = () => {
    if (isFlairRequired && !selectedFlair) {
      return `r/${subreddit} requires a flair. Tap "Flair Required" next to the title to pick one.`;
    }
    if (
      kind === "self" &&
      requirements?.bodyPolicy === "REQUIRED" &&
      !text.trim()
    ) {
      return `r/${subreddit} requires text in the body of text posts.`;
    }
    if (
      kind === "self" &&
      requirements?.bodyPolicy === "NOT_ALLOWED" &&
      text.trim()
    ) {
      return `r/${subreddit} doesn't allow text in the body of posts. Remove it to post.`;
    }
    if (kind === "image") {
      if (images.length === 0) {
        return "Select an image to post.";
      }
      if (images.length > maxImages) {
        return maxImages === 1
          ? `r/${subreddit} doesn't allow galleries. Remove images until only one is left.`
          : `r/${subreddit} allows at most ${maxImages} images in a post.`;
      }
      const minGalleryImages = requirements?.minGalleryImages ?? 2;
      if (images.length > 1 && images.length < minGalleryImages) {
        return `r/${subreddit} requires at least ${minGalleryImages} images in a gallery.`;
      }
    }
    return null;
  };

  const submit = async () => {
    const problem = getRequirementProblem();
    if (problem) {
      Alert.alert("Can't submit post yet", problem);
      return;
    }
    setIsSubmitting(true);
    try {
      const attachment: PostAttachment =
        kind === "link"
          ? { kind, url: linkUrl }
          : kind === "image"
            ? { kind, images }
            : { kind };
      const newPostUrl = await submitPost(
        subreddit,
        title,
        body,
        attachment,
        selectedFlair?.id,
        sendReplies,
      );
      contentSent(newPostUrl);
      clearTitleDraft();
      clearTextDraft();
      setModal(undefined);
    } catch (e) {
      if (e instanceof CaptchaError) {
        Alert.alert(
          "Captcha Required",
          "Reddit is requesting a captcha to be completed to submit this post. Would you like to retry submitting this post through the in app browser?",
          [
            {
              text: "Cancel",
            },
            {
              text: "Ok",
              isPreferred: true,
              onPress: () => {
                setSubmitThroughBrowser(true);
                if (body) {
                  Clipboard.setStringAsync(body);
                  Alert.alert(
                    "Your post's body has been copied to your clipboard.",
                  );
                }
              },
            },
          ],
        );
      } else {
        Alert.alert(
          "Failed to submit post",
          e instanceof Error ? e.message : "Unknown error",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectImages = async () => {
    if (!mediaAccess?.granted && !mediaAccess?.canAskAgain) {
      Alert.alert(
        "Permission Denied",
        "Please enable media library access in settings to upload images.",
      );
      return;
    } else if (!mediaAccess?.granted) {
      const response = await requestMediaAccess();
      if (!response.granted) {
        Alert.alert(
          "Permission Denied",
          "Please enable media library access in settings to upload images.",
        );
        return;
      }
    }
    const remaining = maxImages - images.length;
    if (remaining <= 0) {
      return;
    }
    const result = await launchImageLibraryAsync({
      // Reddit doesn't take HEIC, the iPhone camera's format. Compatible mode
      // makes iOS hand over a JPEG instead. (quality < 1 doesn't: the picker
      // only re-encodes JPEGs and returns HEIC as is.)
      preferredAssetRepresentationMode:
        UIImagePickerPreferredAssetRepresentationMode.Compatible,
      allowsMultipleSelection: remaining > 1,
      selectionLimit: remaining,
      orderedSelection: true,
    });
    if (result.canceled) {
      return;
    }
    // Not every Android picker honors selectionLimit.
    const imageAssets = result.assets.slice(0, remaining);
    setIsUploadingImg(true);
    try {
      const uploaded = await uploadImages(imageAssets);
      setImages((current) => [
        ...current,
        ...uploaded.map((image, i) => ({
          ...image,
          localUri: imageAssets[i].uri,
        })),
      ]);
    } catch (e) {
      console.error("Image upload failed", e);
      Alert.alert(
        "Failed to upload image",
        e instanceof Error ? e.message : "Please try again later.",
      );
    } finally {
      setIsUploadingImg(false);
    }
  };

  const editImage = async (index: number) => {
    const option = await openContextMenu({
      options: [
        ...(index > 0 ? ["Move Earlier"] : []),
        ...(index < images.length - 1 ? ["Move Later"] : []),
        "Remove",
      ],
    });
    setImages((current) => {
      const next = [...current];
      if (option === "Remove") {
        next.splice(index, 1);
      } else if (option === "Move Earlier" || option === "Move Later") {
        const target = option === "Move Earlier" ? index - 1 : index + 1;
        [next[index], next[target]] = [next[target], next[index]];
      }
      return next;
    });
  };

  return (
    <View
      style={[
        styles.newPostContainer,
        {
          backgroundColor: theme.background,
        },
      ]}
    >
      <SafeAreaView style={styles.safeContainers}>
        <KeyboardAvoidingView style={styles.safeContainers} behavior="padding">
          <View
            style={[
              styles.topBar,
              {
                borderBottomColor: theme.tint,
              },
            ]}
          >
            <Touchable
              activeOpacity={0.2}
              animationDuration={{ in: 0, out: 150 }}
              style={[
                styles.topBarButton,
                {
                  left: 0,
                },
              ]}
              onPress={() => {
                setIsSubmitting(false);
                setModal(undefined);
              }}
            >
              <Text
                style={[
                  styles.topBarButtonText,
                  {
                    color: theme.iconOrTextButton,
                  },
                ]}
              >
                Cancel
              </Text>
            </Touchable>
            <Text
              style={[
                styles.topBarTitle,
                {
                  color: theme.text,
                },
              ]}
            >
              New Post
            </Text>
            {submitThroughBrowser ? null : isSubmitting ? (
              <ActivityIndicator
                size="small"
                color={theme.iconOrTextButton}
                style={{ position: "absolute", right: 0 }}
              />
            ) : (
              <Touchable
                activeOpacity={0.2}
                animationDuration={{ in: 0, out: 150 }}
                style={[
                  styles.topBarButton,
                  {
                    right: 0,
                  },
                ]}
                onPress={() => submit()}
              >
                <Text
                  style={[
                    styles.topBarButtonText,
                    {
                      color: theme.iconOrTextButton,
                      textAlign: "right",
                    },
                  ]}
                >
                  Post
                </Text>
              </Touchable>
            )}
          </View>
          {submitThroughBrowser ? (
            <WebView
              source={{
                uri: `https://new.reddit.com/r/${subreddit}/submit/?type=${kind === "self" ? "text" : kind}`,
              }}
              sharedCookiesEnabled={true}
              thirdPartyCookiesEnabled={true}
            ></WebView>
          ) : (
            <ScrollView
              contentContainerStyle={{ flexGrow: 1 }}
              keyboardShouldPersistTaps="handled"
            >
              <SegmentedPicker<PostType>
                options={[
                  { value: "self", label: "Text Post" },
                  { value: "link", label: "Link Post" },
                  { value: "image", label: "Image Post" },
                ]}
                value={kind}
                onChange={setKind}
              />
              <View
                style={[
                  styles.titleContainer,
                  {
                    borderBottomColor: theme.divider,
                    backgroundColor: theme.tint,
                  },
                ]}
              >
                <TextInput
                  style={[
                    styles.titleInput,
                    {
                      color: theme.text,
                    },
                  ]}
                  placeholder="Title"
                  placeholderTextColor={theme.verySubtleText}
                  value={title}
                  onChangeText={setTitle}
                  scrollEnabled={false}
                />
                {allowedPostFlairs.length > 0 && (
                  <Touchable
                    activeOpacity={0.2}
                    animationDuration={{ in: 0, out: 150 }}
                    style={[
                      styles.flairBtn,
                      {
                        backgroundColor: theme.buttonBg,
                      },
                    ]}
                    onPress={() => selectFlair()}
                  >
                    <Text style={{ color: theme.buttonText }} numberOfLines={1}>
                      {selectedFlair?.text ??
                        (isFlairRequired ? "Flair Required" : "Select Flair")}
                    </Text>
                  </Touchable>
                )}
              </View>
              <Touchable
                onPress={() => {
                  KeyStore.set(SEND_REPLIES_KEY, !sendReplies);
                  setSendReplies(!sendReplies);
                }}
                style={[
                  styles.settingRow,
                  {
                    backgroundColor: theme.tint,
                  },
                ]}
              >
                <Text style={[styles.settingLabel, { color: theme.text }]}>
                  Send replies to my inbox
                </Text>
                <Switch
                  trackColor={{
                    false: theme.iconSecondary,
                    true: theme.iconPrimary,
                  }}
                  value={sendReplies}
                  onValueChange={() => {
                    KeyStore.set(SEND_REPLIES_KEY, !sendReplies);
                    setSendReplies(!sendReplies);
                  }}
                />
              </Touchable>
              {kind === "link" ? (
                <TextInput
                  style={[
                    styles.urlInput,
                    {
                      color: theme.text,
                      borderBottomColor: theme.divider,
                      backgroundColor: theme.tint,
                    },
                  ]}
                  placeholder="URL"
                  placeholderTextColor={theme.verySubtleText}
                  value={linkUrl}
                  onChangeText={setLinkUrl}
                  scrollEnabled={false}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                />
              ) : kind === "image" ? (
                <>
                  {images.length < maxImages && (
                    <Touchable
                      style={[
                        styles.uploadImageButton,
                        {
                          backgroundColor: theme.iconPrimary,
                        },
                      ]}
                      activeOpacity={0.5}
                      animationDuration={{ in: 0, out: 150 }}
                      onPress={() => !isUploadingImg && selectImages()}
                    >
                      {isUploadingImg ? (
                        <ActivityIndicator size="small" color={theme.text} />
                      ) : (
                        <Text
                          style={[
                            styles.uploadImageText,
                            {
                              color: theme.text,
                            },
                          ]}
                        >
                          {images.length > 0
                            ? "Add More Images"
                            : maxImages > 1
                              ? "Select Images"
                              : "Select Image"}
                        </Text>
                      )}
                    </Touchable>
                  )}
                  {images.length > 0 && (
                    <>
                      <ScrollView
                        horizontal
                        contentContainerStyle={styles.thumbnails}
                        keyboardShouldPersistTaps="handled"
                      >
                        {images.map((image, i) => (
                          <Touchable
                            key={image.mediaId}
                            activeOpacity={0.5}
                            animationDuration={{ in: 0, out: 150 }}
                            onPress={() => editImage(i)}
                          >
                            {/**
                             * Must not be flattened: on iOS, the RNGH Touchable's underlay sublayer
                             * at index 0 would put a badge mounted later below the image.
                             */}
                            <View collapsable={false}>
                              <Image
                                src={image.localUri}
                                style={styles.thumbnail}
                              />
                              {images.length > 1 && (
                                <View
                                  style={[
                                    styles.thumbnailIndex,
                                    { backgroundColor: theme.background },
                                  ]}
                                >
                                  <Text style={{ color: theme.text }}>
                                    {i + 1}
                                  </Text>
                                </View>
                              )}
                            </View>
                          </Touchable>
                        ))}
                      </ScrollView>
                      <Text
                        style={[
                          styles.thumbnailHint,
                          { color: theme.subtleText },
                        ]}
                      >
                        {images.length > 1
                          ? `Tap an image to move or remove it. ${images.length}/${maxImages} images.`
                          : "Tap the image to remove it."}
                      </Text>
                    </>
                  )}
                </>
              ) : null}
              {showBody && (
                <>
                  <MarkdownEditor
                    setText={setText}
                    text={text}
                    placeholder={
                      kind !== "self"
                        ? "Add some details (optional)..."
                        : requirements?.bodyPolicy === "REQUIRED"
                          ? "Write your post (required)..."
                          : requirements?.bodyPolicy === "NOT_ALLOWED"
                            ? "Leave empty: this subreddit only allows a title"
                            : "Write your post..."
                    }
                    showCustomThemeOption={new RedditURL(
                      `https://www.reddit.com/r/${subreddit}`,
                    ).supportsSharingThemes()}
                  />
                  <View
                    style={[
                      styles.previewTypeContainer,
                      {
                        backgroundColor: theme.tint,
                        borderBottomColor: theme.divider,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.previewTypeText,
                        {
                          color: theme.text,
                        },
                      ]}
                    >
                      Preview
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.renderHTMLContainer,
                      {
                        backgroundColor: theme.background,
                      },
                    ]}
                  >
                    <RenderHtml
                      html={
                        Snudown.markdown(text).replaceAll(/>\s+</g, "><") // Remove whitespace between tags
                      }
                    />
                  </View>
                </>
              )}
            </ScrollView>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  newPostContainer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1,
    paddingVertical: 10,
  },
  safeContainers: {
    flex: 1,
  },
  topBar: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 5,
    paddingBottom: 10,
    marginHorizontal: 20,
    borderBottomWidth: 1,
    position: "relative",
  },
  topBarButton: {
    position: "absolute",
  },
  topBarTitle: {
    fontSize: 18,
  },
  topBarButtonText: {
    fontSize: 18,
    width: 100,
  },
  titleContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 5,
    marginVertical: 10,
    borderRadius: 15,
  },
  titleInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 15,
    paddingHorizontal: 20,
  },
  flairBtn: {
    padding: 10,
    borderRadius: 15,
    maxWidth: 100,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 5,
    marginBottom: 10,
    paddingVertical: 10,
    paddingLeft: 20,
    paddingRight: 10,
    borderRadius: 15,
  },
  settingLabel: {
    fontSize: 16,
  },
  urlInput: {
    fontSize: 16,
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: 15,
    marginHorizontal: 5,
    marginVertical: 10,
  },
  previewTypeContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 10,
    marginTop: 5,
    borderBottomWidth: 1,
  },
  previewTypeText: {
    fontSize: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderRadius: 5,
    overflow: "hidden",
  },
  renderHTMLContainer: {
    minHeight: 150,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  uploadImageButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 15,
    marginHorizontal: 5,
    marginVertical: 10,
    alignSelf: "center",
  },
  uploadImageText: {
    textAlign: "center",
    fontSize: 16,
  },
  thumbnails: {
    gap: 10,
    paddingHorizontal: 10,
    marginVertical: 10,
  },
  thumbnail: {
    width: 110,
    height: 110,
    borderRadius: 10,
  },
  thumbnailIndex: {
    position: "absolute",
    top: 5,
    left: 5,
    minWidth: 22,
    paddingHorizontal: 5,
    borderRadius: 11,
    alignItems: "center",
  },
  thumbnailHint: {
    fontSize: 13,
    marginHorizontal: 15,
    marginBottom: 10,
  },
});
