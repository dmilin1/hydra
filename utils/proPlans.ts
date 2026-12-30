import type {
  CustomerInfo,
  PurchasesEntitlementInfo,
  PurchasesOfferings,
  PurchasesPackage,
} from "react-native-purchases";

export type ProPlan = "annual" | "monthly" | "lifetime";

export type ProPackages = Record<ProPlan, PurchasesPackage | null>;

/**
 * The iOS and Android ids for what this version sells. They're hardcoded so
 * RevenueCat changes can be tested without affecting released versions.
 */
const PRODUCT_IDS_FOR_SALE: Record<ProPlan, string[]> = {
  annual: ["hydra_pro_yearly", "hydra_pro:yearly"],
  monthly: ["hydra_299_1m", "hydra_pro:hydra-299-1m"],
  lifetime: ["hydra_pro_lifetime"],
};

/**
 * When replacing an id above, move the old one here. People who bought it
 * still have it, and this is how the app knows which plan they're on.
 */
const RETIRED_PRODUCT_IDS: Record<ProPlan, string[]> = {
  annual: [],
  monthly: [],
  lifetime: [],
};

const HYDRA_PRO_ENTITLEMENT = "Hydra Pro";

export function getProEntitlement(
  customerInfo: CustomerInfo | null,
): PurchasesEntitlementInfo | null {
  return customerInfo?.entitlements.active[HYDRA_PRO_ENTITLEMENT] ?? null;
}

function isPlanProduct(plan: ProPlan, productId: string) {
  return (
    PRODUCT_IDS_FOR_SALE[plan].includes(productId) ||
    RETIRED_PRODUCT_IDS[plan].includes(productId)
  );
}

/** Checks every offering so that changing the current one has no effect */
export function findProPackages(offerings: PurchasesOfferings): ProPackages {
  const packages = Object.values(offerings.all).flatMap(
    (offering) => offering.availablePackages,
  );
  const findPackage = (plan: ProPlan) =>
    packages.find((p) =>
      PRODUCT_IDS_FOR_SALE[plan].includes(p.product.identifier),
    ) ?? null;
  return {
    annual: findPackage("annual"),
    monthly: findPackage("monthly"),
    lifetime: findPackage("lifetime"),
  };
}

function ownsLifetime(customerInfo: CustomerInfo | null) {
  const entitlement = getProEntitlement(customerInfo);
  return (
    !!entitlement &&
    (entitlement.expirationDateMillis === null ||
      // RevenueCat doesn't document which purchase the entitlement reports
      // when someone has both lifetime and an active subscription
      !!customerInfo?.nonSubscriptionTransactions.some((t) =>
        isPlanProduct("lifetime", t.productIdentifier),
      ))
  );
}

export function getActivePlan(
  customerInfo: CustomerInfo | null,
): ProPlan | null {
  const entitlement = getProEntitlement(customerInfo);
  // Matches the format of `PurchasesStoreProduct.identifier`
  const productId = entitlement?.productPlanIdentifier
    ? `${entitlement.productIdentifier}:${entitlement.productPlanIdentifier}`
    : entitlement?.productIdentifier;
  return ownsLifetime(customerInfo)
    ? "lifetime"
    : ((["annual", "monthly"] as const).find(
        (plan) => !!productId && isPlanProduct(plan, productId),
      ) ?? null);
}

/** True when someone bought a plan that was added in a newer app version */
export function hasUnknownPlan(customerInfo: CustomerInfo | null) {
  const entitlement = getProEntitlement(customerInfo);
  return (
    !!entitlement &&
    !getActivePlan(customerInfo) &&
    entitlement.store !== "PROMOTIONAL"
  );
}

export function hasRenewingSubscription(customerInfo: CustomerInfo | null) {
  return Object.values(
    customerInfo?.subscriptionsByProductIdentifier ?? {},
  ).some((subscription) => subscription.isActive && subscription.willRenew);
}

/** Null when yearly isn't cheaper, which store price conversion can cause */
export function getYearlySavingsPercent(
  monthlyPrice: number,
  yearlyPrice: number,
) {
  const percent = Math.floor((1 - yearlyPrice / (monthlyPrice * 12)) * 100);
  return percent > 0 ? percent : null;
}
