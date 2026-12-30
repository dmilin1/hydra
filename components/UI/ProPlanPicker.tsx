import FontAwesome6 from "@react-native-vector-icons/fontawesome6";
import React, { useContext, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import { Touchable } from "react-native-gesture-handler";

import { ThemeContext } from "../../contexts/SettingsContexts/ThemeContext";
import { SubscriptionsContext } from "../../contexts/SubscriptionsContext";
import {
  getYearlySavingsPercent,
  hasRenewingSubscription,
  hasUnknownPlan,
  ProPlan,
} from "../../utils/proPlans";

const PLANS: { id: ProPlan; name: string; period: string }[] = [
  { id: "monthly", name: "Monthly", period: "per month" },
  { id: "annual", name: "Yearly", period: "per year" },
  { id: "lifetime", name: "Lifetime", period: "one time" },
];

export default function ProPlanPicker() {
  const { theme } = useContext(ThemeContext);
  const {
    activePlan,
    buyPro,
    customerInfo,
    gracePeriodEndsAt,
    inGracePeriod,
    isLoadingProductsAndOfferings,
    manageSubscription,
    proPackages,
    purchasesInitialized,
  } = useContext(SubscriptionsContext);

  const [pickedPlan, setPickedPlan] = useState<ProPlan | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);

  const plans = PLANS.filter((plan) => proPackages[plan.id]);
  const selected =
    plans.find((plan) => plan.id === (pickedPlan ?? activePlan ?? "annual")) ??
    plans[0];

  const yearlySavings =
    proPackages.monthly && proPackages.annual
      ? getYearlySavingsPercent(
          proPackages.monthly.product.price,
          proPackages.annual.product.price,
        )
      : null;

  const isRenewing = hasRenewingSubscription(customerInfo);
  const isCurrentPlan = !!activePlan && selected?.id === activePlan;
  const isBusy = !purchasesInitialized || isPurchasing;

  const getButtonText = () => {
    const price = proPackages[selected.id]?.product.priceString;
    if (isCurrentPlan) {
      return inGracePeriod ? "Renew Subscription" : "Manage Subscription";
    } else if (selected.id === "lifetime") {
      return `Get Lifetime - ${price}`;
    }
    return `${activePlan ? "Switch to" : "Get"} ${selected.name} - ${price}`;
  };

  const purchase = async () => {
    setIsPurchasing(true);
    await buyPro(selected.id);
    setIsPurchasing(false);
  };

  const onButtonPress = () => {
    if (isCurrentPlan && !inGracePeriod) {
      manageSubscription();
    } else if (selected.id === "lifetime" && isRenewing) {
      Alert.alert(
        "You still have a subscription",
        "Buying lifetime won't cancel it. After you buy, cancel your subscription so you aren't charged again.",
        [
          { text: "Not Now", style: "cancel" },
          { text: "Continue", onPress: purchase },
        ],
      );
    } else {
      purchase();
    }
  };

  const manageLink = (
    <Touchable
      onPress={manageSubscription}
      activeOpacity={0.5}
      animationDuration={{ in: 0, out: 150 }}
    >
      <Text style={[styles.manageText, { color: theme.iconOrTextButton }]}>
        Manage Subscription
      </Text>
    </Touchable>
  );

  return (
    <View style={styles.container}>
      {activePlan === "lifetime" ? (
        <>
          <Text style={[styles.statusText, { color: theme.text }]}>
            You have Hydra Pro Lifetime. Thank you so much for your support!
          </Text>
          {isRenewing ? (
            <>
              <Text style={[styles.detailText, { color: theme.text }]}>
                Your old subscription is still active and will keep charging you
                until you cancel it.
              </Text>
              {manageLink}
            </>
          ) : null}
        </>
      ) : hasUnknownPlan(customerInfo) ? (
        <>
          <Text style={[styles.statusText, { color: theme.text }]}>
            You have Hydra Pro. Update Hydra to see the details of your plan.
          </Text>
          {manageLink}
        </>
      ) : isLoadingProductsAndOfferings ? (
        <ActivityIndicator size="small" color={theme.subtleText} />
      ) : selected ? (
        <>
          {plans.map((plan) => (
            <Touchable
              key={plan.id}
              onPress={() => setPickedPlan(plan.id)}
              disabled={isPurchasing}
              activeOpacity={0.5}
              animationDuration={{ in: 0, out: 150 }}
              accessibilityRole="radio"
              accessibilityState={{ checked: plan.id === selected.id }}
              style={[
                styles.plan,
                {
                  backgroundColor: theme.tint,
                  borderColor:
                    plan.id === selected.id ? theme.buttonBg : theme.tint,
                },
              ]}
            >
              <View style={styles.planContent}>
                <FontAwesome6
                  iconStyle={plan.id === selected.id ? "solid" : "regular"}
                  name={plan.id === selected.id ? "circle-check" : "circle"}
                  size={20}
                  color={
                    plan.id === selected.id ? theme.buttonBg : theme.subtleText
                  }
                />
                <View style={styles.planNameContainer}>
                  <Text style={[styles.planName, { color: theme.text }]}>
                    {plan.name}
                  </Text>
                  {plan.id === activePlan ? (
                    <Text
                      style={[styles.planNote, { color: theme.subtleText }]}
                    >
                      Current plan
                    </Text>
                  ) : plan.id === "annual" && yearlySavings ? (
                    <Text
                      style={[styles.planNote, { color: theme.subtleText }]}
                    >
                      Save {yearlySavings}%
                    </Text>
                  ) : null}
                </View>
                <View style={styles.priceContainer}>
                  <Text style={[styles.price, { color: theme.text }]}>
                    {proPackages[plan.id]?.product.priceString}
                  </Text>
                  <Text style={[styles.planNote, { color: theme.subtleText }]}>
                    {plan.period}
                  </Text>
                </View>
              </View>
            </Touchable>
          ))}

          {selected.id === "lifetime" ? (
            <Text style={[styles.detailText, { color: theme.text }]}>
              <Text style={styles.detailTitle}>What does lifetime mean? </Text>
              Pay once and keep Hydra Pro for as long as Hydra is around. Hydra
              depends on Reddit and on a server I maintain. If Reddit makes a
              change that permanently breaks Hydra, or I can&apos;t keep the
              server running, some or all features may stop working. I&apos;ll
              do my best to keep everything working for as long as I reasonably
              can.
            </Text>
          ) : null}

          <Touchable
            onPress={onButtonPress}
            disabled={isBusy}
            activeOpacity={0.5}
            animationDuration={{ in: 0, out: 150 }}
            style={[styles.button, { backgroundColor: theme.buttonBg }]}
          >
            {isBusy ? (
              <ActivityIndicator size="small" color={theme.buttonText} />
            ) : (
              <Text style={[styles.buttonText, { color: theme.buttonText }]}>
                {getButtonText()}
              </Text>
            )}
          </Touchable>

          {gracePeriodEndsAt ? (
            <Text style={[styles.detailText, { color: theme.text }]}>
              Your subscription will end on{" "}
              {new Date(gracePeriodEndsAt).toLocaleDateString(undefined, {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </Text>
          ) : null}
          {activePlan && (!isCurrentPlan || inGracePeriod) ? manageLink : null}
        </>
      ) : (
        <Text style={[styles.detailText, { color: theme.subtleText }]}>
          Plans couldn&apos;t be loaded. Please try again later.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    marginTop: 8,
    marginBottom: 12,
    gap: 12,
  },
  plan: {
    borderRadius: 12,
    borderWidth: 2,
    padding: 14,
  },
  planContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  planNameContainer: {
    flex: 1,
  },
  planName: {
    fontSize: 17,
    fontWeight: "600",
  },
  planNote: {
    fontSize: 14,
  },
  priceContainer: {
    alignItems: "flex-end",
  },
  price: {
    fontSize: 17,
    fontWeight: "600",
  },
  button: {
    height: 52,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontSize: 18,
    fontWeight: "bold",
  },
  statusText: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  detailText: {
    fontSize: 14,
    lineHeight: 20,
  },
  detailTitle: {
    fontWeight: "600",
  },
  manageText: {
    fontSize: 14,
    textAlign: "center",
  },
});
