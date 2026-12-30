import { createContext, useEffect, useRef, useState } from "react";
import { Alert, Linking, Platform } from "react-native";
import Purchases, {
  CustomerInfo,
  CustomerInfoUpdateListener,
  PRODUCT_CATEGORY,
  PurchasesStoreProduct,
} from "react-native-purchases";

import { registerCustomer } from "../api/Customer";
import { USING_CUSTOM_HYDRA_SERVER } from "../constants/HydraServer";
import {
  findProPackages,
  getActivePlan,
  getProEntitlement,
  hasRenewingSubscription,
  ProPackages,
  ProPlan,
} from "../utils/proPlans";

Purchases.setLogLevel(Purchases.LOG_LEVEL.ERROR);
Purchases.configure({
  apiKey:
    Platform.OS === "android"
      ? "goog_owTGUhWdmCepBrlSXGNXwHJfyPC"
      : "appl_okkBpjboHClPttmFHfsSWRaGSFd",
});

export const TIP_PRODUCT_IDS_IOS = [
  "com.dmilin.hydra.tip.small",
  "com.dmilin.hydra.tip.medium",
  "com.dmilin.hydra.tip.large",
  "com.dmilin.hydra.tip.huge",
] as const;

export type TipProductId = (typeof TIP_PRODUCT_IDS_IOS)[number];

interface SubscriptionContextType {
  purchasesInitialized: boolean;
  customerInfo: CustomerInfo | null;
  customerId: string | null;
  isPro: boolean;
  activePlan: ProPlan | null;
  buyPro: (plan: ProPlan) => Promise<void>;
  manageSubscription: () => Promise<void>;
  buyTip: (product: PurchasesStoreProduct) => Promise<boolean>;
  getCustomerInfo: (refresh?: boolean) => Promise<void>;
  restorePurchases: () => Promise<void>;
  proPackages: ProPackages;
  tipProducts: PurchasesStoreProduct[] | null;
  isLoadingProductsAndOfferings: boolean;
  inGracePeriod: boolean;
  gracePeriodEndsAt: number | null;
}

const initialSubscriptionContext: SubscriptionContextType = {
  purchasesInitialized: false,
  customerInfo: null,
  customerId: null,
  isPro: false,
  activePlan: null,
  buyPro: async () => {},
  manageSubscription: async () => {},
  buyTip: async () => false,
  getCustomerInfo: async () => {},
  restorePurchases: async () => {},
  proPackages: { annual: null, monthly: null, lifetime: null },
  tipProducts: null,
  isLoadingProductsAndOfferings: true,
  inGracePeriod: false,
  gracePeriodEndsAt: null,
};

export const SubscriptionsContext = createContext(initialSubscriptionContext);

