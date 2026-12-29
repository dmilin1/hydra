import AntDesign from "@react-native-vector-icons/ant-design";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import MaterialIcons from "@react-native-vector-icons/material-icons";
import SimpleLineIcons from "@react-native-vector-icons/simple-line-icons";
import Entypo from "@react-native-vector-icons/entypo";
import FontAwesome from "@react-native-vector-icons/fontawesome";
import Ionicons from "@react-native-vector-icons/ionicons";
import { RouteProp } from "@react-navigation/native";
import React, { useContext, useRef } from "react";
import {
  StyleSheet,
  View,
  Alert,
  findNodeHandle,
  ViewInstance,
} from "react-native";
import { Touchable } from "react-native-gesture-handler";

import { PostDetail } from "../../api/PostDetail";
import { deleteUserContent } from "../../api/gql/UserContent";
import { User } from "../../api/User";
import { toggleUntranslated } from "../../api/gql/Translation";
import { blockUser } from "../../api/gql/User";
import { StackParamsList, URLRoutes } from "../../app/stack";
import {
  makeCommentSubredditSortKey,
  makePostMultiredditSortKey,
  makePostMultiredditSortTopKey,
  makePostSubredditSortKey,
  makePostSubredditSortTopKey,
  REMEMBER_COMMENT_SUBREDDIT_SORT_KEY,
  REMEMBER_MULTIREDDIT_SORT_KEY,
  REMEMBER_POST_SUBREDDIT_SORT_KEY,
} from "../../constants/SettingsKeys";
import { ModalContext } from "../../contexts/ModalContext";
import { ThemeContext } from "../../contexts/SettingsContexts/ThemeContext";
import { SubredditContext } from "../../contexts/SubredditContext";
import KeyStore from "../../utils/KeyStore";
import RedditURL, { PageType } from "../../utils/RedditURL";
import { useURLNavigation } from "../../utils/navigation";
import { FlexibleNavigationProp } from "../../utils/navigationTypes";
import useContextMenu from "../../utils/useContextMenu";
import EditPost from "../Modals/EditPost";
import NewPost from "../Modals/NewPost";
import SelectText from "../Modals/SelectText";
import { FiltersContext } from "../../contexts/SettingsContexts/FiltersContext";
import { shareURL } from "../../utils/sharing";
import ShareAsImage from "../Modals/ShareAsImage/ShareAsImage";
import { ToastContext } from "../../contexts/ToastContext";
import useWriteWithToast from "../../utils/useWriteWithToast";

export type SortTypes =
  | "Best"
  | "Hot"
  | "New"
  | "Top"
  | "Rising"
  | "Controversial"
  | "Old"
  | "Q&A"
  | "Relevance"
  | "Comment Count";

export type ContextTypes =
  | "Share"
  | "Select Text"
  | "Subscribe"
  | "Unsubscribe"
  | "Follow"
  | "Unfollow"
  | "Favorite"
  | "Unfavorite"
  | "New Post"
  | "Add to Multireddit"
  | "Edit"
  | "Delete"
  | "Message"
  | "Block"
  | "Report"
  | "Show Seen Posts"
  | "Hide Seen Posts"
  | "Translate"
  | "Don't Translate"
  | "Sidebar"
  | "Wiki"
  | "Open in Gallery Mode"
  | "Share as Image";

type SortAndContextProps = {
  route: RouteProp<StackParamsList, URLRoutes> | string;
  navigation: FlexibleNavigationProp;
  sortOptions?: SortTypes[];
  contextOptions?: ContextTypes[];
  pageData?: PostDetail | User;
};

