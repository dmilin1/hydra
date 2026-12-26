import FontAwesome5 from "@react-native-vector-icons/fontawesome5";
import Feather from "@react-native-vector-icons/feather";
import React, { useContext, useRef, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  LayoutChangeEvent,
  GestureResponderEvent,
} from "react-native";
import { Touchable } from "react-native-gesture-handler";
import { useMMKVBoolean } from "react-native-mmkv";

import MultiredditLink from "../components/RedditDataRepresentations/Multireddit/MultiredditLink";
import SubredditCompactLink from "../components/RedditDataRepresentations/Subreddit/SubredditCompactLink";
import { ThemeContext } from "../contexts/SettingsContexts/ThemeContext";
import { StackFutureContext } from "../contexts/StackFutureContext";
import { SubredditContext } from "../contexts/SubredditContext";
import { useURLNavigation } from "../utils/navigation";
import { FlashList, FlashListRef } from "@shopify/flash-list";
import {
  TabBarScrollView,
  useTabBarInsets,
} from "../contexts/TabBarInsetsContext";
import { IS_LIQUID_GLASS, useGlassHeaderInset } from "../utils/liquidGlass";
import { usePageTabPress } from "../utils/tabPress";
import { SubredditListItem } from "../api/Subreddits";
import { Multi } from "../api/Multireddit";

export const SHOW_POPULAR_BUTTON_STORAGE_KEY = "showSubredditsPopularButton";
export const SHOW_ALL_BUTTON_STORAGE_KEY = "showSubredditsAllButton";

type TopButtonItem = {
  type: "topButton";
  title: string;
  path: string;
  description: string;
  icon: React.ReactNode;
  color: string;
};

type SectionDividerItem = {
  type: "sectionDivider";
  title: string;
};

type SubredditItem = {
  type: "subreddit";
  subreddit: SubredditListItem;
  category: string;
};

type MultiItem = {
  type: "multireddit";
  multi: Multi;
};

type ScrollItem =
  | TopButtonItem
  | SectionDividerItem
  | SubredditItem
  | MultiItem;

