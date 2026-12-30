import { describe, expect, test } from "bun:test";
import type { CustomerInfo, PurchasesOfferings } from "react-native-purchases";

import {
  findProPackages,
  getActivePlan,
  getProEntitlement,
  getYearlySavingsPercent,
  hasRenewingSubscription,
  hasUnknownPlan,
} from "../utils/proPlans";

const EXPIRES = 1800000000000;

type MakeCustomerOptions = {
  /** Uses the `productId:basePlanId` format for Android subscriptions */
  product?: string;
  expires?: number | null;
  store?: string;
  subscriptions?: { isActive: boolean; willRenew: boolean }[];
  purchases?: string[];
};

const makeCustomer = ({
  product,
  expires = EXPIRES,
  store = "APP_STORE",
  subscriptions = [],
  purchases = [],
}: MakeCustomerOptions) => {
  const [productIdentifier, productPlanIdentifier = null] =
    product?.split(":") ?? [];
  return {
    entitlements: {
      active: product
        ? {
            "Hydra Pro": {
              productIdentifier,
              productPlanIdentifier,
              expirationDateMillis: expires,
              store,
            },
          }
        : {},
    },
    subscriptionsByProductIdentifier: Object.fromEntries(
      subscriptions.map((subscription, i) => [`sub${i}`, subscription]),
    ),
    nonSubscriptionTransactions: purchases.map((id) => ({
      productIdentifier: id,
    })),
  } as unknown as CustomerInfo;
};

const makeOfferings = (current: string, all: Record<string, string[]>) => {
  const offerings = Object.fromEntries(
    Object.entries(all).map(([name, ids]) => [
      name,
      {
        availablePackages: ids.map((identifier) => ({
          product: { identifier },
        })),
      },
    ]),
  );
  return {
    all: offerings,
    current: offerings[current],
  } as unknown as PurchasesOfferings;
};

const findIds = (offerings: PurchasesOfferings) => {
  const { annual, monthly, lifetime } = findProPackages(offerings);
  return [annual, monthly, lifetime].map((p) => p?.product.identifier ?? null);
};

describe("findProPackages", () => {
  const IOS = ["hydra_299_1m", "hydra_pro_yearly", "hydra_pro_lifetime"];
  const ANDROID = [
    "hydra_pro:hydra-299-1m",
    "hydra_pro:yearly",
    "hydra_pro_lifetime",
  ];

  test("finds every plan on both platforms", () => {
    expect(findIds(makeOfferings("default", { default: IOS }))).toEqual([
      "hydra_pro_yearly",
      "hydra_299_1m",
      "hydra_pro_lifetime",
    ]);
    expect(findIds(makeOfferings("default", { default: ANDROID }))).toEqual([
      "hydra_pro:yearly",
      "hydra_pro:hydra-299-1m",
      "hydra_pro_lifetime",
    ]);
  });

  test("ignores products this version doesn't know about", () => {
    const offerings = makeOfferings("default", {
      default: ["hydra_399_1m", "hydra_pro_weekly", ...IOS],
    });
    expect(findIds(offerings)[1]).toBe("hydra_299_1m");
  });

  test("isn't affected by switching the current offering", () => {
    const offerings = makeOfferings("test", {
      test: ["hydra_399_1m"],
      default: IOS,
    });
    expect(findIds(offerings)[1]).toBe("hydra_299_1m");
  });

  test("leaves out plans the store didn't return", () => {
    const offerings = makeOfferings("default", { default: ["hydra_299_1m"] });
    expect(findIds(offerings)).toEqual([null, "hydra_299_1m", null]);
  });
});

describe("getActivePlan", () => {
  test("is null without Pro", () => {
    expect(getActivePlan(null)).toBe(null);
    expect(getActivePlan(makeCustomer({}))).toBe(null);
    expect(getProEntitlement(null)).toBe(null);
  });

  test("recognizes subscriptions on both platforms", () => {
    const planFor = (product: string) =>
      getActivePlan(makeCustomer({ product }));
    expect(planFor("hydra_299_1m")).toBe("monthly");
    expect(planFor("hydra_pro_yearly")).toBe("annual");
    expect(planFor("hydra_pro:hydra-299-1m")).toBe("monthly");
    expect(planFor("hydra_pro:yearly")).toBe("annual");
  });

  test("doesn't mistake tips for lifetime", () => {
    const customer = makeCustomer({
      product: "hydra_299_1m",
      purchases: ["com.dmilin.hydra.tip.small"],
    });
    expect(getActivePlan(customer)).toBe("monthly");
  });

  test("is lifetime when the entitlement never expires", () => {
    const customer = makeCustomer({
      product: "hydra_pro_lifetime",
      expires: null,
    });
    expect(getActivePlan(customer)).toBe("lifetime");
  });

  test("is lifetime when the entitlement reports a subscription instead", () => {
    const customer = makeCustomer({
      product: "hydra_299_1m",
      purchases: ["hydra_pro_lifetime"],
    });
    expect(getActivePlan(customer)).toBe("lifetime");
  });

  test("is null when a past lifetime purchase no longer unlocks Pro", () => {
    const customer = makeCustomer({ purchases: ["hydra_pro_lifetime"] });
    expect(getActivePlan(customer)).toBe(null);
  });
});

describe("hasUnknownPlan", () => {
  test("is only true for paid plans this version doesn't recognize", () => {
    const check = (options: MakeCustomerOptions) =>
      hasUnknownPlan(makeCustomer(options));
    expect(check({ product: "hydra_399_1m" })).toBe(true);
    expect(check({ product: "hydra_pro:hydra-399-1m" })).toBe(true);
    expect(check({ product: "hydra_299_1m" })).toBe(false);
    expect(check({ product: "rc_promo", store: "PROMOTIONAL" })).toBe(false);
    expect(check({})).toBe(false);
  });
});

describe("hasRenewingSubscription", () => {
  test("only counts subscriptions that will bill again", () => {
    const check = (isActive: boolean, willRenew: boolean) =>
      hasRenewingSubscription(
        makeCustomer({ subscriptions: [{ isActive, willRenew }] }),
      );
    expect(check(true, true)).toBe(true);
    expect(check(true, false)).toBe(false);
    expect(check(false, true)).toBe(false);
    expect(hasRenewingSubscription(null)).toBe(false);
  });
});

describe("getYearlySavingsPercent", () => {
  test("rounds down so savings are never overstated", () => {
    expect(getYearlySavingsPercent(2.99, 29.99)).toBe(16);
  });

  test("is null when yearly costs the same or more", () => {
    expect(getYearlySavingsPercent(2.99, 35.88)).toBe(null);
    expect(getYearlySavingsPercent(14.9, 199.9)).toBe(null);
  });
});
