import { Platform } from 'react-native';
import Purchases, { CustomerInfo, PurchasesPackage } from 'react-native-purchases';

export type SubscriptionPlanId = 'mlb' | 'nfl' | 'nba' | 'ncaa' | 'superstats';
export type SubscriptionInterval = 'week' | 'month';

const iosApiKey = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
let configured = false;

const productIds: Record<SubscriptionPlanId, Record<SubscriptionInterval, string>> = {
  mlb: { week: 'com.jerryjiya.myapp_new.mlb.weekly', month: 'com.jerryjiya.myapp_new.mlb.monthly' },
  nfl: { week: 'com.jerryjiya.myapp_new.nfl.weekly', month: 'com.jerryjiya.myapp_new.nfl.monthly' },
  nba: { week: 'com.jerryjiya.myapp_new.nba.weekly', month: 'com.jerryjiya.myapp_new.nba.monthly' },
  ncaa: { week: 'com.jerryjiya.myapp_new.ncaa.weekly', month: 'com.jerryjiya.myapp_new.ncaa.monthly' },
  superstats: { week: 'com.jerryjiya.myapp_new.superstats.weekly', month: 'com.jerryjiya.myapp_new.superstats.monthly' },
};

export const revenueCatConfigured = Platform.OS === 'ios' && Boolean(iosApiKey);

export function productIdFor(plan: SubscriptionPlanId, interval: SubscriptionInterval) {
  return productIds[plan][interval];
}

export function plansFromCustomerInfo(customerInfo: CustomerInfo): SubscriptionPlanId[] {
  const activeProductIds = new Set(customerInfo.activeSubscriptions);
  return (Object.keys(productIds) as SubscriptionPlanId[]).filter(plan =>
    Object.values(productIds[plan]).some(productId => activeProductIds.has(productId)),
  );
}

export async function configurePurchases(userId: string) {
  if (!revenueCatConfigured || !iosApiKey) throw new Error('In-app subscriptions are not configured for this build.');
  if (!configured) {
    Purchases.configure({ apiKey: iosApiKey, appUserID: userId });
    configured = true;
  } else {
    await Purchases.logIn(userId);
  }
}

export async function loadSubscriptionPackages(userId: string): Promise<PurchasesPackage[]> {
  await configurePurchases(userId);
  const offerings = await Purchases.getOfferings();
  return offerings.current?.availablePackages ?? [];
}

export function packageFor(packages: PurchasesPackage[], plan: SubscriptionPlanId, interval: SubscriptionInterval) {
  const productId = productIdFor(plan, interval);
  return packages.find(item => item.product.identifier === productId) ?? null;
}

export async function purchaseSubscription(subscriptionPackage: PurchasesPackage): Promise<CustomerInfo> {
  const result = await Purchases.purchasePackage(subscriptionPackage);
  return result.customerInfo;
}

export async function restoreSubscriptions(): Promise<CustomerInfo> {
  if (!configured) throw new Error('Sign in before restoring purchases.');
  return Purchases.restorePurchases();
}

export async function manageSubscriptions() {
  if (!configured) throw new Error('Sign in before managing subscriptions.');
  return Purchases.showManageSubscriptions();
}