export function SubscriptionsProvider({ children }: React.PropsWithChildren) {
  const [purchasesInitialized, setPurchasesInitialized] = useState(
    initialSubscriptionContext.purchasesInitialized,
  );
  const [customerInfo, setCustomerInfo] = useState(
    initialSubscriptionContext.customerInfo,
  );
  const [proPackages, setProPackages] = useState(
    initialSubscriptionContext.proPackages,
  );
  const [tipProducts, setTipProducts] = useState<
    PurchasesStoreProduct[] | null
  >(null);
  const [isLoadingProductsAndOfferings, setIsLoadingProductsAndOfferings] =
    useState(true);

  const manageCheckInterval = useRef<ReturnType<typeof setInterval>>(undefined);

  const customerId = customerInfo?.originalAppUserId ?? null;

  const proEntitlement = getProEntitlement(customerInfo);

  const isPro = USING_CUSTOM_HYDRA_SERVER || !!proEntitlement;

  const activePlan = getActivePlan(customerInfo);

  const inGracePeriod =
    !!proEntitlement && activePlan !== "lifetime" && !proEntitlement.willRenew;

  const gracePeriodEndsAt = inGracePeriod
    ? proEntitlement.expirationDateMillis
    : null;

  const loadTipProducts = async () => {
    const products = await Purchases.getProducts(
      TIP_PRODUCT_IDS_IOS as unknown as string[],
      PRODUCT_CATEGORY.NON_SUBSCRIPTION,
    );
    const productsInOrder = TIP_PRODUCT_IDS_IOS.map((id) => {
      const item = products.find((p) => p.identifier === id);
      if (!item) {
        throw new Error(`Product ${id} not found`);
      }
      return item;
    });
    return productsInOrder;
  };

  const loadProductsAndOfferings = async () => {
    await Promise.all([
      Purchases.getOfferings()
        .then((offerings) => setProPackages(findProPackages(offerings)))
        .catch((error) => console.error("Error loading Pro plans:", error)),
      loadTipProducts()
        .then(setTipProducts)
        .catch((error) => console.error("Error loading tips:", error)),
    ]);
    setIsLoadingProductsAndOfferings(false);
  };

  /**
   * The stores don't say when someone cancels or closes the manage page, so
   * this checks every 5 seconds for 2 minutes. Android pauses it while the
   * Play Store is open and it continues once they're back.
   */
  const watchForCancellation = () => {
    clearInterval(manageCheckInterval.current);
    const wasRenewing = hasRenewingSubscription(customerInfo);
    let checksLeft = 24;
    manageCheckInterval.current = setInterval(async () => {
      checksLeft -= 1;
      if (checksLeft <= 0) clearInterval(manageCheckInterval.current);
      try {
        await Purchases.invalidateCustomerInfoCache();
        const newInfo = await Purchases.getCustomerInfo();
        if (hasRenewingSubscription(newInfo) !== wasRenewing) {
          clearInterval(manageCheckInterval.current);
          setCustomerInfo(newInfo);
        }
      } catch (_e) {
        // Most likely offline, so leave it to the next check
      }
    }, 5000);
  };

  const manageSubscription = async () => {
    try {
      if (Platform.OS === "ios") {
        await Purchases.showManageSubscriptions();
      } else {
        await Linking.openURL(
          customerInfo?.managementURL ??
            "https://play.google.com/store/account/subscriptions",
        );
      }
      watchForCancellation();
    } catch (_e) {
      Alert.alert(
        "Couldn't open your subscriptions",
        `You can manage them from the ${Platform.OS === "ios" ? "App Store" : "Play Store"}.`,
      );
    }
  };

  const alertAfterPurchase = (plan: ProPlan, newInfo: CustomerInfo) => {
    if (plan === "lifetime") {
      if (hasRenewingSubscription(newInfo)) {
        Alert.alert(
          "Cancel your subscription",
          "You now have Hydra Pro Lifetime, but your old subscription will keep charging you until you cancel it.",
          [
            { text: "Later", style: "cancel" },
            { text: "Manage Subscription", onPress: manageSubscription },
          ],
        );
      }
    } else if (proEntitlement && getActivePlan(newInfo) !== plan) {
      // The App Store waits for the next renewal when switching between plans
      Alert.alert(
        "Plan change scheduled",
        `Your ${plan === "annual" ? "yearly" : "monthly"} plan will start when your current billing period ends.`,
      );
    }
  };

  const buyPro = async (plan: ProPlan) => {
    try {
      const proPackage = proPackages[plan];
      if (!proPackage) {
        throw new Error("Hydra Pro plan not found");
      }
      const isSwitchingPlans =
        plan !== "lifetime" && !!activePlan && activePlan !== plan;
      const result = await Purchases.purchasePackage(
        proPackage,
        null,
        // Without this, Google Play starts a second subscription. It must be
        // the id without the base plan, and lifetime purchases reject it.
        Platform.OS === "android" && isSwitchingPlans && proEntitlement
          ? { oldProductIdentifier: proEntitlement.productIdentifier }
          : null,
      );
      setCustomerInfo(result.customerInfo);
      alertAfterPurchase(plan, result.customerInfo);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        "message" in error
      ) {
        if (
          error.code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR
        ) {
          return;
        }
        Alert.alert(error.message as string);
      } else {
        Alert.alert("Something went wrong");
      }
      await getCustomerInfo(true);
    }
  };

  const buyTip = async (product: PurchasesStoreProduct) => {
    try {
      await Purchases.purchaseStoreProduct(product);
      return true;
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        "message" in error
      ) {
        if (
          error.code !== Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR
        ) {
          Alert.alert(error.message as string);
        }
      } else {
        Alert.alert("Something went wrong");
      }
      return false;
    }
  };

  const restorePurchases = async () => {
    setPurchasesInitialized(false);
    try {
      const newInfo = await Purchases.restorePurchases();
      setCustomerInfo(newInfo);
      setPurchasesInitialized(true);
      if (getProEntitlement(newInfo)) {
        Alert.alert("Purchases restored", "You have Hydra Pro.");
      } else {
        Alert.alert(
          "Nothing to restore",
          "No active Hydra Pro purchase was found for your account.",
        );
      }
    } catch (error) {
      setPurchasesInitialized(!!customerInfo);
      if (
        (error as { code?: string }).code !==
        Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR
      ) {
        Alert.alert(
          "Couldn't restore purchases",
          "Check your internet connection and try again.",
        );
      }
    }
  };

  const getCustomerInfo = async (refresh = false) => {
    setPurchasesInitialized(false);
    try {
      if (refresh) {
        await Purchases.invalidateCustomerInfoCache();
      }
      setCustomerInfo(await Purchases.getCustomerInfo());
      setPurchasesInitialized(true);
    } catch (error) {
      console.error("Error loading customer info:", error);
      // Stays false if nothing has ever loaded, since Pro users who start the
      // app offline would otherwise lose their theme
      setPurchasesInitialized(!!customerInfo);
    }
  };

  useEffect(() => {
    getCustomerInfo();
    loadProductsAndOfferings();
    const handleCustomerInfoUpdate: CustomerInfoUpdateListener = async (
      customerInfo,
    ) => {
      setCustomerInfo(customerInfo);
    };
    Purchases.addCustomerInfoUpdateListener(handleCustomerInfoUpdate);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(handleCustomerInfoUpdate);
      clearInterval(manageCheckInterval.current);
    };
  }, []);

  useEffect(() => {
    if (isPro && customerInfo) {
      registerCustomer({
        customerId: customerInfo.originalAppUserId,
      });
    }
  }, [isPro]);

  return (
    <SubscriptionsContext.Provider
      value={{
        purchasesInitialized,
        customerInfo,
        customerId,
        isPro,
        activePlan,
        buyPro,
        manageSubscription,
        buyTip,
        proPackages,
        tipProducts,
        getCustomerInfo,
        isLoadingProductsAndOfferings,
        inGracePeriod,
        gracePeriodEndsAt,
        restorePurchases,
      }}
    >
      {children}
    </SubscriptionsContext.Provider>
  );
}
