import masterData from '@/data/restaurantMasterData.json';

export type MasterCategoryKey =
  | 'facilities'
  | 'amenities'
  | 'payment_methods'
  | 'dietary_options'
  | 'cuisines'
  | 'price_ranges'
  | 'price_tiers'
  | 'social_links';

export interface MasterOption {
  key: string;
  label: string;
  icon: string;
  symbol?: string;
  tier_key?: string;
  placeholder?: string;
}

export const RESTAURANT_MASTER_DATA = masterData as Record<MasterCategoryKey, MasterOption[]>;

export function getMasterOptions(category: MasterCategoryKey): MasterOption[] {
  return RESTAURANT_MASTER_DATA[category] ?? [];
}

export function getMasterItemByKey(
  category: MasterCategoryKey,
  key?: string | null
): MasterOption | undefined {
  if (!key) return undefined;
  const normalized = String(key).trim().toLowerCase();
  return getMasterOptions(category).find((item) => item.key.toLowerCase() === normalized);
}

export function getMasterLabel(
  category: MasterCategoryKey,
  key?: string | null,
  fallback?: string
): string {
  if (!key) return fallback ?? '';
  const match = getMasterItemByKey(category, key);
  if (match) {
    return match.symbol ? `${match.symbol} (${match.label})` : match.label;
  }
  return fallback ?? String(key);
}

export function getMasterIcon(
  category: MasterCategoryKey,
  key?: string | null,
  fallback = 'tag'
): string {
  if (!key) return fallback;
  return getMasterItemByKey(category, key)?.icon ?? fallback;
}

export function resolveMasterList(
  category: MasterCategoryKey,
  keys?: Array<string | null | undefined> | null
): Array<{ key: string; label: string; icon: string }> {
  if (!Array.isArray(keys)) return [];
  return keys
    .filter((k): k is string => Boolean(k && String(k).trim()))
    .map((rawKey) => {
      const cleanKey = String(rawKey).trim();
      const found = getMasterItemByKey(category, cleanKey);
      return {
        key: cleanKey,
        label: found?.label ?? cleanKey,
        icon: found?.icon ?? 'tag',
      };
    });
}