'use client';

import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { AUTH_TOKEN_KEY, getStoredUser } from '@/lib/auth';
import type { StoredMerchantSession } from '@/components/admin/AdminDashboardShell';
import { resolveUploadUrl } from '@/components/admin/BranchPreviewModal';
import ConfirmDialog, {
  SubmittingBlurOverlay,
  type ConfirmDialogConfig,
} from '@/components/admin/ConfirmDialog';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || 'https://admin.hungrymania.com/api/v1/merchant';

const DIETARY_OPTION_CHOICES = [
  { key: 'vegetarian', label: 'Vegetarian' },
  { key: 'dairy_free', label: 'Dairy Free' },
  { key: 'halal', label: 'Halal' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'gluten_free', label: 'Gluten Free' },
  { key: 'keto_low_carb', label: 'Keto / Low Carb' },
] as const;

const DIETARY_LABEL_MAP = new Map<string, string>(
  DIETARY_OPTION_CHOICES.map((d) => [d.key, d.label])
);

function formatLkr(value: string | number | null | undefined): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return 'Rs. 0.00';
  return `Rs. ${num.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

interface BranchOption {
  id: number | string;
  name: string;
}

interface MenuCategory {
  id: number | string;
  restaurant_id: number | string;
  restaurant_branch_id?: number | string | null;
  source_chain_category_id?: number | string | null;
  name: string;
  description?: string | null;
  dietary_type: 'veg' | 'non_veg' | 'both';
  dietary_options?: string[] | null;
  banner_image?: string | null;
  sort_order?: number;
  is_active?: boolean | number;
}

interface ComboComponentLink {
  component_item_id: number | string;
  quantity: number;
}

interface MenuAddonRecord {
  id: number | string;
  source_chain_addon_id?: number | string | null;
  group_name: string;
  name: string;
  dietary_type: 'veg' | 'non_veg';
  price: string | number;
  max_quantity?: number;
  is_available?: boolean | number;
}

interface MenuItemRecord {
  id: number | string;
  restaurant_id: number | string;
  restaurant_branch_id?: number | string | null;
  menu_category_id?: number | string | null;
  menu_category_ids?: Array<number | string>;
  source_chain_menu_item_id?: number | string | null;
  name: string;
  description?: string | null;
  item_type: 'single' | 'combo';
  dietary_type: 'veg' | 'non_veg';
  dietary_options?: string[] | null;
  breakfast?: boolean | number;
  lunch?: boolean | number;
  dinner?: boolean | number;
  price: string | number;
  compare_at_price?: string | number | null;
  image?: string | null;
  banner_image?: string | null;
  sort_order?: number;
  is_available?: boolean | number;
  combo_items?: ComboComponentLink[];
  addon_ids?: number[];
  addons?: MenuAddonRecord[];
}

function getItemCategoryIds(item: MenuItemRecord): string[] {
  if (Array.isArray(item.menu_category_ids) && item.menu_category_ids.length > 0) {
    return item.menu_category_ids.map((id) => String(id));
  }
  if (item.menu_category_id != null && String(item.menu_category_id) !== '') {
    return [String(item.menu_category_id)];
  }
  return [];
}

function getMealTimes(item: MenuItemRecord): string[] {
  const times: string[] = [];
  if (Boolean(item.breakfast)) times.push('Breakfast');
  if (Boolean(item.lunch)) times.push('Lunch');
  if (Boolean(item.dinner)) times.push('Dinner');
  return times;
}

export default function MenusClient() {
  const [roleId, setRoleId] = useState<number>(25);
  const [assignedBranchId, setAssignedBranchId] = useState<string | number | null>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [isChainScope, setIsChainScope] = useState<boolean>(true);
  const [branches, setBranches] = useState<BranchOption[]>([]);

  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItemRecord[]>([]);
  const [addons, setAddons] = useState<MenuAddonRecord[]>([]);
  const [chainCategories, setChainCategories] = useState<MenuCategory[]>([]);
  const [chainItems, setChainItems] = useState<MenuItemRecord[]>([]);

  const [activeTab, setActiveTab] = useState<'categories' | 'items' | 'combos' | 'addons'>('items');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dietaryFilter, setDietaryFilter] = useState<'all' | 'veg' | 'non_veg'>('all');

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitLabel, setSubmitLabel] = useState<string>('Saving menu changes...');
  const [confirmConfig, setConfirmConfig] = useState<ConfirmDialogConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  // Category modal state
  const [catModalOpen, setCatModalOpen] = useState<boolean>(false);
  const [editingCat, setEditingCat] = useState<MenuCategory | null>(null);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catDietary, setCatDietary] = useState<'veg' | 'non_veg' | 'both'>('both');
  const [catDietaryOptions, setCatDietaryOptions] = useState<string[]>([]);
  const [catSort, setCatSort] = useState('0');
  const [catActive, setCatActive] = useState(true);
  const [catBannerFile, setCatBannerFile] = useState<File | null>(null);

  // Item & Combo modal state
  const [itemModalOpen, setItemModalOpen] = useState<boolean>(false);
  const [editingItem, setEditingItem] = useState<MenuItemRecord | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemCategoryIds, setItemCategoryIds] = useState<string[]>([]);
  const [itemType, setItemType] = useState<'single' | 'combo'>('single');
  const [itemDietary, setItemDietary] = useState<'veg' | 'non_veg'>('veg');
  const [itemDietaryOptions, setItemDietaryOptions] = useState<string[]>([]);
  const [itemBreakfast, setItemBreakfast] = useState<boolean>(false);
  const [itemLunch, setItemLunch] = useState<boolean>(false);
  const [itemDinner, setItemDinner] = useState<boolean>(false);
  const [itemPrice, setItemPrice] = useState('');
  const [itemAvailable, setItemAvailable] = useState(true);
  const [itemImageFile, setItemImageFile] = useState<File | null>(null);
  const [comboBannerFile, setComboBannerFile] = useState<File | null>(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState<number[]>([]);
  const [comboComponents, setComboComponents] = useState<ComboComponentLink[]>([]);

  // Add-on modal state
  const [addonModalOpen, setAddonModalOpen] = useState<boolean>(false);
  const [editingAddon, setEditingAddon] = useState<MenuAddonRecord | null>(null);
  const [addonGroup, setAddonGroup] = useState('Add-ons');
  const [addonName, setAddonName] = useState('');
  const [addonDietary, setAddonDietary] = useState<'veg' | 'non_veg'>('veg');
  const [addonPrice, setAddonPrice] = useState('0');
  const [addonMaxQty, setAddonMaxQty] = useState('5');

  const isChainAdmin = roleId === 25 || roleId === 26;
  const isViewOnly = roleId === 27;
  const canEdit = !isViewOnly;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedUser = getStoredUser();
    let merchant: StoredMerchantSession = {};
    try {
      const raw = localStorage.getItem('hungrymenia_merchant_session');
      if (raw) merchant = JSON.parse(raw);
    } catch {
      merchant = {};
    }

    const rId = Number(merchant.role_id ?? storedUser?.role_id ?? 25);
    const bId = merchant.branch_id ?? storedUser?.branch_id ?? null;
    setRoleId(rId);
    setAssignedBranchId(bId);
    if (rId !== 25 && rId !== 26 && bId != null) {
      setSelectedBranchId(String(bId));
    }
  }, []);

  const branchQuerySuffix = selectedBranchId
    ? `?branch_id=${encodeURIComponent(selectedBranchId)}`
    : '';

  const fetchMenus = useCallback(async () => {
    setLoading(true);
    setError(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/menus${branchQuerySuffix}`, {
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });

      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || `Failed to load menus (${res.status}).`);
      }

      setIsChainScope(Boolean(data.is_chain));
      setBranches(Array.isArray(data.branches) ? data.branches : []);
      setCategories(Array.isArray(data.categories) ? data.categories : []);
      setItems(Array.isArray(data.items) ? data.items : []);
      setAddons(Array.isArray(data.addons) ? data.addons : []);
      setChainCategories(
        Array.isArray(data.chain_categories) ? data.chain_categories : []
      );
      setChainItems(Array.isArray(data.chain_items) ? data.chain_items : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch menu data.');
    } finally {
      setLoading(false);
    }
  }, [branchQuerySuffix]);

  useEffect(() => {
    fetchMenus();
  }, [fetchMenus]);

  const categoryMap = useMemo(() => {
    const map = new Map<string, MenuCategory>();
    categories.forEach((c) => map.set(String(c.id), c));
    return map;
  }, [categories]);

  const addonMap = useMemo(() => {
    const map = new Map<string, MenuAddonRecord>();
    addons.forEach((a) => map.set(String(a.id), a));
    return map;
  }, [addons]);

  const clonedChainCategoryIds = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((c) => {
      if (c.source_chain_category_id != null && String(c.source_chain_category_id) !== '') {
        set.add(String(c.source_chain_category_id));
      }
    });
    return set;
  }, [categories]);

  const clonedChainItemIds = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => {
      if (i.source_chain_menu_item_id != null && String(i.source_chain_menu_item_id) !== '') {
        set.add(String(i.source_chain_menu_item_id));
      }
    });
    return set;
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeTab === 'combos' && item.item_type !== 'combo') return false;
      if (activeTab === 'items' && item.item_type === 'combo') return false;
      if (categoryFilter !== 'all') {
        const itemCats = getItemCategoryIds(item);
        if (!itemCats.includes(categoryFilter)) return false;
      }
      if (dietaryFilter !== 'all' && item.dietary_type !== dietaryFilter) {
        return false;
      }
      return true;
    });
  }, [items, activeTab, categoryFilter, dietaryFilter]);

  function toggleDietaryOption(
    current: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    key: string
  ) {
    setter(
      current.includes(key) ? current.filter((item) => item !== key) : [...current, key]
    );
  }

  function toggleCategorySelection(catIdStr: string) {
    setItemCategoryIds((prev) =>
      prev.includes(catIdStr)
        ? prev.filter((id) => id !== catIdStr)
        : [...prev, catIdStr]
    );
  }

  function openCategoryModal(cat?: MenuCategory) {
    setModalError(null);
    setEditingCat(cat || null);
    setCatName(cat?.name || '');
    setCatDesc(cat?.description || '');
    setCatDietary(cat?.dietary_type || 'both');
    setCatDietaryOptions(Array.isArray(cat?.dietary_options) ? cat.dietary_options : []);
    setCatSort(String(cat?.sort_order ?? 0));
    setCatActive(cat ? Boolean(cat.is_active) : true);
    setCatBannerFile(null);
    setCatModalOpen(true);
  }

  async function executeSaveCategory() {
    setConfirmConfig(null);
    setSubmitting(true);
    setSubmitLabel(editingCat ? 'Updating category...' : 'Creating category...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const fd = new FormData();
      fd.append('name', catName);
      fd.append('description', catDesc);
      fd.append('dietary_type', catDietary);
      fd.append('dietary_options', JSON.stringify(catDietaryOptions));
      fd.append('sort_order', catSort);
      fd.append('is_active', catActive ? '1' : '0');
      if (selectedBranchId) fd.append('branch_id', selectedBranchId);
      if (catBannerFile) fd.append('banner_image', catBannerFile);

      const url = editingCat
        ? `${API_URL}/menus/categories/${editingCat.id}`
        : `${API_URL}/menus/categories`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: fd,
      });

      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save category.');
      }

      setCatModalOpen(false);
      setNotice(editingCat ? 'Category updated.' : 'Category created.');
      await fetchMenus();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Category save failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCategorySubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (editingCat) {
      setConfirmConfig({
        title: 'Confirm Category Update',
        description: 'Update this menu category and its banner image?',
        detailText: `${catName} (${catDietary.toUpperCase()})`,
        confirmLabel: 'Confirm & Update',
        variant: 'primary',
        onConfirm: executeSaveCategory,
      });
    } else {
      void executeSaveCategory();
    }
  }

  function requestDeleteCategory(cat: MenuCategory) {
    setConfirmConfig({
      title: 'Delete Menu Category?',
      description: 'Remove this category from the active menu.',
      detailText: cat.name,
      confirmLabel: 'Yes, Delete',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmConfig(null);
        setSubmitting(true);
        setSubmitLabel('Deleting category...');
        const token =
          typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
        try {
          const res = await fetch(
            `${API_URL}/menus/categories/${cat.id}${branchQuerySuffix}`,
            {
              method: 'DELETE',
              headers: {
                Accept: 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
            }
          );
          const data = await res.json();
          if (!res.ok || data.status === false) {
            throw new Error(data.message || 'Failed to delete category.');
          }
          setNotice('Category deleted.');
          await fetchMenus();
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Delete failed.');
        } finally {
          setSubmitting(false);
        }
      },
    });
  }

  function openItemModal(forcedType?: 'single' | 'combo', existing?: MenuItemRecord) {
    const resolvedType = existing?.item_type || forcedType || 'single';
    const existingCatIds = existing ? getItemCategoryIds(existing) : [];

    setModalError(null);
    setEditingItem(existing || null);
    setItemName(existing?.name || '');
    setItemDesc(existing?.description || '');
    setItemCategoryIds(
      existing
        ? existingCatIds
        : categories[0]
          ? [String(categories[0].id)]
          : []
    );
    setItemType(resolvedType);
    setItemDietary(existing?.dietary_type || 'veg');
    setItemDietaryOptions(
      Array.isArray(existing?.dietary_options) ? existing.dietary_options : []
    );
    setItemBreakfast(Boolean(existing?.breakfast));
    setItemLunch(Boolean(existing?.lunch));
    setItemDinner(Boolean(existing?.dinner));
    setItemPrice(existing?.price != null ? String(existing.price) : '');
    setItemAvailable(existing ? Boolean(existing.is_available) : true);
    setItemImageFile(null);
    setComboBannerFile(null);
    setSelectedAddonIds(existing?.addon_ids || []);
    setComboComponents(
      existing?.combo_items?.map((c) => ({
        component_item_id: c.component_item_id,
        quantity: c.quantity || 1,
      })) || []
    );
    setItemModalOpen(true);
  }

  async function executeSaveItem() {
    setConfirmConfig(null);
    setSubmitting(true);
    setSubmitLabel(
      editingItem
        ? `Updating ${itemType === 'combo' ? 'combo' : 'dish'}...`
        : `Creating ${itemType === 'combo' ? 'combo' : 'dish'}...`
    );
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    const numericCategoryIds = itemCategoryIds
      .map((id) => Number(id))
      .filter((id) => Number.isInteger(id) && id > 0);

    try {
      const fd = new FormData();
      fd.append('name', itemName);
      fd.append('description', itemDesc);
      fd.append('menu_category_id', numericCategoryIds[0] ? String(numericCategoryIds[0]) : '');
      fd.append('menu_category_ids', JSON.stringify(numericCategoryIds));
      fd.append('item_type', itemType);
      fd.append('dietary_type', itemDietary);
      fd.append('dietary_options', JSON.stringify(itemDietaryOptions));
      fd.append('breakfast', itemBreakfast ? '1' : '0');
      fd.append('lunch', itemLunch ? '1' : '0');
      fd.append('dinner', itemDinner ? '1' : '0');
      fd.append('price', itemPrice);
      fd.append('is_available', itemAvailable ? '1' : '0');
      fd.append('addon_ids', JSON.stringify(selectedAddonIds));
      fd.append(
        'combo_items',
        JSON.stringify(
          comboComponents.map((c) => ({
            component_menu_item_id: c.component_item_id,
            quantity: c.quantity,
          }))
        )
      );
      if (selectedBranchId) fd.append('branch_id', selectedBranchId);
      if (itemImageFile) fd.append('image', itemImageFile);
      if (itemType === 'combo' && comboBannerFile) {
        fd.append('banner_image', comboBannerFile);
      }

      const url = editingItem
        ? `${API_URL}/menus/items/${editingItem.id}`
        : `${API_URL}/menus/items`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: fd,
      });

      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save menu item.');
      }

      setItemModalOpen(false);
      setNotice(editingItem ? 'Menu item updated.' : 'Menu item added.');
      await fetchMenus();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleItemSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setModalError(null);

    if (itemType === 'combo' && comboComponents.length < 2) {
      setModalError('Please select at least 2 dishes to create a combo meal.');
      return;
    }

    if (editingItem) {
      setConfirmConfig({
        title: `Confirm ${itemType === 'combo' ? 'Combo' : 'Dish'} Update`,
        description: 'Save changes to this menu item?',
        detailText: `${itemName} • ${formatLkr(itemPrice)}`,
        confirmLabel: 'Confirm & Update',
        variant: 'primary',
        onConfirm: executeSaveItem,
      });
    } else {
      void executeSaveItem();
    }
  }

  function requestDeleteItem(item: MenuItemRecord) {
    setConfirmConfig({
      title: 'Delete Menu Item?',
      description: 'Remove this item permanently from the menu.',
      detailText: item.name,
      confirmLabel: 'Yes, Delete',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmConfig(null);
        setSubmitting(true);
        setSubmitLabel('Deleting item...');
        const token =
          typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
        try {
          const res = await fetch(
            `${API_URL}/menus/items/${item.id}${branchQuerySuffix}`,
            {
              method: 'DELETE',
              headers: {
                Accept: 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
            }
          );
          const data = await res.json();
          if (!res.ok || data.status === false) {
            throw new Error(data.message || 'Failed to delete item.');
          }
          setNotice('Menu item deleted.');
          await fetchMenus();
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Delete failed.');
        } finally {
          setSubmitting(false);
        }
      },
    });
  }

  async function handleCloneChainCategory(sourceCat: MenuCategory) {
    if (!selectedBranchId || clonedChainCategoryIds.has(String(sourceCat.id))) return;
    setSubmitting(true);
    setSubmitLabel('Cloning chain category to branch...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/menus/clone-category`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId,
          source_category_id: sourceCat.id,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to clone category.');
      }
      setNotice(`Cloned "${sourceCat.name}" from chain menu.`);
      await fetchMenus();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Clone failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCloneChainItem(sourceItem: MenuItemRecord) {
    if (!selectedBranchId || clonedChainItemIds.has(String(sourceItem.id))) return;
    setSubmitting(true);
    setSubmitLabel('Cloning chain item & add-ons to branch...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const res = await fetch(`${API_URL}/menus/clone-item`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId,
          source_menu_item_id: sourceItem.id,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to clone item.');
      }
      setNotice(`Cloned "${sourceItem.name}" from chain menu.`);
      await fetchMenus();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Clone failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function openAddonModal(existing?: MenuAddonRecord) {
    setModalError(null);
    setEditingAddon(existing || null);
    setAddonGroup(existing?.group_name || 'Add-ons');
    setAddonName(existing?.name || '');
    setAddonDietary(existing?.dietary_type || 'veg');
    setAddonPrice(existing?.price != null ? String(existing.price) : '0');
    setAddonMaxQty(String(existing?.max_quantity ?? 5));
    setAddonModalOpen(true);
  }

  async function executeSaveAddon() {
    setConfirmConfig(null);
    setSubmitting(true);
    setSubmitLabel(editingAddon ? 'Updating add-on...' : 'Creating add-on...');
    setError(null);
    setNotice(null);

    const token =
      typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;

    try {
      const url = editingAddon
        ? `${API_URL}/menus/addons/${editingAddon.id}`
        : `${API_URL}/menus/addons`;

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          branch_id: selectedBranchId || null,
          group_name: addonGroup,
          name: addonName,
          dietary_type: addonDietary,
          price: addonPrice,
          max_quantity: addonMaxQty,
        }),
      });

      const data = await res.json();
      if (!res.ok || data.status === false) {
        throw new Error(data.message || 'Failed to save add-on.');
      }

      setAddonModalOpen(false);
      setNotice(editingAddon ? 'Add-on updated.' : 'Add-on created.');
      await fetchMenus();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleAddonSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (editingAddon) {
      setConfirmConfig({
        title: 'Confirm Add-on Update',
        description: 'Save changes to this add-on?',
        detailText: `${addonName} (${formatLkr(addonPrice)})`,
        confirmLabel: 'Confirm & Update',
        variant: 'primary',
        onConfirm: executeSaveAddon,
      });
    } else {
      void executeSaveAddon();
    }
  }

  function requestDeleteAddon(addon: MenuAddonRecord) {
    setConfirmConfig({
      title: 'Delete Add-on?',
      description: 'Remove this add-on from the menu.',
      detailText: addon.name,
      confirmLabel: 'Yes, Delete',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmConfig(null);
        setSubmitting(true);
        setSubmitLabel('Deleting add-on...');
        const token =
          typeof window !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
        try {
          const res = await fetch(
            `${API_URL}/menus/addons/${addon.id}${branchQuerySuffix}`,
            {
              method: 'DELETE',
              headers: {
                Accept: 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
              },
            }
          );
          const data = await res.json();
          if (!res.ok || data.status === false) {
            throw new Error(data.message || 'Failed to delete add-on.');
          }
          setNotice('Add-on deleted.');
          await fetchMenus();
        } catch (err: unknown) {
          setError(err instanceof Error ? err.message : 'Delete failed.');
        } finally {
          setSubmitting(false);
        }
      },
    });
  }

  const singleDishChoices = items.filter(
    (i) => i.item_type === 'single' && (!editingItem || String(i.id) !== String(editingItem.id))
  );

  return (
    <div className="space-y-6">
      {/* Top Header & Scope Switcher */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F7626]">
            {isChainScope ? 'Chain Master Menu (LKR)' : 'Branch Menu (LKR)'}
          </span>
          <h2 className="text-xl font-extrabold text-slate-900 mt-0.5">
            Menus, Categories, Combos &amp; Add-ons
          </h2>
          <p className="text-xs text-slate-600 mt-1">
            {isChainAdmin
              ? 'Manage chain-wide master menus or switch to a branch to clone chain items or build standalone branch menus.'
              : isViewOnly
                ? 'View-only branch menu preview.'
                : 'Clone categories/items from the chain master menu or create standalone items for your branch.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isChainAdmin && (
            <select
              value={selectedBranchId}
              onChange={(e) => {
                setSelectedBranchId(e.target.value);
                setCategoryFilter('all');
              }}
              className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
            >
              <option value="">Chain Master Menu (All Branches)</option>
              {branches.map((b) => (
                <option key={b.id} value={String(b.id)}>
                  Branch: {b.name}
                </option>
              ))}
            </select>
          )}

          {!isChainAdmin && assignedBranchId != null && (
            <span className="px-3.5 py-2 rounded-xl bg-green-50 border border-green-200 text-xs font-extrabold text-[#0F7626]">
              Branch #{assignedBranchId}
            </span>
          )}

          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => openCategoryModal()}
                className="px-4 py-2 rounded-xl border border-slate-300 hover:border-[#0F7626] hover:text-[#0F7626] text-xs font-extrabold cursor-pointer"
              >
                + Category
              </button>
              <button
                type="button"
                onClick={() => openItemModal('single')}
                className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-extrabold cursor-pointer"
              >
                + Dish
              </button>
              <button
                type="button"
                onClick={() => openItemModal('combo')}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
              >
                + Combo
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="bg-green-50 border border-green-200 text-[#0F7626] px-4 py-3 rounded-2xl text-xs font-bold">
          {notice}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl text-xs font-semibold">
          {error}
        </div>
      )}

      {/* Navigation Tabs + Dietary Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'items', label: `Dishes (${items.filter((i) => i.item_type === 'single').length})` },
              { id: 'combos', label: `Combos (${items.filter((i) => i.item_type === 'combo').length})` },
              { id: 'categories', label: `Categories (${categories.length})` },
              { id: 'addons', label: `Add-ons (${addons.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                activeTab === t.id
                  ? 'bg-[#0F7626] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {(activeTab === 'items' || activeTab === 'combos') && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={dietaryFilter}
              onChange={(e) =>
                setDietaryFilter(e.target.value as 'all' | 'veg' | 'non_veg')
              }
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700"
            >
              <option value="all">Veg &amp; Non-Veg</option>
              <option value="veg">Veg Only</option>
              <option value="non_veg">Non-Veg Only</option>
            </select>
          </div>
        )}
      </div>

      {/* Clone from Chain Panel when viewing a branch (Already-cloned items/categories disabled) */}
      {canEdit && !isChainScope && (chainCategories.length > 0 || chainItems.length > 0) && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-3xl p-5 space-y-3">
          <div>
            <h3 className="text-xs font-extrabold text-amber-950">
              Clone from Parent Chain Menu
            </h3>
            <p className="text-[11px] text-amber-800">
              Copy chain categories or dishes into this branch. Items already cloned to this branch are disabled.
            </p>
          </div>

          {activeTab === 'categories' && chainCategories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {chainCategories.map((cc) => {
                const alreadyCloned = clonedChainCategoryIds.has(String(cc.id));
                return (
                  <button
                    key={cc.id}
                    type="button"
                    disabled={alreadyCloned || submitting}
                    onClick={() => void handleCloneChainCategory(cc)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                      alreadyCloned
                        ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-70'
                        : 'bg-white border-amber-300 hover:bg-amber-100 text-slate-800 cursor-pointer'
                    }`}
                  >
                    {alreadyCloned ? `✓ Cloned: ${cc.name}` : `+ Clone Category: ${cc.name}`}
                  </button>
                );
              })}
            </div>
          )}

          {(activeTab === 'items' || activeTab === 'combos') && chainItems.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {chainItems
                .filter((ci) =>
                  activeTab === 'combos' ? ci.item_type === 'combo' : ci.item_type === 'single'
                )
                .map((ci) => {
                  const alreadyCloned = clonedChainItemIds.has(String(ci.id));
                  return (
                    <button
                      key={ci.id}
                      type="button"
                      disabled={alreadyCloned || submitting}
                      onClick={() => void handleCloneChainItem(ci)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        alreadyCloned
                          ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed opacity-70'
                          : 'bg-white border-amber-300 hover:bg-amber-100 text-slate-800 cursor-pointer'
                      }`}
                    >
                      {alreadyCloned
                        ? `✓ Already Cloned: ${ci.name}`
                        : `+ Clone: ${ci.name} (${formatLkr(ci.price)})`}
                    </button>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-3xl p-10 border border-slate-200 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#0F7626]" />
        </div>
      ) : activeTab === 'categories' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => {
            const bannerUrl = resolveUploadUrl(cat.banner_image);
            const catOpts = Array.isArray(cat.dietary_options) ? cat.dietary_options : [];
            return (
              <div
                key={cat.id}
                className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs flex flex-col justify-between"
              >
                <div>
                  {bannerUrl ? (
                    <img
                      src={bannerUrl}
                      alt={`${cat.name} banner`}
                      className="h-32 w-full object-cover border-b border-slate-100"
                    />
                  ) : (
                    <div className="h-24 bg-slate-100 flex items-center justify-center text-[11px] text-slate-400 font-semibold">
                      No Category Banner
                    </div>
                  )}
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {cat.name}
                      </h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-700 uppercase">
                        {cat.dietary_type === 'non_veg'
                          ? 'Non-Veg'
                          : cat.dietary_type === 'veg'
                            ? 'Veg'
                            : 'Veg & Non-Veg'}
                      </span>
                    </div>
                    {cat.description && (
                      <p className="text-xs text-slate-600">{cat.description}</p>
                    )}
                    {catOpts.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {catOpts.map((opt) => (
                          <span
                            key={opt}
                            className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-50 border border-green-200 text-[#0F7626]"
                          >
                            {DIETARY_LABEL_MAP.get(opt) || opt}
                          </span>
                        ))}
                      </div>
                    )}
                    {cat.source_chain_category_id && (
                      <span className="inline-block text-[10px] font-bold text-[#0F7626]">
                        Cloned from Chain
                      </span>
                    )}
                  </div>
                </div>

                {canEdit && (
                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => openCategoryModal(cat)}
                      className="px-3 py-1 rounded-lg border border-slate-300 bg-white font-bold text-slate-700 hover:border-[#0F7626] hover:text-[#0F7626] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteCategory(cat)}
                      className="px-3 py-1 rounded-lg border border-red-200 bg-red-50 font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : activeTab === 'addons' ? (
        <div className="space-y-4">
          {canEdit && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => openAddonModal()}
                className="px-4 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white text-xs font-extrabold cursor-pointer"
              >
                + Add-on
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {addons.map((addon) => (
              <div
                key={addon.id}
                className="bg-white rounded-3xl p-4 border border-slate-200 shadow-2xs flex items-center justify-between gap-3"
              >
                <div>
                  <span className="text-[10px] font-extrabold uppercase text-slate-400">
                    {addon.group_name} • {addon.dietary_type === 'non_veg' ? 'Non-Veg' : 'Veg'}
                    {addon.source_chain_addon_id ? ' • Cloned' : ''}
                  </span>
                  <h4 className="text-sm font-extrabold text-slate-900">{addon.name}</h4>
                  <p className="text-xs font-bold text-[#0F7626] mt-0.5">
                    +{formatLkr(addon.price)} • Max {addon.max_quantity ?? 5}
                  </p>
                </div>
                {canEdit && (
                  <div className="flex gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => openAddonModal(addon)}
                      className="px-3 py-1.5 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteAddon(addon)}
                      className="px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 font-bold text-red-700 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredItems.map((item) => {
            const imgUrl = resolveUploadUrl(item.image);
            const comboBannerUrl =
              item.item_type === 'combo' ? resolveUploadUrl(item.banner_image) : null;

            const itemCatIds = getItemCategoryIds(item);
            const categoryNames = itemCatIds
              .map((cid) => categoryMap.get(cid)?.name)
              .filter((n): n is string => Boolean(n));

            const mealTimes = getMealTimes(item);
            const dietaryOpts = Array.isArray(item.dietary_options)
              ? item.dietary_options
              : [];

            const linkedAddons =
              item.addons && item.addons.length > 0
                ? item.addons
                : (item.addon_ids || [])
                    .map((id) => addonMap.get(String(id)))
                    .filter((a): a is MenuAddonRecord => Boolean(a));

            return (
              <div
                key={item.id}
                className="bg-white rounded-3xl border border-slate-200 overflow-hidden shadow-2xs flex flex-col justify-between"
              >
                <div>
                  {comboBannerUrl && (
                    <img
                      src={comboBannerUrl}
                      alt={`${item.name} combo banner`}
                      className="h-28 w-full object-cover border-b border-amber-100"
                    />
                  )}
                  <div className="p-4 flex gap-4">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={item.name}
                        className="w-20 h-20 rounded-2xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-2xl bg-slate-100 text-slate-400 text-[10px] font-bold flex items-center justify-center shrink-0">
                        No Image
                      </div>
                    )}

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-extrabold uppercase text-[#0F7626]">
                            {categoryNames.length > 0
                              ? categoryNames.join(', ')
                              : 'Uncategorized'}{' '}
                            • {item.dietary_type === 'non_veg' ? 'Non-Veg' : 'Veg'}
                            {item.item_type === 'combo' ? ' • COMBO' : ''}
                          </span>
                          <h3 className="text-sm font-extrabold text-slate-900 truncate">
                            {item.name}
                          </h3>
                        </div>
                        <span className="text-sm font-extrabold text-slate-900 shrink-0">
                          {formatLkr(item.price)}
                        </span>
                      </div>

                      {item.description && (
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">
                          {item.description}
                        </p>
                      )}

                      {mealTimes.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {mealTimes.map((mt) => (
                            <span
                              key={mt}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 border border-sky-200 text-sky-800"
                            >
                              {mt}
                            </span>
                          ))}
                        </div>
                      )}

                      {dietaryOpts.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1.5">
                          {dietaryOpts.map((opt) => (
                            <span
                              key={opt}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-green-50 border border-green-200 text-[#0F7626]"
                            >
                              {DIETARY_LABEL_MAP.get(opt) || opt}
                            </span>
                          ))}
                        </div>
                      )}

                      {item.item_type === 'combo' && (item.combo_items?.length ?? 0) > 0 && (
                        <p className="text-[11px] font-semibold text-slate-700 mt-1.5">
                          Includes {item.combo_items?.length} dishes
                        </p>
                      )}

                      {linkedAddons.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {linkedAddons.map((ad) => (
                            <span
                              key={ad.id}
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 border border-amber-200 text-amber-900"
                            >
                              + {ad.name} ({formatLkr(ad.price)})
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-2 mt-2 text-[10px] font-bold">
                        <span
                          className={`px-2 py-0.5 rounded-full ${
                            item.is_available
                              ? 'bg-green-100 text-[#0F7626]'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {item.is_available ? 'Available' : 'Unavailable'}
                        </span>
                        {item.source_chain_menu_item_id && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                            Cloned from Chain
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {canEdit && (
                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex justify-end gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => openItemModal(item.item_type, item)}
                      className="px-3 py-1 rounded-lg border border-slate-300 bg-white font-bold text-slate-700 hover:border-[#0F7626] hover:text-[#0F7626] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => requestDeleteItem(item)}
                      className="px-3 py-1 rounded-lg border border-red-200 bg-red-50 font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto">
          <div className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8">
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {editingCat ? 'Edit Menu Category' : 'Add Menu Category'}
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setCatModalOpen(false)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleCategorySubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-extrabold text-slate-800 mb-1">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Dietary Type
                  </label>
                  <select
                    value={catDietary}
                    onChange={(e) =>
                      setCatDietary(e.target.value as 'veg' | 'non_veg' | 'both')
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="both">Veg &amp; Non-Veg</option>
                    <option value="veg">Veg</option>
                    <option value="non_veg">Non-Veg</option>
                  </select>
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={catSort}
                    onChange={(e) => setCatSort(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                <span className="block font-extrabold text-slate-800">
                  Dietary Options
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DIETARY_OPTION_CHOICES.map((opt) => (
                    <label
                      key={opt.key}
                      className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={catDietaryOptions.includes(opt.key)}
                        onChange={() =>
                          toggleDietaryOption(catDietaryOptions, setCatDietaryOptions, opt.key)
                        }
                        className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-extrabold text-slate-800 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div className="space-y-2">
                <label className="block font-extrabold text-slate-800">
                  Category Banner Image (Single Image)
                </label>
                {editingCat?.banner_image && !catBannerFile && (
                  <img
                    src={resolveUploadUrl(editingCat.banner_image) || ''}
                    alt="Current category banner"
                    className="h-24 w-full object-cover rounded-xl border border-slate-200"
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCatBannerFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-700"
                />
              </div>

              <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={catActive}
                  onChange={(e) => setCatActive(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                />
                <span>Active Category</span>
              </label>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setCatModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                >
                  {editingCat ? 'Confirm & Update' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Dish / Combo Modal */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 overflow-y-auto">
          <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden my-8">
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {editingItem
                  ? `Edit ${itemType === 'combo' ? 'Combo' : 'Dish'}`
                  : itemType === 'combo'
                    ? 'Create Combo Item (Min. 2 Dishes)'
                    : 'Add Menu Dish'}
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setItemModalOpen(false)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleItemSubmit}
              className="p-6 space-y-4 text-xs max-h-[82vh] overflow-y-auto"
            >
              {modalError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-3.5 py-2.5 rounded-xl font-bold">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Type
                  </label>
                  <select
                    value={itemType}
                    onChange={(e) => {
                      setModalError(null);
                      setItemType(e.target.value as 'single' | 'combo');
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="single">Single Dish</option>
                    <option value="combo">Combo Meal</option>
                  </select>
                </div>

                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Primary Dietary Type
                  </label>
                  <select
                    value={itemDietary}
                    onChange={(e) =>
                      setItemDietary(e.target.value as 'veg' | 'non_veg')
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="veg">Veg</option>
                    <option value="non_veg">Non-Veg</option>
                  </select>
                </div>
              </div>

              {/* Multiple Categories Selection */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-800">
                    Categories ({itemCategoryIds.length} selected)
                  </span>
                  {itemCategoryIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setItemCategoryIds([])}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {categories.length === 0 ? (
                  <p className="text-[11px] text-slate-500">
                    No categories available yet. Add a category first.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {categories.map((c) => {
                      const idStr = String(c.id);
                      const checked = itemCategoryIds.includes(idStr);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleCategorySelection(idStr)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            checked
                              ? 'bg-[#0F7626] text-white border-[#0F7626]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {checked ? '✓ ' : '+ '}
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Available Meal Times */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                <span className="block font-extrabold text-slate-800">
                  Available Time
                </span>
                <div className="flex flex-wrap gap-5">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={itemBreakfast}
                      onChange={(e) => setItemBreakfast(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                    />
                    <span>Breakfast</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={itemLunch}
                      onChange={(e) => setItemLunch(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                    />
                    <span>Lunch</span>
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={itemDinner}
                      onChange={(e) => setItemDinner(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                    />
                    <span>Dinner</span>
                  </label>
                </div>
              </div>

              {/* Multiple Dietary Options */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                <span className="block font-extrabold text-slate-800">
                  Dietary Options ({itemDietaryOptions.length} selected)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {DIETARY_OPTION_CHOICES.map((opt) => (
                    <label
                      key={opt.key}
                      className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={itemDietaryOptions.includes(opt.key)}
                        onChange={() =>
                          toggleDietaryOption(
                            itemDietaryOptions,
                            setItemDietaryOptions,
                            opt.key
                          )
                        }
                        className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Item Name
                  </label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Price (LKR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className="block font-extrabold text-slate-800 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3 space-y-2">
                  <label className="block font-extrabold text-slate-800">
                    Item Image (Single Image)
                  </label>
                  {editingItem?.image && !itemImageFile && (
                    <img
                      src={resolveUploadUrl(editingItem.image) || ''}
                      alt="Current item"
                      className="h-20 w-20 object-cover rounded-xl border border-slate-200"
                    />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setItemImageFile(e.target.files?.[0] || null)}
                    className="w-full text-xs"
                  />
                </div>

                {itemType === 'combo' && (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-3 space-y-2">
                    <label className="block font-extrabold text-amber-950">
                      Combo Banner (Single Image)
                    </label>
                    {editingItem?.banner_image && !comboBannerFile && (
                      <img
                        src={resolveUploadUrl(editingItem.banner_image) || ''}
                        alt="Current combo banner"
                        className="h-20 w-full object-cover rounded-xl border border-amber-200"
                      />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setComboBannerFile(e.target.files?.[0] || null)}
                      className="w-full text-xs"
                    />
                  </div>
                )}
              </div>

              {itemType === 'combo' && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-slate-800">
                      Included Dishes in Combo (At least 2 required)
                    </span>
                    <span
                      className={`text-[11px] font-extrabold ${
                        comboComponents.length >= 2 ? 'text-[#0F7626]' : 'text-red-600'
                      }`}
                    >
                      {comboComponents.length} / 2+ selected
                    </span>
                  </div>
                  {singleDishChoices.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      Create at least 2 single dishes first to bundle them into a combo.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {singleDishChoices.map((dish) => {
                        const checked = comboComponents.some(
                          (c) => String(c.component_item_id) === String(dish.id)
                        );
                        return (
                          <button
                            key={dish.id}
                            type="button"
                            onClick={() => {
                              setModalError(null);
                              if (checked) {
                                setComboComponents((prev) =>
                                  prev.filter(
                                    (c) =>
                                      String(c.component_item_id) !== String(dish.id)
                                  )
                                );
                              } else {
                                setComboComponents((prev) => [
                                  ...prev,
                                  { component_item_id: dish.id, quantity: 1 },
                                ]);
                              }
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                              checked
                                ? 'bg-[#0F7626] text-white border-[#0F7626]'
                                : 'bg-white text-slate-700 border-slate-300'
                            }`}
                          >
                            {checked ? '✓ ' : '+ '}
                            {dish.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {addons.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 space-y-2">
                  <span className="block font-extrabold text-slate-800">
                    Related Add-ons ({selectedAddonIds.length} selected)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {addons.map((addon) => {
                      const numId = Number(addon.id);
                      const active = selectedAddonIds.includes(numId);
                      return (
                        <button
                          key={addon.id}
                          type="button"
                          onClick={() =>
                            setSelectedAddonIds((prev) =>
                              active
                                ? prev.filter((id) => id !== numId)
                                : [...prev, numId]
                            )
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                            active
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {active ? '✓ ' : '+ '}
                          {addon.name} (+{formatLkr(addon.price)})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemAvailable}
                  onChange={(e) => setItemAvailable(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#0F7626]"
                />
                <span>Available for ordering / menu display</span>
              </label>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                >
                  {editingItem ? 'Confirm & Update' : 'Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add-on Modal */}
      {addonModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
            <div className="bg-[#0F7626] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {editingAddon ? 'Edit Add-on' : 'Add Menu Add-on'}
              </h3>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setAddonModalOpen(false)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer disabled:opacity-50"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAddonSubmit} className="p-6 space-y-3.5 text-xs">
              <div>
                <label className="block font-extrabold text-slate-800 mb-1">
                  Add-on Name
                </label>
                <input
                  type="text"
                  required
                  value={addonName}
                  onChange={(e) => setAddonName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Group
                  </label>
                  <input
                    type="text"
                    value={addonGroup}
                    onChange={(e) => setAddonGroup(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Price (LKR)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={addonPrice}
                    onChange={(e) => setAddonPrice(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Dietary
                  </label>
                  <select
                    value={addonDietary}
                    onChange={(e) =>
                      setAddonDietary(e.target.value as 'veg' | 'non_veg')
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="veg">Veg</option>
                    <option value="non_veg">Non-Veg</option>
                  </select>
                </div>
                <div>
                  <label className="block font-extrabold text-slate-800 mb-1">
                    Max Qty
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={addonMaxQty}
                    onChange={(e) => setAddonMaxQty(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setAddonModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0F7626] hover:bg-[#0B5A1C] text-white font-extrabold cursor-pointer"
                >
                  {editingAddon ? 'Confirm & Update' : 'Save Add-on'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        config={confirmConfig}
        onClose={() => setConfirmConfig(null)}
        busy={submitting}
      />

      <SubmittingBlurOverlay active={submitting} label={submitLabel} />
    </div>
  );
}