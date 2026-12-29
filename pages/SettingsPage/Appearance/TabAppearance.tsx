import Feather from "@react-native-vector-icons/feather";
import FontAwesome from "@react-native-vector-icons/fontawesome";
import MaterialIcons from "@react-native-vector-icons/material-icons";
import React, { useContext } from "react";
import { Switch } from "react-native";
import { useMMKVBoolean } from "react-native-mmkv";

import List from "../../../components/UI/List";
import { TabSettingsContext } from "../../../contexts/SettingsContexts/TabSettingsContext";
import { ThemeContext } from "../../../contexts/SettingsContexts/ThemeContext";
import { USES_NATIVE_TAB_BAR_MINIMIZE } from "../../../contexts/TabScrollContext";
import { OPEN_SEARCH_IN_PREVIOUS_TAB_KEY } from "../../../utils/searchOrigin";

export default function TabAppearance() {
  const { theme } = useContext(ThemeContext);

  const {
    showUsername,
    toggleShowUsername,
    hideTabsOnScroll,
    toggleHideTabsOnScroll,
  } = useContext(TabSettingsContext);

  const [openSearchInPreviousTab = false, setOpenSearchInPreviousTab] =
    useMMKVBoolean(OPEN_SEARCH_IN_PREVIOUS_TAB_KEY);

  return (
    <List
      title="Tab Settings"
      items={[
        {
          key: "showUsername",
          icon: <MaterialIcons name="person" size={24} color={theme.text} />,
          rightIcon: (
            <Switch
              trackColor={{
                false: theme.iconSecondary,
                true: theme.iconPrimary,
              }}
              value={showUsername}
              onValueChange={() => toggleShowUsername()}
            />
          ),
          text: "Show username",
          onPress: () => toggleShowUsername(),
        },
        {
          key: "hideTabsOnScroll",
          icon: <FontAwesome name="arrows-v" size={24} color={theme.text} />,
          rightIcon: (
            <Switch
              trackColor={{
                false: theme.iconSecondary,
                true: theme.iconPrimary,
              }}
              value={hideTabsOnScroll}
              onValueChange={() => toggleHideTabsOnScroll()}
            />
          ),
          text: USES_NATIVE_TAB_BAR_MINIMIZE
            ? "Minimize on scroll"
            : "Hide on infinite scroll",
          onPress: () => toggleHideTabsOnScroll(),
        },
        {
          key: "openSearchInPreviousTab",
          icon: <Feather name="search" size={24} color={theme.text} />,
          rightIcon: (
            <Switch
              trackColor={{
                false: theme.iconSecondary,
                true: theme.iconPrimary,
              }}
              value={openSearchInPreviousTab}
              onValueChange={() =>
                setOpenSearchInPreviousTab(!openSearchInPreviousTab)
              }
            />
          ),
          text: "Open search results in previous tab",
          onPress: () => setOpenSearchInPreviousTab(!openSearchInPreviousTab),
        },
      ]}
    />
  );
}
