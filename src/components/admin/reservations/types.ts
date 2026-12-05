export interface ActiveBranchInfo {
  id: number | string;
  name: string;
  address?: string | null;
  phone?: string | null;
  payment_methods?: string[];
  supports_booking?: boolean;
  supports_pickup?: boolean;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export type ReservationStatus =
  | 'pending'
  | 'confirmed'
  | 'seated'
  | 'completed'
  | 'cancelled'
  | 'no-show-cancelled';

export type ReservationFulfillmentType = 'table' | 'pickup_without_table';

export interface BranchTableOption {
  id: number | string;
  table_number: string | number;
  area?: string | null;
  min_capacity?: number | null;
  capacity?: number | null;
}

export interface BranchCategoryOption {
  id: number | string;
  name: string;
}

export interface BranchAddonOption {
  id: number | string;
  name: string;
  price?: number | string | null;
  price_lkr?: number | string | null;
}

export interface BranchAddonGroup {
  id: number | string;
  name: string;
  selection_type?: 'single' | 'multiple' | string | null;
  is_required?: boolean | number | null;
  min_select?: number | string | null;
  max_select?: number | string | null;
  options?: BranchAddonOption[];
}

export interface BranchComboSubItem {
  id: number | string;
  name: string;
  quantity?: number | null;
}

export interface BranchMenuChoice {
  id: number | string;
  name: string;
  description?: string | null;
  item_type?: 'single' | 'combo' | string | null;
  dietary_type?: string | null;
  branch_category_id?: number | string | null;
  price?: number | string | null;
  original_price_lkr?: number | string | null;
  effective_price_lkr?: number | string | null;
  discount_badge?: string | null;
  addon_groups?: BranchAddonGroup[];
  combo_items?: BranchComboSubItem[];
}

export interface BranchWideDiscount {
  id?: number | string;
  title: string;
  discount_type: 'percentage' | 'fixed' | string;
  discount_value: number | string;
}

export interface SelectedAddonLine {
  id: number;
  name: string;
  price_lkr: number;
}

export interface PreorderCartLine {
  uid: string;
  branch_menu_item_id: number;
  name: string;
  item_type: string;
  original_unit_price_lkr: number;
  unit_price_lkr: number;
  discount_badge: string | null;
  addons: SelectedAddonLine[];
  quantity: number;
  notes: string;
}

export interface ReservationItemRecord {
  id: number | string;
  quantity: number;
  item_name_snapshot: string;
  line_total_lkr: number | string;
  addons?: Array<{ id?: number | string; name: string; price_lkr?: number | string }>;
  notes?: string | null;
}

export interface TableReservationRecord {
  id: number | string;
  reservation_code: string;
  reservation_type?: ReservationFulfillmentType | string | null;
  branch_table_id?: number | string | null;
  assigned_table_number?: string | number | null;
  assigned_table_area?: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  party_size: number;
  reservation_date: string;
  reservation_time: string;
  status: ReservationStatus;
  special_notes?: string | null;
  is_registered_user?: boolean;
  user_id?: number | string | null;
  registered_user_name?: string | null;
  registered_user_email?: string | null;
  customer_rating?: number | null;
  customer_rating_avg?: number | string | null;
  customer_rating_count?: number | null;
  rating_notes?: string | null;
  order_id?: number | string | null;
  order_code?: string | null;
  preorder_total_lkr?: number | string | null;
  items?: ReservationItemRecord[];
}

// this is test 

export function formatLkr(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 'LKR 0.00';
  return `LKR ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}