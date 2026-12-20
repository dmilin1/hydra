import MaterialCommunityIcons from "@react-native-vector-icons/material-design-icons";
import React, { useContext, useEffect } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { Touchable } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LAST_SEEN_UPDATE_KEY, updateInfo } from "./UpdateInfo";
import Login from "../Login";
import { AccountContext } from "../../../contexts/AccountContext";
import { ModalContext } from "../../../contexts/ModalContext";
import { ThemeContext } from "../../../contexts/SettingsContexts/ThemeContext";
import KeyStore from "../../../utils/KeyStore";

const FEATURES = [
  {
    icon: "gesture-swipe-horizontal",
    title: "Built around gestures",
    description:
      "Vote, save, reply and more by swiping on posts and comments. Gestures can be changed in settings.",
  },
  {
    icon: "palette-outline",
    title: "Make it yours",
    description: "Themes, compact or card layouts, filters, and much more.",
  },
  {
    icon: "account-multiple-outline",
    title: "All your accounts",
    description: "Add as many Reddit accounts as you like and switch in a tap.",
  },
] as const;

export default function Welcome({ onExit }: { onExit: () => void }) {
  const { theme } = useContext(ThemeContext);
  const { currentUser } = useContext(AccountContext);
  const { setModal } = useContext(ModalContext);
  const insets = useSafeAreaInsets();

  const exit = () => {
    KeyStore.set(LAST_SEEN_UPDATE_KEY, updateInfo.updateKey);
    onExit();
  };

  useEffect(() => {
    if (currentUser) exit();
  }, [currentUser]);

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Image
          source={require("../../../assets/images/icon.png")}
          style={styles.appIcon}
        />
        <Text style={[styles.title, { color: theme.text }]}>
          Welcome to Hydra
        </Text>
        <View style={styles.features}>
          {FEATURES.map((feature) => (
            <View key={feature.title} style={styles.feature}>
              <MaterialCommunityIcons
                name={feature.icon}
                size={30}
                color={theme.iconPrimary}
              />
              <View style={styles.featureText}>
                <Text style={[styles.featureTitle, { color: theme.text }]}>
                  {feature.title}
                </Text>
                <Text
                  style={[
                    styles.featureDescription,
                    { color: theme.subtleText },
                  ]}
                >
                  {feature.description}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <Touchable
          activeOpacity={0.5}
          animationDuration={{ in: 0, out: 150 }}
          onPress={() => setModal(<Login />)}
          style={[styles.primaryButton, { backgroundColor: theme.buttonBg }]}
          accessibilityRole="button"
        >
          <Text style={[styles.primaryButtonText, { color: theme.buttonText }]}>
            Log in with Reddit
          </Text>
        </Touchable>
        <Touchable
          activeOpacity={0.2}
          animationDuration={{ in: 0, out: 150 }}
          onPress={exit}
          style={styles.secondaryButton}
          accessibilityRole="button"
        >
          <Text
            style={[
              styles.secondaryButtonText,
              { color: theme.iconOrTextButton },
            ]}
          >
            Just look around
          </Text>
        </Touchable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 32,
    paddingVertical: 24,
  },
  appIcon: {
    width: 88,
    height: 88,
    borderRadius: 20,
    alignSelf: "center",
  },
  title: {
    fontSize: 30,
    fontWeight: "bold",
    textAlign: "center",
    marginTop: 20,
    marginBottom: 36,
  },
  features: {
    gap: 26,
  },
  feature: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 17,
    fontWeight: "600",
    marginBottom: 3,
  },
  featureDescription: {
    fontSize: 15,
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  primaryButton: {
    alignItems: "center",
    paddingVertical: 14,
    borderRadius: 12,
  },
  primaryButtonText: {
    fontSize: 17,
    fontWeight: "600",
  },
  secondaryButton: {
    alignItems: "center",
    paddingVertical: 14,
  },
  secondaryButtonText: {
    fontSize: 17,
  },
});
