import FontAwesome from "@react-native-vector-icons/fontawesome";
import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import React, { useContext } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { useMMKVObject, useMMKVString } from "react-native-mmkv";

import {
  toggleUntranslated,
  TRANSLATION_LANGUAGE_KEY,
  TRANSLATION_LANGUAGES,
  UNTRANSLATED_SUBREDDITS_KEY,
} from "../../../api/gql/Translation";
import List from "../../../components/UI/List";
import SectionTitle from "../../../components/UI/SectionTitle";
import { ThemeContext } from "../../../contexts/SettingsContexts/ThemeContext";

export default function Translation() {
  const { theme } = useContext(ThemeContext);
  const [storedLanguage, setLanguage] = useMMKVString(TRANSLATION_LANGUAGE_KEY);
  const language = storedLanguage ?? "";
  const [untranslatedSubreddits = []] = useMMKVObject<string[]>(
    UNTRANSLATED_SUBREDDITS_KEY,
  );

  return (
    <>
      <List
        title="Translate Other Languages Into"
        items={TRANSLATION_LANGUAGES.map(({ label, value }) => ({
          key: value || "off",
          text: label,
          rightIcon:
            value === language ? (
              <MaterialCommunityIcons
                name="check"
                size={24}
                color={theme.text}
                // Like List's own icons: don't let it change the row height.
                style={styles.rowIcon}
              />
            ) : (
              <></>
            ),
          onPress: () => setLanguage(value),
        }))}
      />
      <Text style={[styles.textDescription, { color: theme.text }]}>
        Reddit translates titles, posts and comments written in other languages
        into the language you choose. For example, choose English to read German
        or Japanese posts and comments in English. Content that's already in
        your language is left as is.
        {"\n\n"}
        The first time anyone reads a thread in your language, Reddit needs a
        moment to translate its comments, usually less than 10 seconds. Until
        then, Hydra shows them in their original language so none are missing.
        Pull down to refresh the post after a few seconds to see them
        translated.
        {"\n\n"}
        Your own new replies and edits show in the language you wrote them in.
        {"\n\n"}
        Only the languages Reddit can translate into are listed.
      </Text>
      <View style={[styles.divider, { borderColor: theme.divider }]} />
      <SectionTitle text="Untranslated Subreddits" />
      <Text
        style={[styles.textDescription, styles.noTop, { color: theme.text }]}
      >
        If you also read another language, you can keep subreddits in their
        original language. With a translation language chosen, open a
        subreddit's three-dot menu and select Don't Translate, and it will
        appear here. Mixed feeds like Home and Popular still show its posts
        translated.
      </Text>
      {untranslatedSubreddits.length > 0 && (
        <List
          items={untranslatedSubreddits.map((subreddit) => ({
            key: subreddit,
            text: subreddit,
            icon: <FontAwesome name="reddit" size={24} color={theme.text} />,
            rightIcon: (
              <MaterialCommunityIcons
                name="trash-can-outline"
                size={24}
                color={theme.text}
                style={styles.rowIcon}
              />
            ),
            onPress: () =>
              Alert.alert(`Translate /r/${subreddit} again?`, "", [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Translate",
                  onPress: () => toggleUntranslated(subreddit),
                },
              ]),
          }))}
        />
      )}
      <View style={styles.bottomSpace} />
    </>
  );
}

const styles = StyleSheet.create({
  divider: {
    marginTop: 10,
    marginBottom: 10,
    marginHorizontal: 15,
    borderBottomWidth: 1,
  },
  noTop: {
    marginTop: 0,
  },
  bottomSpace: {
    marginBottom: 50,
  },
  rowIcon: {
    marginVertical: -100,
  },
  textDescription: {
    margin: 15,
    lineHeight: 20,
  },
});
