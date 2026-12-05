'use client';

import React from 'react';
import {
  Accessibility,
  Baby,
  BadgeCheck,
  BadgeDollarSign,
  Banknote,
  CalendarCheck,
  Camera,
  Car,
  CheckCircle2,
  Coffee,
  CreditCard,
  Crown,
  DoorClosed,
  Fish,
  Flame,
  Gem,
  Globe,
  Hamburger,
  IceCream,
  KeyRound,
  Landmark,
  Leaf,
  MapPin,
  MilkOff,
  Moon,
  Music,
  Pizza,
  PlaySquare,
  QrCode,
  Share2,
  ShoppingBag,
  Smartphone,
  Snowflake,
  Soup,
  Sparkles,
  Sprout,
  Tag,
  Trees,
  Tv,
  Users,
  Utensils,
  UtensilsCrossed,
  Video,
  Wallet,
  WheatOff,
  Wifi,
  Zap,
} from 'lucide-react';

const LUCIDE_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  car: Car,
  'key-round': KeyRound,
  trees: Trees,
  'door-closed': DoorClosed,
  accessibility: Accessibility,
  sparkles: Sparkles,
  flame: Flame,
  wifi: Wifi,
  snowflake: Snowflake,
  music: Music,
  users: Users,
  baby: Baby,
  zap: Zap,
  tv: Tv,
  banknote: Banknote,
  'credit-card': CreditCard,
  'qr-code': QrCode,
  landmark: Landmark,
  smartphone: Smartphone,
  leaf: Leaf,
  sprout: Sprout,
  'badge-check': BadgeCheck,
  'wheat-off': WheatOff,
  'milk-off': MilkOff,
  utensils: Utensils,
  soup: Soup,
  pizza: Pizza,
  hamburger: Hamburger,
  fish: Fish,
  coffee: Coffee,
  'utensils-crossed': UtensilsCrossed,
  moon: Moon,
  'ice-cream': IceCream,
  wallet: Wallet,
  gem: Gem,
  crown: Crown,
  'badge-dollar-sign': BadgeDollarSign,
  facebook: Globe,
  instagram: Camera,
  video: Video,
  youtube: PlaySquare,
  'share-2': Share2,
  tag: Tag,
  'map-pin': MapPin,
  'calendar-check': CalendarCheck,
  'shopping-bag': ShoppingBag,
  'check-circle-2': CheckCircle2,
};

export default function OptionIcon({
  icon,
  fallback = '•',
}: {
  icon?: string;
  fallback?: string;
}) {
  const raw = (icon || '').trim();
  const normalized = raw.replace(/^lucide-/i, '').toLowerCase();

  if (
    raw.startsWith('http://') ||
    raw.startsWith('https://') ||
    raw.startsWith('/')
  ) {
    return <img src={raw} alt="" className="w-4 h-4 object-contain shrink-0" />;
  }

  const LucideComp = LUCIDE_ICON_MAP[normalized];
  if (LucideComp) {
    return (
      <LucideComp className="w-4 h-4 text-[#0F7626] shrink-0" aria-hidden="true" />
    );
  }

  if (/^(fa[srlbd]|bi)-/i.test(raw)) {
    return <i className={`${raw} text-sm shrink-0`} aria-hidden="true" />;
  }

  return (
    <span className="text-sm leading-none shrink-0" aria-hidden="true">
      {raw || fallback}
    </span>
  );
}