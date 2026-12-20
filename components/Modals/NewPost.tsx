import {
  useMediaLibraryPermissions,
  launchImageLibraryAsync,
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

import { uploadImage } from "../../api/gql/Media";
import {
  CaptchaError,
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
  const [uploadedImg, setUploadedImg] = useState<{
    url: string;
    localUri: string;
    aspectRatio: number;
  }>();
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
      const newPostUrl = await submitPost(
        subreddit,
        kind,
        title,
        body,
        kind === "link" ? linkUrl : (uploadedImg?.url ?? ""),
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

  const selectImage = async () => {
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
    const result = await launchImageLibraryAsync({
      // Forces iOS to convert HEIC to JPEG
      quality: 0.9999,
    });
    if (result.canceled) {
      return;
    }
    const imageAsset = result.assets[0];
    setIsUploadingImg(true);
    try {
      setUploadedImg({
        url: await uploadImage(imageAsset),
        localUri: imageAsset.uri,
        aspectRatio:
          imageAsset.width && imageAsset.height
            ? imageAsset.width / imageAsset.height
            : 1,
      });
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
                  <Touchable
                    style={[
                      styles.uploadImageButton,
                      {
                        backgroundColor: theme.iconPrimary,
                      },
                    ]}
                    activeOpacity={0.5}
                    animationDuration={{ in: 0, out: 150 }}
                    onPress={() => selectImage()}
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
                        Select Image
                      </Text>
                    )}
                  </Touchable>
                  {uploadedImg ? (
                    <Image
                      src={uploadedImg.localUri}
                      style={[
                        styles.image,
                        { aspectRatio: uploadedImg.aspectRatio },
                      ]}
                      resizeMode="contain"
                    />
                  ) : null}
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
  image: {
    width: "100%",
    maxHeight: 400,
    marginVertical: 10,
    alignSelf: "center",
  },
});
