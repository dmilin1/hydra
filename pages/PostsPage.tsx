import React, { useContext, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useMMKVObject, useMMKVString } from "react-native-mmkv";
import { Post } from "../api/Posts";

import { StackPageProps } from "../app/stack";
import PostComponent from "../components/RedditDataRepresentations/Post/PostComponent";
import RedditDataScroller from "../components/UI/RedditDataScroller";
import SearchBar from "../components/UI/SearchBar";
import SegmentedPicker from "../components/UI/SegmentedPicker";
import { FiltersContext } from "../contexts/SettingsContexts/FiltersContext";
import { ThemeContext } from "../contexts/SettingsContexts/ThemeContext";
import { markPostSeen } from "../db/functions/SeenPosts";
import { filterSeenItems } from "../utils/filters/filterSeenItems";
import useRedditDataState from "../utils/useRedditDataState";
import RedditURL, { PageType } from "../utils/RedditURL";
import { incrementSubredditVisitCount } from "../db/functions/Stats";
import { useURLNavigation } from "../utils/navigation";
import SortAndContext, {
  ContextTypes,
  SortTypes,
} from "../components/Navbar/SortAndContext";
import { SubredditContext } from "../contexts/SubredditContext";
import AccessFailureComponent from "../components/UI/AccessFailureComponent";
import useOfferGalleryMode from "../utils/useOfferGalleryMode";
import PostDetails from "./PostDetails";
import SplitViewOptions from "../components/UI/SplitViewOptions";
import { useSplitViewSupport } from "../utils/useSplitViewSupport";
import { getPosts } from "../api/gql/Posts";
import {
  isUntranslated,
  TRANSLATION_LANGUAGE_KEY,
  UNTRANSLATED_SUBREDDITS_KEY,
} from "../api/gql/Translation";
import KeyStore from "../utils/KeyStore";
import { LAST_HOME_FEED_KEY } from "../constants/SettingsKeys";

