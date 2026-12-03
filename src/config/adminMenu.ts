export type AdminScope = 'chain' | 'branch' | 'all';

export interface AdminMenuItem {
  key: string;
  label: string;
  href: string;
  allowedRoles: number[];
  scope: AdminScope;
  badge?: string;
}

export const ROLE_LABELS: Record<number, string> = {
  25: 'Chain Admin',
  26: 'Chain Manager / Owner',
  27: 'Chain Staff',
  50: 'Branch Admin',
  51: 'Branch Manager',
  52: 'Branch Staff',
};

export const ROLE_QUOTAS = {
  chain: {
    25: { label: 'Chain Admin', max: 1 },
    26: { label: 'Chain Manager / Owner', max: 4 },
    27: { label: 'Chain Staff', max: 3 },
  },
  branch: {
    50: { label: 'Branch Admin', max: 1 },
    51: { label: 'Branch Manager', max: 1 },
    52: { label: 'Branch Staff', max: 5 },
  },
} as const;

const ALL_ADMIN_ROLES = [25, 26, 27, 50, 51, 52];
const MANAGER_AND_ADMIN_ROLES = [25, 26, 50, 51];

export const ADMIN_MENU_ITEMS: AdminMenuItem[] = [
  {
    key: 'overview',
    label: 'Overview',
    href: '/admin',
    allowedRoles: ALL_ADMIN_ROLES,
    scope: 'all',
  },
  {
    key: 'tables',
    label: 'Manage Tables',
    href: '/admin/tables',
    allowedRoles: [25, 26, 50, 51, 52],
    scope: 'branch',
  },
  {
    key: 'menus',
    label: 'Menus',
    href: '/admin/menus',
    allowedRoles: [25, 26, 50, 51, 52],
    scope: 'all',
  },
  {
    key: 'discounts',
    label: 'Discounts',
    href: '/admin/discounts',
    allowedRoles: MANAGER_AND_ADMIN_ROLES,
    scope: 'all',
  },
  {
    key: 'promotions',
    label: 'Promotions',
    href: '/admin/promotions',
    allowedRoles: MANAGER_AND_ADMIN_ROLES,
    scope: 'all',
  },
  {
    key: 'teams',
    label: 'Teams',
    href: '/admin/teams',
    allowedRoles: MANAGER_AND_ADMIN_ROLES,
    scope: 'all',
  },
  {
    key: 'profile',
    label: 'Profile',
    href: '/admin/profile',
    allowedRoles: ALL_ADMIN_ROLES,
    scope: 'all',
  },
  {
    key: 'change-password',
    label: 'Change Password',
    href: '/admin/change-password',
    allowedRoles: ALL_ADMIN_ROLES,
    scope: 'all',
  },
];

export function getMenuForRole(roleId?: number): AdminMenuItem[] {
  if (!roleId) return [];
  return ADMIN_MENU_ITEMS.filter((item) => item.allowedRoles.includes(roleId));
}