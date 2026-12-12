export type CustomCategory = {
  id: string;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
};

export type OrganizationFilter =
  | { kind: "all" }
  | { kind: "subject"; subject: string }
  | { kind: "custom"; categoryId: string };

export const CUSTOM_CATEGORY_COLORS = [
  "#3569D4",
  "#0F766E",
  "#7C3AED",
  "#B45309",
  "#BE123C",
  "#148A91",
  "#64748B",
] as const;

export const CATEGORIES_STORAGE_KEY = "project-lighthouse.categories.v1";

export function createCategoryId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `cat-${crypto.randomUUID()}`;
  }
  return `cat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeCategoryName(value: string): string {
  return value.trim().replace(/\s+/g, " ").slice(0, 40);
}

export function matchesOrganizationFilter(
  filter: OrganizationFilter,
  item: { subject?: string | null; customCategoryId?: string | null },
): boolean {
  if (filter.kind === "all") return true;
  if (filter.kind === "subject") return item.subject === filter.subject;
  if (filter.kind === "custom") {
    return item.customCategoryId === filter.categoryId;
  }
  return true;
}

export function subjectFilterFromOrganization(
  filter: OrganizationFilter,
): "all" | string {
  if (filter.kind === "subject") return filter.subject;
  return "all";
}
