import React, { useContext, useEffect } from "react";
import { StyleSheet, Text, Image, View } from "react-native";
import { Touchable } from "react-native-gesture-handler";

import { ThemeContext } from "../../contexts/SettingsContexts/ThemeContext";
import { SubscriptionsContext } from "../../contexts/SubscriptionsContext";
import HydraProFeatureList from "../../components/UI/HydraProFeatureList";
import ProPlanPicker from "../../components/UI/ProPlanPicker";
import { useURLNavigation } from "../../utils/navigation";

export default function HydraPro() {
  const { theme } = useContext(ThemeContext);
  const { pushURL } = useURLNavigation();
  const { isPro, getCustomerInfo, restorePurchases } =
    useContext(SubscriptionsContext);

  useEffect(() => {
    getCustomerInfo(true);
  }, []);

  return (
    <>
      <View style={styles.headerContainer}>
        <Image
          source={require("../../assets/images/HydraPro.png")}
          style={styles.proIcon}
          resizeMode="contain"
        />
        <Text
          style={[
            styles.headerText,
            {
              color: theme.text,
            },
          ]}
        >
          Hydra Pro
        </Text>
        <Text
          style={[
            styles.subheaderText,
            {
              color: theme.text,
            },
          ]}
        >
          Unlock the full potential of Hydra
        </Text>
      </View>

      <View style={styles.featuresContainer}>
        <HydraProFeatureList />
      </View>

      <ProPlanPicker />

      <Touchable
        onPress={async () => {
          await restorePurchases();
        }}
        activeOpacity={0.5}
        animationDuration={{ in: 0, out: 150 }}
      >
        <Text
          style={[
            styles.restorePurchasesText,
            { color: theme.iconOrTextButton },
          ]}
        >
          Restore Purchases
        </Text>
      </Touchable>
      {!isPro ? (
        <Touchable
          onPress={() => pushURL("hydra://settings/tipJar")}
          activeOpacity={0.5}
          animationDuration={{ in: 0, out: 150 }}
          style={styles.tipJarContainer}
        >
          <Text style={[styles.tipJarLeadText, { color: theme.subtleText }]}>
            Not interested in these features?
          </Text>
          <Text
            style={[styles.tipJarLinkText, { color: theme.iconOrTextButton }]}
          >
            You can still support Hydra in the Tip Jar
          </Text>
        </Touchable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    alignItems: "center",
    paddingVertical: 30,
  },
  proIcon: {
    height: 100,
    marginBottom: 15,
  },
  headerText: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 5,
  },
  subheaderText: {
    fontSize: 16,
    opacity: 0.8,
    marginBottom: 8,
  },
  featuresContainer: {
    paddingHorizontal: 16,
  },
  restorePurchasesText: {
    fontSize: 14,
    marginTop: 4,
    marginHorizontal: 20,
    marginBottom: 20,
    textAlign: "center",
  },
  tipJarContainer: {
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  tipJarLeadText: {
    fontSize: 14,
    textAlign: "center",
  },
  tipJarLinkText: {
    fontSize: 14,
    marginTop: 4,
    textAlign: "center",
  },
});
