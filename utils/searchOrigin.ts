import {
  NavigationHelpers,
  StackActions,
  TabActions,
} from "@react-navigation/native";

import type { StackParamsList, URLRoutes } from "../app/stack";
import type { TabParamsList } from "../app/tabs";
import KeyStore from "./KeyStore";

export const OPEN_SEARCH_IN_PREVIOUS_TAB_KEY = "openSearchInPreviousTab";

type TabName = keyof TabParamsList;

// The last tab focused before Search
let searchOrigin: Exclude<TabName, "Search"> = "Posts";

// Until a stack first navigates, the tab state only holds a stale, keyless copy of it, so actions can't target it from there
const tabStacks: Partial<Record<TabName, NavigationHelpers<StackParamsList>>> =
  {};

export function setSearchOrigin(tab: TabName) {
  if (tab !== "Search") {
    searchOrigin = tab;
  }
}

export const getSearchOrigin = () => searchOrigin;

export function registerTabStack(
  tab: TabName,
  navigation: NavigationHelpers<StackParamsList>,
) {
  tabStacks[tab] = navigation;
}

export const getOriginStack = () => tabStacks[searchOrigin];

// Returns false if the setting is off or the origin tab's stack isn't mounted, so the caller can push on its own stack instead
export function pushOnOriginTab(screen: URLRoutes, url: string) {
  if (!KeyStore.getBoolean(OPEN_SEARCH_IN_PREVIOUS_TAB_KEY)) return false;
  const stack = tabStacks[searchOrigin];
  if (!stack) return false;
  stack.getParent()?.dispatch(TabActions.jumpTo(searchOrigin));
  stack.dispatch(StackActions.push(screen, { url }));
  return true;
}
