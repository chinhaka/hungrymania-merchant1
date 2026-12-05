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

export function formatLkr(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return 'LKR 0.00';
  return `LKR ${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}