export default function SortAndContext({
  navigation,
  route,
  sortOptions,
  contextOptions,
  pageData,
}: SortAndContextProps) {
  const { theme } = useContext(ThemeContext);
  const runWrite = useWriteWithToast();
  const { setModal } = useContext(ModalContext);
  const {
    subscribe,
    unsubscribe,
    follow,
    unfollow,
    toggleFavorite,
    multis,
    addSubToMulti,
  } = useContext(SubredditContext);
  const { toggleHideSeenURL } = useContext(FiltersContext);
  const { showToast } = useContext(ToastContext);

  const { replaceURL, pushURL, setParams, openGallery } = useURLNavigation();

  const showContextMenu = useContextMenu();

  const sortButtonRef = useRef<ViewInstance>(null);
  const contextButtonRef = useRef<ViewInstance>(null);

  const currentPath = typeof route === "string" ? route : route.params.url;
  const pageType = new RedditURL(currentPath).getPageType();
  const [currentSort, _] = currentPath
    ? new RedditURL(currentPath).getSort()
    : ([null, null] as [string | null, string | null]);

  const changeSort = (sort: string, time?: string) => {
    const redditUrl = new RedditURL(currentPath).changeSort(sort, time);
    const pageType = redditUrl.getPageType();
    const subreddit = redditUrl.getSubreddit();
    setParams({
      url: redditUrl.toString(),
    });
    if (
      pageType === PageType.SUBREDDIT &&
      KeyStore.getBoolean(REMEMBER_POST_SUBREDDIT_SORT_KEY)
    ) {
      KeyStore.set(makePostSubredditSortKey(subreddit), sort.toLowerCase());
      if (sort === "top" && time) {
        KeyStore.set(
          makePostSubredditSortTopKey(subreddit),
          time.toLowerCase(),
        );
      }
    }
    if (
      pageType === PageType.MULTIREDDIT &&
      KeyStore.getBoolean(REMEMBER_MULTIREDDIT_SORT_KEY)
    ) {
      const multiPath = redditUrl.getMultiredditPath();
      KeyStore.set(makePostMultiredditSortKey(multiPath), sort.toLowerCase());
      if (sort === "top" && time) {
        KeyStore.set(
          makePostMultiredditSortTopKey(multiPath),
          time.toLowerCase(),
        );
      }
    }
    if (
      pageType === PageType.POST_DETAILS &&
      KeyStore.getBoolean(REMEMBER_COMMENT_SUBREDDIT_SORT_KEY)
    ) {
      KeyStore.set(makeCommentSubredditSortKey(subreddit), sort.toLowerCase());
    }
  };

  const handleTopSort = async () => {
    const topSort = await showContextMenu({
      options: ["Hour", "Day", "Week", "Month", "Year", "All"],
      anchor: findNodeHandle(sortButtonRef.current) ?? undefined,
    });
    if (topSort) {
      changeSort("top", topSort);
    }
  };

  return (
    <View style={styles.sectionContainer}>
      {sortOptions && (
        <Touchable
          ref={sortButtonRef}
          style={styles.sortButton}
          activeOpacity={0.5}
          animationDuration={{ in: 0, out: 150 }}
          accessibilityLabel="Sort options"
          accessibilityRole="button"
          accessibilityHint="Sort the posts by the selected option"
          accessibilityValue={{ text: currentSort ?? "Default" }}
          accessibilityActions={sortOptions.map((sort) => ({
            name: sort,
            label: `Sort the posts by ${sort}`,
          }))}
          onAccessibilityAction={(event) => {
            const sort = event.nativeEvent.actionName;
            if (sort === "Top") {
              handleTopSort();
            } else if (sort) {
              changeSort(sort);
            }
          }}
          onPress={async () => {
            const sort = await showContextMenu({
              anchor: findNodeHandle(sortButtonRef.current) ?? undefined,
              options: sortOptions,
            });
            if (
              sort === "Top" &&
              [
                PageType.HOME,
                PageType.SUBREDDIT,
                PageType.MULTIREDDIT,
                PageType.USER,
              ].includes(pageType)
            ) {
              handleTopSort();
            } else if (sort) {
              changeSort(sort);
            }
          }}
        >
          {(currentSort === "best" && (
            <Ionicons
              name="trophy-outline"
              size={24}
              color={theme.iconOrTextButton}
            />
          )) ||
            (currentSort === "hot" && (
              <SimpleLineIcons
                name="fire"
                size={24}
                color={theme.iconOrTextButton}
              />
            )) ||
            (currentSort === "new" && (
              <AntDesign
                name="clock-circle"
                size={24}
                color={theme.iconOrTextButton}
              />
            )) ||
            (currentSort === "top" && (
              <MaterialCommunityIcons
                name="podium-gold"
                size={24}
                color={theme.iconOrTextButton}
              />
            )) ||
            (currentSort === "rising" && (
              <MaterialIcons
                name="trending-up"
                size={24}
                color={theme.iconOrTextButton}
              />
            )) ||
            (currentSort === "controversial" && (
              <MaterialCommunityIcons
                name="sword-cross"
                size={24}
                color={theme.iconOrTextButton}
              />
            )) ||
            (currentSort === "old" && (
              <MaterialCommunityIcons
                name="timer-sand-complete"
                size={24}
                color={theme.iconOrTextButton}
              />
            )) ||
            (currentSort === "qa" && (
              <AntDesign
                name="message"
                size={24}
                color={theme.iconOrTextButton}
              />
            )) ||
            (currentSort === "relevance" && (
              <MaterialCommunityIcons
                name="archive-search-outline"
                size={24}
                color={theme.iconOrTextButton}
              />
            )) ||
            (currentSort === "comments" && (
              <FontAwesome
                name="comment-o"
                size={24}
                color={theme.iconOrTextButton}
              />
            )) || (
              <Ionicons
                name="trophy-outline"
                size={24}
                color={theme.iconOrTextButton}
              />
            )}
        </Touchable>
      )}
      {contextOptions && (
        <Touchable
          ref={contextButtonRef}
          style={styles.contextButton}
          activeOpacity={0.5}
          animationDuration={{ in: 0, out: 150 }}
          onPress={async () => {
            const result = await showContextMenu({
              options: contextOptions,
              anchor: findNodeHandle(contextButtonRef.current) ?? undefined,
            });
            if (result === "Share") {
              shareURL(new RedditURL(currentPath).toString());
            } else if (
              result === "Select Text" &&
              pageData?.type === "postDetail"
            ) {
              setModal(<SelectText text={pageData.text} />);
            } else if (result === "New Post") {
              setModal(
                <NewPost
                  subreddit={new RedditURL(currentPath).getSubreddit()}
                  contentSent={(newPostURL) => pushURL(newPostURL)}
                />,
              );
            } else if (result === "Subscribe") {
              subscribe(new RedditURL(currentPath).getSubreddit());
            } else if (result === "Unsubscribe") {
              unsubscribe(new RedditURL(currentPath).getSubreddit());
            } else if (result === "Follow" && pageData?.type === "user") {
              follow(pageData);
            } else if (result === "Unfollow" && pageData?.type === "user") {
              unfollow(pageData);
            } else if (result === "Favorite" || result === "Unfavorite") {
              toggleFavorite(new RedditURL(currentPath).getSubreddit());
            } else if (result === "Add to Multireddit") {
              if (multis.length === 0) {
                alert(
                  "You have no multireddits created yet. Please create one first.",
                );
              }
              const multi = await showContextMenu({
                options: multis.map((multi) => multi.name),
              });
              const selectedMulti = multis.find((m) => m.name === multi);
              if (selectedMulti) {
                const url = new RedditURL(currentPath);
                // Users go in as their profile subreddit, u_<name>.
                addSubToMulti(
                  selectedMulti,
                  url.getPageType() === PageType.USER
                    ? `u_${url.getPageName()}`
                    : url.getSubreddit(),
                );
              }
            } else if (result === "Edit" && pageData?.type === "postDetail") {
              setModal(
                <EditPost
                  edit={pageData}
                  contentSent={() => replaceURL(pageData.link)}
                />,
              );
            } else if (result === "Delete" && pageData?.type === "postDetail") {
              try {
                await deleteUserContent(pageData);
                showToast({
                  title: "Post deleted",
                  body: "The post has been deleted successfully",
                });
                navigation.goBack();
              } catch (e) {
                Alert.alert(
                  "Failed to delete post",
                  e instanceof Error ? e.message : undefined,
                );
              }
            } else if (result === "Message" && pageData?.type === "user") {
              pushURL(`https://www.reddit.com/chat/user/${pageData.id}`);
            } else if (result === "Block" && pageData?.type === "user") {
              Alert.alert(
                "Block User",
                "Are you sure you want to block this user?",
                [
                  {
                    text: "Cancel",
                    style: "cancel",
                  },
                  {
                    text: "Block",
                    onPress: async () => {
                      const blocked = await runWrite("block user", () =>
                        blockUser(pageData),
                      );
                      if (!blocked) return;
                      Alert.alert(
                        "User Blocked",
                        "Content from this user will be hidden",
                      );
                    },
                  },
                ],
              );
            } else if (result === "Report") {
              pushURL("hydra://webview/?url=https://www.reddit.com/report");
            } else if (
              result === "Show Seen Posts" ||
              result === "Hide Seen Posts"
            ) {
              toggleHideSeenURL(currentPath);
              replaceURL(currentPath);
            } else if (result === "Translate" || result === "Don't Translate") {
              // PostsPage watches the stored list and refreshes.
              toggleUntranslated(new RedditURL(currentPath).getSubreddit());
            } else if (result === "Sidebar") {
              const subreddit = new RedditURL(currentPath).getSubreddit();
              pushURL(`https://www.reddit.com/r/${subreddit}/about/`);
            } else if (result === "Wiki") {
              const subreddit = new RedditURL(currentPath).getSubreddit();
              pushURL(`https://www.reddit.com/r/${subreddit}/wiki/index`);
            } else if (result === "Open in Gallery Mode") {
              openGallery(currentPath);
            } else if (
              result === "Share as Image" &&
              pageData?.type === "postDetail"
            ) {
              setModal(<ShareAsImage postDetail={pageData} />);
            }
          }}
        >
          <Entypo
            name="dots-three-horizontal"
            size={24}
            color={theme.iconOrTextButton}
          />
        </Touchable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    justifyContent: "flex-end",
    alignItems: "center",
    flexDirection: "row",
    gap: 5,
  },
  centerText: {
    fontSize: 17,
    fontWeight: "600",
  },
  sortButton: {
    width: 35,
    height: 35,
    alignItems: "center",
    justifyContent: "center",
  },
  contextButton: {
    width: 35,
    height: 35,
    alignItems: "center",
    justifyContent: "center",
  },
});
