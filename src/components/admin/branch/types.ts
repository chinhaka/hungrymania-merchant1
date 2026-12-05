import { getMasterOptions } from '@/lib/restaurantMasterData';

export interface BranchSummary {
  id: number | string;
  name: string;
}

export interface CityOption {
  id: number | string;
  name: string;
}

export interface DaySchedule {
  closed?: boolean;
  slots?: { open: string; close: string }[];
}

export type OpeningHoursMap = Record<string, DaySchedule>;

export interface MasterOptionItem {
  key: string;
  label: string;
  icon?: string;
  symbol?: string;
  tier_key?: string;
  placeholder?: string;
}

export interface BranchProfileData {
  id: number | string;
  restaurant_id: number | string;
  city_id: number | string;
  city?: string | null;
  name: string;
  code?: string | null;
  cuisine_label?: string | null;
  cuisines?: string[];
  price_range_label?: string | null;
  price_tier?: string | null;
  about?: string | null;
  description?: string | null;
  address: string;
  latitude: number | null;
  longitude: number | null;
  google_place_id?: string | null;
  google_maps_url?: string | null;
  phone?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  whatsapp_number?: string | null;
  website?: string | null;
  social_links?: Record<string, string> | null;
  open_time?: string | null;
  close_time?: string | null;
  opening_hours?: OpeningHoursMap | null;
  image_1?: string | null;
  image_2?: string | null;
  image_3?: string | null;
  image_4?: string | null;
  image_5?: string | null;
  services?: string[];
  facilities?: string[];
  amenities?: string[];
  payment_methods?: string[];
  dietary_options?: string[];
  supports_booking: boolean;
  supports_pickup: boolean;
  is_active: boolean;
  email_verified: boolean;
  whatsapp_verified: boolean;
  verification_status: string;
}

export const DAYS_OF_WEEK = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
] as const;

export const PAYMENT_METHOD_OPTIONS: MasterOptionItem[] = getMasterOptions(
  'payment_methods'
).map((item) => ({
  key: item.key,
  label: item.label,
  icon: item.icon,
}));

export function resolveBranchImageSrc(path?: string | null): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const baseUrl =
    process.env.NEXT_PUBLIC_IMAGE_BASE_URL || 'https://admin.hungrymania.com/storage';
  return `${baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}