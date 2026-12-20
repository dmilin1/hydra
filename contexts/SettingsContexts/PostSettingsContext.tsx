import { createContext } from "react";
import { useMMKVBoolean, useMMKVNumber } from "react-native-mmkv";
import { Dimensions } from "react-native";
import { SPLIT_VIEW_MIN_WIDTH } from "../../utils/useSplitViewSupport";

const initialValues = {
  postCompactMode: Dimensions.get("screen").width >= SPLIT_VIEW_MIN_WIDTH,
  showThumbnailsOnRightSide: false,
  subredditAtTop: false,
  showSubredditIcon: true,
  postTitleLength: 2,
  postTextLength: 3,
  linkDescriptionLength: 10,
  showPostFlair: true,
  showPostAwards: true,
  showFeedVoteButtons: false,
  blurSpoilers: true,
  blurNSFW: true,
  showPostSummary: true,
  collapsePostSummary: false,
  autoPlayVideos: true,
  muteVideosByDefault: true,
  liveTextInteraction: false,
  tapToCollapsePost: true,
  slideAnywhereToScrub: false,
  showMediaPostInfo: true,
};

const initialPostSettingsContext = {
  ...initialValues,
  togglePostCompactMode: (_newValue?: boolean) => {},
  toggleShowThumbnailsOnRightSide: (_newValue?: boolean) => {},
  toggleSubredditAtTop: (_newValue?: boolean) => {},
  toggleSubredditIcon: (_newValue?: boolean) => {},
  changePostTitleLength: (_newValue: number) => {},
  changePostTextLength: (_newValue: number) => {},
  changeLinkDescriptionLength: (_newValue: number) => {},
  toggleShowPostFlair: (_newValue?: boolean) => {},
  toggleShowPostAwards: (_newValue?: boolean) => {},
  toggleShowFeedVoteButtons: (_newValue?: boolean) => {},
  toggleBlurSpoilers: (_newValue?: boolean) => {},
  toggleBlurNSFW: (_newValue?: boolean) => {},
  toggleShowPostSummary: (_newValue?: boolean) => {},
  toggleCollapsePostSummary: (_newValue?: boolean) => {},
  toggleAutoPlayVideos: (_newValue?: boolean) => {},
  toggleMuteVideosByDefault: (_newValue?: boolean) => {},
  toggleLiveTextInteraction: (_newValue?: boolean) => {},
  toggleTapToCollapsePost: (_newValue?: boolean) => {},
  toggleSlideAnywhereToScrub: (_newValue?: boolean) => {},
  toggleShowMediaPostInfo: (_newValue?: boolean) => {},
};

export const PostSettingsContext = createContext(initialPostSettingsContext);

