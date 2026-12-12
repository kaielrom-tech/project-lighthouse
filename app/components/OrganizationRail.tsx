"use client";

import { useEffect, useState } from "react";
import {
  createCustomCategory,
  deleteCustomCategory,
  loadCustomCategories,
  renameCustomCategory,
  updateCustomCategoryColor,
} from "@/lib/categories/storage";
import {
  CUSTOM_CATEGORY_COLORS,
  type CustomCategory,
  type OrganizationFilter,
} from "@/lib/categories/types";
import type { Subject } from "@/app/study/types";
import { SubjectIcon, type SubjectFilter } from "./SubjectNav";
import styles from "./OrganizationRail.module.css";

const SUBJECTS: { value: SubjectFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "math", label: "Math" },
  { value: "reading", label: "Reading" },
  { value: "writing", label: "Writing" },
  { value: "science", label: "Science" },
  { value: "history", label: "History" },
  { value: "general", label: "General" },
];

type OrganizationRailProps = {
  filter: OrganizationFilter;
  onFilterChange: (filter: OrganizationFilter) => void;
  /** When selecting a subject folder, also update the tutor subject for new work. */
  onSubjectSelect?: (subject: Subject) => void;
  compact?: boolean;
  disabled?: boolean;
  showManage?: boolean;
};

function filterEquals(a: OrganizationFilter, b: OrganizationFilter): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "all") return true;
  if (a.kind === "subject" && b.kind === "subject") return a.subject === b.subject;
  if (a.kind === "custom" && b.kind === "custom") return a.categoryId === b.categoryId;
  return false;
}

export default function OrganizationRail({
  filter,
  onFilterChange,
  onSubjectSelect,
  compact = false,
  disabled = false,
  showManage = true,
}: OrganizationRailProps) {
  const [categories, setCategories] = useState<CustomCategory[]>([]);
  const [managing, setManaging] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [draftColor, setDraftColor] = useState<string>(CUSTOM_CATEGORY_COLORS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    function refresh() {
      setCategories(loadCustomCategories());
    }
    refresh();
    window.addEventListener("lighthouse-categories", refresh);
    return () => window.removeEventListener("lighthouse-categories", refresh);
  }, []);

  function selectSubject(value: SubjectFilter) {
    if (value === "all") {
      onFilterChange({ kind: "all" });
      return;
    }
    onFilterChange({ kind: "subject", subject: value });
    onSubjectSelect?.(value);
  }

  function createCategory() {
    const created = createCustomCategory(draftName, draftColor);
    if (!created) {
      setMessage("Enter a unique category name.");
      return;
    }
    setDraftName("");
    setMessage(`Created “${created.name}”. Contents are not deleted when a category is removed.`);
    setCategories(loadCustomCategories());
  }

  function saveRename(id: string) {
    const updated = renameCustomCategory(id, editName);
    if (!updated) {
      setMessage("Could not rename. Use a unique non-empty name.");
      return;
    }
    setEditingId(null);
    setCategories(loadCustomCategories());
  }

  function removeCategory(id: string) {
    const target = categories.find((item) => item.id === id);
    if (!target) return;
    if (
      !window.confirm(
        `Remove category “${target.name}”? Learning materials stay; they just become uncategorized.`,
      )
    ) {
      return;
    }
    deleteCustomCategory(id);
    if (filter.kind === "custom" && filter.categoryId === id) {
      onFilterChange({ kind: "all" });
    }
    window.dispatchEvent(
      new CustomEvent("lighthouse-category-deleted", { detail: { id } }),
    );
    setCategories(loadCustomCategories());
    setMessage(`Removed “${target.name}”. Materials were kept.`);
  }

  return (
    <aside className={`${styles.rail} ${compact ? styles.compact : ""}`} aria-label="Organization">
      <div className={styles.section}>
        <p className={styles.sectionLabel}>Subjects</p>
        <div className={styles.list} role="group" aria-label="Subject folders">
          {SUBJECTS.map((item) => {
            const active =
              item.value === "all"
                ? filter.kind === "all"
                : filter.kind === "subject" && filter.subject === item.value;
            return (
              <button
                key={item.value}
                type="button"
                className={`${styles.item} ${active ? styles.itemActive : ""}`}
                data-subject={item.value}
                aria-pressed={active}
                disabled={disabled}
                onClick={() => selectSubject(item.value)}
              >
                <SubjectIcon subject={item.value} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <p className={styles.sectionLabel}>My categories</p>
          {showManage ? (
            <button
              type="button"
              className={styles.ghost}
              onClick={() => setManaging((open) => !open)}
            >
              {managing ? "Done" : "Manage"}
            </button>
          ) : null}
        </div>
        <div className={styles.list} role="group" aria-label="Custom categories">
          {categories.length === 0 ? (
            <p className={styles.empty}>Optional folders for projects or units.</p>
          ) : (
            categories.map((category) => {
              const active = filterEquals(filter, {
                kind: "custom",
                categoryId: category.id,
              });
              return (
                <div key={category.id} className={styles.customRow}>
                  {editingId === category.id ? (
                    <div className={styles.editRow}>
                      <input
                        className={styles.input}
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        aria-label="Rename category"
                      />
                      <button type="button" className={styles.ghost} onClick={() => saveRename(category.id)}>
                        Save
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={`${styles.item} ${active ? styles.itemActive : ""}`}
                      style={{ ["--category-color" as string]: category.color }}
                      aria-pressed={active}
                      disabled={disabled}
                      onClick={() =>
                        onFilterChange({ kind: "custom", categoryId: category.id })
                      }
                    >
                      <span className={styles.dot} aria-hidden="true" />
                      <span>{category.name}</span>
                    </button>
                  )}
                  {managing ? (
                    <div className={styles.manageActions}>
                      <button
                        type="button"
                        className={styles.ghost}
                        onClick={() => {
                          setEditingId(category.id);
                          setEditName(category.name);
                        }}
                      >
                        Rename
                      </button>
                      <select
                        className={styles.colorSelect}
                        aria-label={`Color for ${category.name}`}
                        value={category.color}
                        onChange={(event) => {
                          updateCustomCategoryColor(category.id, event.target.value);
                          setCategories(loadCustomCategories());
                        }}
                      >
                        {CUSTOM_CATEGORY_COLORS.map((color) => (
                          <option key={color} value={color}>
                            {color}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className={styles.danger}
                        onClick={() => removeCategory(category.id)}
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
        {managing ? (
          <div className={styles.createBox}>
            <input
              className={styles.input}
              value={draftName}
              onChange={(event) => setDraftName(event.target.value)}
              placeholder="New category name"
              aria-label="New category name"
            />
            <div className={styles.colorRow} role="group" aria-label="Category color">
              {CUSTOM_CATEGORY_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`${styles.swatch} ${draftColor === color ? styles.swatchOn : ""}`}
                  style={{ background: color }}
                  aria-label={`Use color ${color}`}
                  aria-pressed={draftColor === color}
                  onClick={() => setDraftColor(color)}
                />
              ))}
            </div>
            <button type="button" className={styles.primary} onClick={createCategory}>
              Add category
            </button>
          </div>
        ) : null}
        {message ? (
          <p className={styles.message} role="status">
            {message}
          </p>
        ) : null}
      </div>
    </aside>
  );
}

export function organizationToSubjectFilter(filter: OrganizationFilter): SubjectFilter {
  if (filter.kind === "subject") return filter.subject as SubjectFilter;
  return "all";
}