export default function PostsPage({
  route,
}: StackPageProps<"PostsPage" | "Home" | "MultiredditPage">) {
  const { url } = route.params;
  const navigation = useURLNavigation<
    "PostsPage" | "Home" | "MultiredditPage"
  >();

  const redditURL = new RedditURL(url);

  const subreddit = redditURL.getSubreddit();
  const [sort, sortTime] = redditURL.getSort();
  const searchText = redditURL.getQueryParam("q");
  const homeFeed = redditURL.getHomeFeed();

  const isCombinedSubredditFeed = redditURL.isCombinedSubredditFeed();

  const { theme } = useContext(ThemeContext);
  const { subreddits, isSubscribed, isFavorite } = useContext(SubredditContext);

  const {
    filterPostsByText,
    filterPostsByAI,
    filterPostsBySubreddit,
    autoMarkAsSeen,
    getHideSeenURLStatus,
  } = useContext(FiltersContext);

  const { splitViewEnabled, windowSupportsSplitView } = useSplitViewSupport();

  const showSplitView = splitViewEnabled && windowSupportsSplitView;

  const [rerenderCount, rerender] = useState(0);
  const [postDetailsURL, setPostDetailsURL] = useState<string | null>(null);

  const shouldFilterSeen = getHideSeenURLStatus(url);

  const [translationLanguage] = useMMKVString(TRANSLATION_LANGUAGE_KEY);
  const [untranslatedSubreddits = []] = useMMKVObject<string[]>(
    UNTRANSLATED_SUBREDDITS_KEY,
  );
  const untranslated = isUntranslated(subreddit, untranslatedSubreddits);

  const {
    data: posts,
    loadMoreData: loadMorePosts,
    refreshData: refreshPosts,
    modifyData: modifyPosts,
    deleteData: deletePosts,
    fullyLoaded,
    hitFilterLimit,
    accessFailure,
  } = useRedditDataState<Post>({
    loadData: async (after) => await getPosts(url, { after }),
    filterRules: [
      ...(shouldFilterSeen ? [filterSeenItems] : []),
      filterPostsByText,
      filterPostsByAI,
      ...(isCombinedSubredditFeed ? [filterPostsBySubreddit] : []),
    ],
    // Reddit's feed pages are small (6 posts, then 24), so filters that remove
    // whole pages need a few more tries to find something to show.
    filterRetries: 8,
    refreshDependencies: [searchText, sort, sortTime, homeFeed, untranslated],
  });

  useOfferGalleryMode({ url, posts });

  const handleScrolledPastPost = async (post: Post) => {
    if (autoMarkAsSeen) {
      await markPostSeen(post);
      rerender((prev) => prev + 1);
    }
  };

  useEffect(() => {
    if (subreddit && !isCombinedSubredditFeed) {
      incrementSubredditVisitCount(subreddit);
    }
  }, []);

  useEffect(() => {
    const pageType = new RedditURL(url).getPageType();
    let contextOptions: ContextTypes[];
    let sortOptions: SortTypes[];
    if (pageType === PageType.HOME) {
      contextOptions = [
        "Open in Gallery Mode",
        shouldFilterSeen ? "Show Seen Posts" : "Hide Seen Posts",
        "Share",
      ];
      sortOptions = ["Best", "Hot", "New", "Top", "Rising"];
    } else if (pageType === PageType.SUBREDDIT) {
      contextOptions = [
        "Open in Gallery Mode",
        "New Post",
        isSubscribed(subreddit) ? "Unsubscribe" : "Subscribe",
        isFavorite(subreddit) ? "Unfavorite" : "Favorite",
        "Add to Multireddit",
        shouldFilterSeen ? "Show Seen Posts" : "Hide Seen Posts",
        ...(translationLanguage && !isCombinedSubredditFeed
          ? [
              untranslated
                ? ("Translate" as const)
                : ("Don't Translate" as const),
            ]
          : []),
        "Sidebar",
        "Wiki",
        "Share",
      ];
      sortOptions = ["Best", "Hot", "New", "Top", "Rising"];
    } else if (pageType === PageType.MULTIREDDIT) {
      contextOptions = ["Open in Gallery Mode", "Share"];
      sortOptions = ["Hot", "New", "Top", "Rising", "Controversial"];
    }
    navigation.setOptions({
      headerRight: () => (
        <SortAndContext
          route={route}
          navigation={navigation}
          sortOptions={sortOptions}
          contextOptions={contextOptions}
        />
      ),
    });
  }, [
    subreddits,
    shouldFilterSeen,
    translationLanguage,
    untranslated,
    sort,
    sortTime,
  ]);

  return (
    <View style={styles.postsContainer}>
      <AccessFailureComponent
        accessFailure={accessFailure}
        contentName={subreddit}
      >
        <RedditDataScroller<Post>
          ListHeaderComponent={
            route.name === "PostsPage" ? (
              <SearchBar
                clearOnSearch={true}
                searchOnBlur={false}
                onSearch={(text) => {
                  if (!text) return;
                  const newURL = new RedditURL(
                    `https://www.reddit.com/r/${subreddit}/search/`,
                  );
                  newURL.changeQueryParam("q", text);
                  newURL.changeQueryParam("restrict_sr", "true");
                  navigation.pushURL(newURL.toString());
                }}
              />
            ) : route.name === "Home" ? (
              <SegmentedPicker
                options={[
                  { value: "FOLLOWING", label: "Following" },
                  { value: "FOR_YOU", label: "For You" },
                  { value: "CLASSIC", label: "Classic" },
                ]}
                value={homeFeed}
                onChange={(feed) => {
                  KeyStore.set(LAST_HOME_FEED_KEY, feed);
                  navigation.setParams({
                    url: redditURL.changeQueryParam("feed", feed).toString(),
                  });
                }}
              />
            ) : null
          }
          loadMore={loadMorePosts}
          refresh={refreshPosts}
          fullyLoaded={fullyLoaded}
          hitFilterLimit={hitFilterLimit}
          data={posts}
          extraData={rerenderCount} // This triggers a rerender of the visible list items
          renderItem={({ item }) => (
            <PostComponent
              post={item}
              setPost={(newPost) => {
                modifyPosts([newPost]);
              }}
              deletePost={() => {
                deletePosts([item]);
              }}
              onPostOpen={
                showSplitView
                  ? (url) => {
                      setPostDetailsURL(url);
                    }
                  : undefined
              }
            />
          )}
          onViewableItemsChanged={(data) => {
            const maxVisibleItem =
              data.viewableItems[data.viewableItems.length - 1]?.index ?? -1;
            const changedItems = data.changed;
            changedItems
              .filter(
                (item) =>
                  !item.isViewable && (item?.index ?? 0) < maxVisibleItem,
              )
              .forEach((viewToken) => {
                const post = viewToken.item as Post;
                handleScrolledPastPost(post);
              });
          }}
        />
        {postDetailsURL && showSplitView && (
          <>
            <View
              style={{
                marginLeft: 5,
                backgroundColor: theme.divider,
                width: 1,
              }}
            />
            <View
              style={{
                flex: 1.5,
                position: "relative",
              }}
            >
              <PostDetails
                splitViewURL={postDetailsURL}
                setSplitViewURL={setPostDetailsURL}
              />
              <SplitViewOptions
                splitViewURL={postDetailsURL}
                setSplitViewURL={setPostDetailsURL}
              />
            </View>
          </>
        )}
      </AccessFailureComponent>
    </View>
  );
}

const styles = StyleSheet.create({
  postsContainer: {
    flex: 1,
    justifyContent: "center",
    flexDirection: "row",
  },
});