function SectionHeading({ title }: { title: string }) {
  const { theme } = useContext(ThemeContext);

  return (
    <View
      style={[
        styles.categoryTitleContainer,
        {
          backgroundColor: theme.tint,
        },
      ]}
    >
      <Text
        style={[
          styles.categoryTitle,
          {
            color: theme.subtleText,
          },
        ]}
      >
        {title.toUpperCase()}
      </Text>
    </View>
  );
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

function AlphabetScroller({
  onLetterPress,
}: {
  onLetterPress: (letter: string) => void;
}) {
  const { theme } = useContext(ThemeContext);

  const [hoveredLetter, setHoveredLetter] = useState<string | null>(null);

  const containerHeight = useRef(0);

  const handleTouch = (event: GestureResponderEvent) => {
    if (containerHeight.current === 0) return;

    const { locationY } = event.nativeEvent;
    const letterHeight = containerHeight.current / ALPHABET.length;
    const letterIndex = Math.floor(locationY / letterHeight);
    const letter = ALPHABET[letterIndex];

    if (
      letterIndex >= 0 &&
      letterIndex < ALPHABET.length &&
      letter !== hoveredLetter
    ) {
      onLetterPress(letter);
      setHoveredLetter(letter);
    }
  };

  const handleLayout = (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    containerHeight.current = height;
  };

  return (
    <>
      <View
        style={[
          styles.alphabetScrollerContainer,
          {
            backgroundColor: theme.tint,
          },
        ]}
        onLayout={handleLayout}
        onTouchStart={handleTouch}
        onTouchMove={handleTouch}
        onTouchEnd={() => {
          setHoveredLetter(null);
        }}
      >
        {ALPHABET.map((letter) => (
          <View
            key={letter}
            style={[styles.alphabetItem]}
            pointerEvents="none" // Ensures the parent is used for locationY calculations
          >
            <Text
              style={[styles.alphabetText, { color: theme.iconOrTextButton }]}
            >
              {letter}
            </Text>
          </View>
        ))}
      </View>
      {!!hoveredLetter && (
        <View
          style={[
            styles.letterPreview,
            {
              backgroundColor: theme.tint,
            },
          ]}
        >
          <Text
            style={[
              styles.letterPreviewText,
              { color: theme.iconOrTextButton },
            ]}
          >
            {hoveredLetter}
          </Text>
        </View>
      )}
    </>
  );
}

function TopButton({ item }: { item: TopButtonItem }) {
  const { theme } = useContext(ThemeContext);
  const { pushURL } = useURLNavigation();
  return (
    <Touchable
      onPress={() => pushURL(item.path)}
      activeOpacity={0.5}
      animationDuration={{ in: 0, out: 150 }}
      style={[
        styles.bigButtonContainer,
        {
          borderBottomColor: theme.tint,
        },
      ]}
    >
      <View
        key={item.path}
        style={[
          styles.bigButtonSubContainer,
          {
            borderBottomColor: theme.tint,
          },
        ]}
      >
        <View
          style={[
            styles.bigButtonIconContainer,
            {
              backgroundColor: item.color,
            },
          ]}
        >
          {item.icon}
        </View>
        <View>
          <Text
            style={[
              styles.subredditText,
              {
                color: theme.text,
              },
            ]}
          >
            {item.title}
          </Text>
          <Text
            style={[
              styles.subredditDescription,
              {
                color: theme.subtleText,
              },
            ]}
          >
            {item.description}
          </Text>
        </View>
      </View>
    </Touchable>
  );
}

export default function Subreddits() {
  const { theme } = useContext(ThemeContext);
  const { subreddits, multis } = useContext(SubredditContext);
  const { goForward } = useContext(StackFutureContext);
  usePageTabPress(goForward);
  const flashListRef = useRef<FlashListRef<ScrollItem>>(null);
  const headerInset = useGlassHeaderInset();
  const tabBarInsets = useTabBarInsets();
  const [showPopular] = useMMKVBoolean(SHOW_POPULAR_BUTTON_STORAGE_KEY);
  const [showAll] = useMMKVBoolean(SHOW_ALL_BUTTON_STORAGE_KEY);

  const topButtons: (TopButtonItem | false)[] = [
    {
      type: "topButton",
      title: "Home",
      path: "https://www.reddit.com/",
      description: "Posts from subscriptions",
      icon: (
        <FontAwesome5
          iconStyle="solid"
          name="home"
          size={24}
          color={theme.text}
        />
      ),
      color: "#fa045e",
    },
    showPopular !== false && {
      type: "topButton",
      title: "Popular",
      path: "https://www.reddit.com/r/popular",
      description: "Most popular posts across Reddit",
      icon: <Feather name="trending-up" size={24} color={theme.text} />,
      color: "#008ffe",
    },
    showAll !== false && {
      type: "topButton",
      title: "All",
      path: "https://www.reddit.com/r/all",
      description: "Posts across all subreddits",
      icon: (
        <FontAwesome5
          iconStyle="solid"
          name="sort-amount-up-alt"
          size={24}
          color={theme.text}
        />
      ),
      color: "#02d82b",
    },
  ];
  const scrollItems: ScrollItem[] = topButtons.filter((item) => !!item);

  if (subreddits["favorites"].length > 0) {
    scrollItems.push({
      type: "sectionDivider",
      title: "favorites",
    });
    scrollItems.push(
      ...subreddits["favorites"].map((sub) => ({
        type: "subreddit" as const,
        subreddit: sub,
        category: "favorites",
      })),
    );
  }

  if (multis.length > 0) {
    scrollItems.push({
      type: "sectionDivider",
      title: "multireddits",
    });
    scrollItems.push(
      ...multis.map((multi) => ({
        type: "multireddit" as const,
        multi: multi,
      })),
    );
  }

  if (subreddits["moderator"].length > 0) {
    scrollItems.push({
      type: "sectionDivider",
      title: "moderator",
    });
    scrollItems.push(
      ...subreddits["moderator"].map((sub) => ({
        type: "subreddit" as const,
        subreddit: sub,
        category: "moderator",
      })),
    );
  }

  if (subreddits["subscriber"].length > 0) {
    scrollItems.push({
      type: "sectionDivider",
      title: "subscriber",
    });
    scrollItems.push(
      ...subreddits["subscriber"].map((sub) => ({
        type: "subreddit" as const,
        subreddit: sub,
        category: "subscriber",
      })),
    );
  }

  const letterMap = "abcdefghijklmnopqrstuvwxyz".split("").reduce(
    (acc, letter) => {
      acc[letter] = scrollItems.findIndex(
        (item) =>
          item.type === "subreddit" &&
          item.category === "subscriber" &&
          item.subreddit.name.charAt(0).toLowerCase() === letter,
      );
      return acc;
    },
    {} as { [key: string]: number },
  );

  const scrollToLetter = (letter: string) => {
    const targetItem = letterMap[letter.toLowerCase()];
    if (targetItem) {
      flashListRef.current?.scrollToIndex({
        index: targetItem,
        animated: false,
        viewOffset: -headerInset,
      });
    }
  };

  return (
    <View style={styles.subredditsContainer}>
      <FlashList
        ref={flashListRef}
        renderScrollComponent={TabBarScrollView}
        data={scrollItems}
        renderItem={({ item }) =>
          item.type === "topButton" ? (
            <TopButton item={item} />
          ) : item.type === "sectionDivider" ? (
            <SectionHeading title={item.title} />
          ) : item.type === "subreddit" ? (
            <SubredditCompactLink subreddit={item.subreddit} />
          ) : item.type === "multireddit" ? (
            <MultiredditLink multi={item.multi} />
          ) : null
        }
        getItemType={(item) => item.type}
        keyExtractor={(item) => {
          if (item.type === "topButton") {
            return `${item.type}-${item.title}`;
          } else if (item.type === "sectionDivider") {
            return `${item.type}-${item.title}`;
          } else if (item.type === "subreddit") {
            return `${item.type}-${item.category}-${item.subreddit.name}`;
          } else if (item.type === "multireddit") {
            return `${item.type}-${item.multi.name}`;
          }
          return "";
        }}
      />
      {/* Keeps the scroller's percentage layout within the area between the glass bars */}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            top: headerInset,
            bottom: IS_LIQUID_GLASS ? tabBarInsets.bottom : 0,
          },
        ]}
        pointerEvents="box-none"
      >
        <AlphabetScroller onLetterPress={scrollToLetter} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bigButtonContainer: {
    flex: 1,
    flexDirection: "row",
    padding: 10,
    borderBottomWidth: 1,
  },
  bigButtonSubContainer: {
    flex: 1,
    flexDirection: "row",
  },
  bigButtonIconContainer: {
    width: 40,
    height: 40,
    marginRight: 10,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 100,
  },
  subredditsContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  categoryContainer: {},
  categoryTitleContainer: {
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  categoryTitle: {
    marginVertical: 2,
    fontWeight: "500",
  },
  subredditDescription: {
    fontSize: 12,
    marginTop: 5,
  },
  subredditText: {
    fontSize: 16,
  },
  // A-Z scroller styles
  alphabetScrollerContainer: {
    position: "absolute",
    right: 0,
    height: "80%",
    top: "10%",
    justifyContent: "space-between",
    alignItems: "center",
    borderRadius: 10,
    paddingVertical: 5,
    paddingHorizontal: 2,
  },
  alphabetItem: {
    width: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginVertical: 1,
  },
  alphabetText: {
    fontSize: 12,
    fontWeight: "bold",
  },
  letterPreview: {
    position: "absolute",
    left: "50%",
    top: "50%",
    transform: [{ translateX: "-50%" }, { translateY: "-50%" }],
    width: 60,
    height: 60,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    opacity: 0.9,
  },
  letterPreviewText: {
    fontSize: 40,
    fontWeight: "bold",
  },
});
