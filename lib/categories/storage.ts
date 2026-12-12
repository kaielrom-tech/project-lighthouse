import {
  CATEGORIES_STORAGE_KEY,
  CUSTOM_CATEGORY_COLORS,
  createCategoryId,
  normalizeCategoryName,
  type CustomCategory,
} from "./types";

function isCategory(value: unknown): value is CustomCategory {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.name === "string" &&
    typeof row.color === "string" &&
    typeof row.createdAt === "string" &&
    typeof row.updatedAt === "string"
  );
}

export function loadCustomCategories(): CustomCategory[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CATEGORIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isCategory).slice(0, 40);
  } catch {
    return [];
  }
}

export function saveCustomCategories(categories: CustomCategory[]): CustomCategory[] {
  const next = categories.slice(0, 40);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(CATEGORIES_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("lighthouse-categories"));
  }
  return next;
}

export function createCustomCategory(name: string, color?: string): CustomCategory | null {
  const cleaned = normalizeCategoryName(name);
  if (!cleaned) return null;
  const existing = loadCustomCategories();
  if (existing.some((item) => item.name.toLowerCase() === cleaned.toLowerCase())) {
    return null;
  }
  const now = new Date().toISOString();
  const category: CustomCategory = {
    id: createCategoryId(),
    name: cleaned,
    color: color && CUSTOM_CATEGORY_COLORS.includes(color as (typeof CUSTOM_CATEGORY_COLORS)[number])
      ? color
      : CUSTOM_CATEGORY_COLORS[existing.length % CUSTOM_CATEGORY_COLORS.length],
    createdAt: now,
    updatedAt: now,
  };
  saveCustomCategories([...existing, category]);
  return category;
}

export function renameCustomCategory(id: string, name: string): CustomCategory | null {
  const cleaned = normalizeCategoryName(name);
  if (!cleaned) return null;
  const existing = loadCustomCategories();
  if (
    existing.some(
      (item) => item.id !== id && item.name.toLowerCase() === cleaned.toLowerCase(),
    )
  ) {
    return null;
  }
  let updated: CustomCategory | null = null;
  const next = existing.map((item) => {
    if (item.id !== id) return item;
    updated = {
      ...item,
      name: cleaned,
      updatedAt: new Date().toISOString(),
    };
    return updated;
  });
  if (!updated) return null;
  saveCustomCategories(next);
  return updated;
}

export function updateCustomCategoryColor(id: string, color: string): CustomCategory | null {
  if (!CUSTOM_CATEGORY_COLORS.includes(color as (typeof CUSTOM_CATEGORY_COLORS)[number])) {
    return null;
  }
  let updated: CustomCategory | null = null;
  const next = loadCustomCategories().map((item) => {
    if (item.id !== id) return item;
    updated = { ...item, color, updatedAt: new Date().toISOString() };
    return updated;
  });
  if (!updated) return null;
  saveCustomCategories(next);
  return updated;
}

/** Deletes the category record only. Callers must clear associations without deleting content. */
export function deleteCustomCategory(id: string): boolean {
  const existing = loadCustomCategories();
  const next = existing.filter((item) => item.id !== id);
  if (next.length === existing.length) return false;
  saveCustomCategories(next);
  return true;
}