export function PostSettingsProvider({ children }: React.PropsWithChildren) {
  const [storedPostCompactMode, setPostCompactMode] =
    useMMKVBoolean("postCompactMode");
  const postCompactMode =
    storedPostCompactMode ?? initialValues.postCompactMode;

  const [storedShowThumbnailsOnRightSide, setShowThumbnailsOnRightSide] =
    useMMKVBoolean("showThumbnailsOnRightSide");
  const showThumbnailsOnRightSide =
    storedShowThumbnailsOnRightSide ?? initialValues.showThumbnailsOnRightSide;

  const [storedSubredditAtTop, setSubredditAtTop] =
    useMMKVBoolean("subredditAtTop");
  const subredditAtTop = storedSubredditAtTop ?? initialValues.subredditAtTop;

  const [storedShowSubredditIcon, setShowSubredditIcon] =
    useMMKVBoolean("showSubredditIcon");
  const showSubredditIcon =
    storedShowSubredditIcon ?? initialValues.showSubredditIcon;

  const [storedPostTitleLength, setPostTitleLength] =
    useMMKVNumber("postTitleLength");
  const postTitleLength =
    storedPostTitleLength ?? initialValues.postTitleLength;

  const [storedPostTextLength, setPostTextLength] =
    useMMKVNumber("postTextLength");
  const postTextLength = storedPostTextLength ?? initialValues.postTextLength;

  const [storedLinkDescriptionLength, setLinkDescriptionLength] = useMMKVNumber(
    "linkDescriptionLength",
  );
  const linkDescriptionLength =
    storedLinkDescriptionLength ?? initialValues.linkDescriptionLength;

  const [storedShowPostFlair, setShowPostFlair] =
    useMMKVBoolean("showPostFlair");
  const showPostFlair = storedShowPostFlair ?? initialValues.showPostFlair;

  const [storedShowPostAwards, setShowPostAwards] =
    useMMKVBoolean("showPostAwards");
  const showPostAwards = storedShowPostAwards ?? initialValues.showPostAwards;

  const [storedShowFeedVoteButtons, setShowFeedVoteButtons] = useMMKVBoolean(
    "showFeedVoteButtons",
  );
  const showFeedVoteButtons =
    storedShowFeedVoteButtons ?? initialValues.showFeedVoteButtons;

  const [storedBlurSpoilers, setBlurSpoilers] = useMMKVBoolean("blurSpoilers");
  const blurSpoilers = storedBlurSpoilers ?? initialValues.blurSpoilers;

  const [storedBlurNSFW, setBlurNSFW] = useMMKVBoolean("blurNSFW");
  const blurNSFW = storedBlurNSFW ?? initialValues.blurNSFW;

  const [storedShowPostSummary, setShowPostSummary] =
    useMMKVBoolean("showPostSummary");
  const showPostSummary =
    storedShowPostSummary ?? initialValues.showPostSummary;

  const [storedCollapsePostSummary, setCollapsePostSummary] = useMMKVBoolean(
    "collapsePostSummary",
  );
  const collapsePostSummary =
    storedCollapsePostSummary ?? initialValues.collapsePostSummary;

  const [storedAutoPlayVideos, setAutoPlayVideos] =
    useMMKVBoolean("autoPlayVideos");
  const autoPlayVideos = storedAutoPlayVideos ?? initialValues.autoPlayVideos;

  const [storedMuteVideosByDefault, setMuteVideosByDefault] = useMMKVBoolean(
    "muteVideosByDefault",
  );
  const muteVideosByDefault =
    storedMuteVideosByDefault ?? initialValues.muteVideosByDefault;

  const [storedliveTextInteraction, setliveTextInteraction] = useMMKVBoolean(
    "liveTextInteraction",
  );
  const liveTextInteraction =
    storedliveTextInteraction ?? initialValues.liveTextInteraction;

  const [storedTapToCollapsePost, setTapToCollapsePost] =
    useMMKVBoolean("tapToCollapsePost");
  const tapToCollapsePost =
    storedTapToCollapsePost ?? initialValues.tapToCollapsePost;

  const [storedSlideAnywhereToScrub, setSlideAnywhereToScrub] = useMMKVBoolean(
    "slideAnywhereToScrub",
  );
  const slideAnywhereToScrub =
    storedSlideAnywhereToScrub ?? initialValues.slideAnywhereToScrub;

  const [storedShowMediaPostInfo, setShowMediaPostInfo] =
    useMMKVBoolean("showMediaPostInfo");
  const showMediaPostInfo =
    storedShowMediaPostInfo ?? initialValues.showMediaPostInfo;

  return (
    <PostSettingsContext.Provider
      value={{
        postCompactMode: postCompactMode ?? initialValues.postCompactMode,
        togglePostCompactMode: (newValue = !postCompactMode) =>
          setPostCompactMode(newValue),

        showThumbnailsOnRightSide:
          showThumbnailsOnRightSide ?? initialValues.showThumbnailsOnRightSide,
        toggleShowThumbnailsOnRightSide: (
          newValue = !showThumbnailsOnRightSide,
        ) => setShowThumbnailsOnRightSide(newValue),

        subredditAtTop: subredditAtTop ?? initialValues.subredditAtTop,
        toggleSubredditAtTop: (newValue = !subredditAtTop) =>
          setSubredditAtTop(newValue),

        showSubredditIcon: showSubredditIcon ?? initialValues.showSubredditIcon,
        toggleSubredditIcon: (newValue = !showSubredditIcon) =>
          setShowSubredditIcon(newValue),

        postTitleLength: postTitleLength ?? initialValues.postTitleLength,
        changePostTitleLength: (newValue: number) =>
          setPostTitleLength(newValue),

        postTextLength: postTextLength ?? initialValues.postTextLength,
        changePostTextLength: (newValue: number) => setPostTextLength(newValue),

        linkDescriptionLength:
          linkDescriptionLength ?? initialValues.linkDescriptionLength,
        changeLinkDescriptionLength: (newValue: number) =>
          setLinkDescriptionLength(newValue),

        showPostFlair: showPostFlair ?? initialValues.showPostFlair,
        toggleShowPostFlair: (newValue = !showPostFlair) =>
          setShowPostFlair(newValue),

        showPostAwards,
        toggleShowPostAwards: (newValue = !showPostAwards) =>
          setShowPostAwards(newValue),

        showFeedVoteButtons:
          showFeedVoteButtons ?? initialValues.showFeedVoteButtons,
        toggleShowFeedVoteButtons: (newValue = !showFeedVoteButtons) =>
          setShowFeedVoteButtons(newValue),

        blurSpoilers: blurSpoilers ?? initialValues.blurSpoilers,
        toggleBlurSpoilers: (newValue = !blurSpoilers) =>
          setBlurSpoilers(newValue),

        blurNSFW: blurNSFW ?? initialValues.blurNSFW,
        toggleBlurNSFW: (newValue = !blurNSFW) => setBlurNSFW(newValue),

        showPostSummary: showPostSummary ?? initialValues.showPostSummary,
        toggleShowPostSummary: (newValue = !showPostSummary) =>
          setShowPostSummary(newValue),

        collapsePostSummary,
        toggleCollapsePostSummary: (newValue = !collapsePostSummary) =>
          setCollapsePostSummary(newValue),

        autoPlayVideos: autoPlayVideos ?? initialValues.autoPlayVideos,
        toggleAutoPlayVideos: (newValue = !autoPlayVideos) =>
          setAutoPlayVideos(newValue),

        muteVideosByDefault:
          muteVideosByDefault ?? initialValues.muteVideosByDefault,
        toggleMuteVideosByDefault: (newValue = !muteVideosByDefault) =>
          setMuteVideosByDefault(newValue),

        liveTextInteraction:
          liveTextInteraction ?? initialValues.liveTextInteraction,
        toggleLiveTextInteraction: (newValue = !liveTextInteraction) =>
          setliveTextInteraction(newValue),

        tapToCollapsePost: tapToCollapsePost ?? initialValues.tapToCollapsePost,
        toggleTapToCollapsePost: (newValue = !tapToCollapsePost) =>
          setTapToCollapsePost(newValue),

        slideAnywhereToScrub,
        toggleSlideAnywhereToScrub: (newValue = !slideAnywhereToScrub) =>
          setSlideAnywhereToScrub(newValue),

        showMediaPostInfo,
        toggleShowMediaPostInfo: (newValue = !showMediaPostInfo) =>
          setShowMediaPostInfo(newValue),
      }}
    >
      {children}
    </PostSettingsContext.Provider>
  );
}
