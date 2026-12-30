import * as ExpoOrientation from "expo-screen-orientation";
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { Animated, AppState, StyleSheet, View } from "react-native";
import {
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

import { Post } from "../../../../api/Posts";
import { PostDetail } from "../../../../api/PostDetail";
import { useSharedVideoPlayer } from "../../../../utils/useSharedVideoPlayer";
import { MediaItem } from "../types";
import AlbumNavigation from "./AlbumNavigation";
import { SaveMediaButton, ShareMediaButton } from "./MediaActionButtons";
import {
  OVERLAY_BACKGROUND_COLOR,
  OverlayInteractionContext,
  OverlayIsland,
} from "./OverlayContext";
import PostInfoHeader from "./PostInfoHeader";
import {
  PlaybackCluster,
  PlaybackRateButton,
  MuteButton,
} from "./VideoPlaybackControls";
import VideoSeekBar from "./VideoSeekBar";
import { useVerticalBarEdgeIOS } from "expo-status-bar";

const AUTO_HIDE_MS = 3500;

// How far the folded iPhone Duo's camera reaches in from the screen edges
const DUO_CAMERA_REACH = 66;

/**
 * The status bar is hidden on the iPhone Duo, but its side inset is still
 * reported. Only the camera needs avoiding, so the insets are replaced with
 * padding on whichever row the camera is in.
 */
function useHorizontalPadding() {
  const insets = useSafeAreaInsets();
  const { width, height } = useSafeAreaFrame();
  const isIphoneDuo = !!useVerticalBarEdgeIOS();
  const [orientation, setOrientation] = useState(
    ExpoOrientation.Orientation.UNKNOWN,
  );

  useEffect(() => {
    ExpoOrientation.getOrientationAsync().then(setOrientation);
    const subscription = ExpoOrientation.addOrientationChangeListener((e) =>
      setOrientation(e.orientationInfo.orientation),
    );
    return () => subscription.remove();
  }, []);

  if (!isIphoneDuo) {
    const padding = { paddingLeft: insets.left, paddingRight: insets.right };
    return { header: padding, bottom: padding };
  }
  // The unfolded screen is at least 669pt on its short side, the folded one 466pt
  if (Math.min(width, height) > 500) return { header: {}, bottom: {} };
  if (height > width) {
    return { header: { paddingRight: DUO_CAMERA_REACH }, bottom: {} };
  }
  // Pads both possible corners until the landscape direction is known
  const { LANDSCAPE_LEFT, LANDSCAPE_RIGHT } = ExpoOrientation.Orientation;
  return {
    header: {
      paddingLeft: orientation === LANDSCAPE_LEFT ? 0 : DUO_CAMERA_REACH,
    },
    bottom: {
      paddingRight: orientation === LANDSCAPE_RIGHT ? 0 : DUO_CAMERA_REACH,
    },
  };
}

export type MediaOverlayHandle = {
  toggle: () => void;
};

type MediaOverlayProps = {
  post: Post | PostDetail | null;
  focusedItem: MediaItem | undefined;
  albumIndex: number;
  albumSize: number;
  onAlbumStep: (direction: "left" | "right") => void;
  closeViewer: () => void;
};

/**
 * The full chrome layer of the media viewer. Owns its own visibility: it
 * starts shown, fades out after a few seconds of video playback, and the
 * viewer toggles it through the imperative handle when the content is tapped.
 */
const MediaOverlay = forwardRef<MediaOverlayHandle, MediaOverlayProps>(
  function MediaOverlay(
    { post, focusedItem, albumIndex, albumSize, onAlbumStep, closeViewer },
    ref,
  ) {
    const insets = useSafeAreaInsets();
    const horizontalPadding = useHorizontalPadding();
    const [isBackgrounded, setIsBackgrounded] = useState(
      AppState.currentState === "background",
    );
    const [visible, setVisible] = useState(true);
    const visibleRef = useRef(true);
    const opacity = useRef(new Animated.Value(1));
    const isPlayingRef = useRef(false);
    const hideTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

    const videoItem =
      focusedItem?.type === "video" && !focusedItem.source.sourceLoadError
        ? focusedItem
        : null;

    /**
     * We need to drop the player when the app is backgrounded or the player
     * can't be discarded to reduce memory. This is essentially the
     * MediaOverlay version of DismountWhenBackgrounded wrapping the video
     * components.
     */
    const player = useSharedVideoPlayer(
      videoItem && !isBackgrounded ? (videoItem.source.source ?? null) : null,
      true,
    );

    const showVideoControls = !!videoItem && !!player;

    const hasAudio = videoItem?.source.hasAudio ?? false;

    const cancelAutoHide = () => {
      if (hideTimeout.current) {
        clearTimeout(hideTimeout.current);
        hideTimeout.current = null;
      }
    };

    const bumpAutoHide = () => {
      cancelAutoHide();
      hideTimeout.current = setTimeout(() => {
        hideTimeout.current = null;
        if (isPlayingRef.current) {
          setVisibility(false);
        }
      }, AUTO_HIDE_MS);
    };

    const setVisibility = (shown: boolean) => {
      visibleRef.current = shown;
      setVisible(shown);
      Animated.timing(opacity.current, {
        toValue: shown ? 1 : 0,
        duration: 150,
        useNativeDriver: true,
      }).start();
      if (shown) {
        bumpAutoHide();
      } else {
        cancelAutoHide();
      }
    };

    useImperativeHandle(ref, () => ({
      toggle: () => setVisibility(!visibleRef.current),
    }));

    useEffect(() => {
      const subscription = AppState.addEventListener("change", (state) =>
        setIsBackgrounded(state === "background"),
      );
      return () => subscription.remove();
    }, []);

    /**
     * Playback drives the countdown: controls stay up while the video is
     * paused, and scrubbing pauses the video so it suspends the countdown
     * for free.
     */
    useEffect(() => {
      if (!player) {
        isPlayingRef.current = false;
        cancelAutoHide();
        return;
      }
      const applyPlaying = (playing: boolean) => {
        isPlayingRef.current = playing;
        if (playing) {
          bumpAutoHide();
        } else {
          cancelAutoHide();
        }
      };
      applyPlaying(player.playing);
      const subscription = player.addListener("playingChange", (e) =>
        applyPlaying(e.isPlaying),
      );
      return () => subscription.remove();
    }, [player]);

    useEffect(() => () => cancelAutoHide(), []);

    return (
      <Animated.View
        style={[
          styles.overlay,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
            opacity: opacity.current,
          },
        ]}
        pointerEvents={visible ? "box-none" : "none"}
      >
        <OverlayInteractionContext.Provider value={{ bumpAutoHide }}>
          <View style={styles.middle} pointerEvents="box-none">
            {showVideoControls ? (
              <PlaybackCluster
                key={`cluster-${videoItem.source.source}`}
                player={player}
              />
            ) : null}
          </View>
          {post ? (
            <View style={horizontalPadding.header} pointerEvents="box-none">
              <PostInfoHeader post={post} closeViewer={closeViewer} />
            </View>
          ) : null}
          <View
            style={[styles.bottom, horizontalPadding.bottom]}
            pointerEvents="box-none"
          >
            {showVideoControls ? (
              <>
                {albumSize > 1 ? (
                  <AlbumNavigation
                    albumIndex={albumIndex}
                    albumSize={albumSize}
                    onStep={onAlbumStep}
                  />
                ) : null}
                <View
                  key={`actions-${videoItem.source.source}`}
                  style={styles.videoActionsContainer}
                >
                  <OverlayIsland style={styles.videoActionsRow}>
                    <MuteButton player={player} hasAudio={hasAudio} />
                    <PlaybackRateButton player={player} />
                  </OverlayIsland>
                  <OverlayIsland style={styles.videoActionsRow}>
                    <SaveMediaButton item={videoItem} />
                    <ShareMediaButton item={videoItem} />
                  </OverlayIsland>
                </View>
                <OverlayIsland
                  key={`controls-${videoItem.source.source}`}
                  style={styles.controlsCard}
                >
                  <VideoSeekBar player={player} />
                </OverlayIsland>
              </>
            ) : focusedItem?.type === "image" ? (
              <>
                <OverlayIsland style={styles.imageActionsRow}>
                  <SaveMediaButton item={focusedItem} />
                  <ShareMediaButton item={focusedItem} />
                </OverlayIsland>
                {albumSize > 1 ? (
                  <AlbumNavigation
                    albumIndex={albumIndex}
                    albumSize={albumSize}
                    onStep={onAlbumStep}
                  />
                ) : null}
              </>
            ) : null}
          </View>
        </OverlayInteractionContext.Provider>
      </Animated.View>
    );
  },
);

export default MediaOverlay;

const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    width: "100%",
    height: "100%",
    zIndex: 1,
  },
  // Ignores the safe area so the controls line up with the media
  middle: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  bottom: {
    marginTop: "auto",
    gap: 10,
  },
  controlsCard: {
    marginHorizontal: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: OVERLAY_BACKGROUND_COLOR,
  },
  videoActionsContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginHorizontal: 10,
  },
  videoActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  imageActionsRow: {
    flexDirection: "row",
    alignSelf: "flex-end",
    marginRight: 10,
    gap: 10,
  },
});
