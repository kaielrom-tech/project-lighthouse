import type { SavedGame } from "./types";
import { validateGameDefinition } from "./validate";

const KEY = "project-lighthouse.study-games.v1";

export function loadLocalGames(): SavedGame[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is SavedGame => {
      return Boolean(item && typeof item === "object" && "id" in item);
    });
  } catch {
    return [];
  }
}

export function saveLocalGames(games: SavedGame[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(games.slice(0, 40)));
}

export function upsertLocalGame(game: SavedGame): SavedGame[] {
  const next = [game, ...loadLocalGames().filter((item) => item.id !== game.id)];
  saveLocalGames(next);
  return next;
}

export function sanitizeSavedGame(value: unknown): SavedGame | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const definition = validateGameDefinition(row.definition);
  if (!definition || typeof row.id !== "string") return null;
  return {
    id: row.id,
    title: definition.title,
    gameType: definition.type,
    difficulty: definition.difficulty,
    definition,
    subject: typeof row.subject === "string" ? row.subject : null,
    customCategoryId:
      typeof row.customCategoryId === "string" && row.customCategoryId
        ? row.customCategoryId
        : null,
    score: typeof row.score === "number" ? row.score : 0,
    maxScore: typeof row.maxScore === "number" ? row.maxScore : definition.items.length,
    plays: typeof row.plays === "number" ? row.plays : 0,
    createdAt: typeof row.createdAt === "string" ? row.createdAt : new Date().toISOString(),
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : new Date().toISOString(),
  };
}

/** Clears category associations without deleting games. */
export function clearGameCategory(categoryId: string): SavedGame[] {
  const next = loadLocalGames().map((game) =>
    game.customCategoryId === categoryId
      ? { ...game, customCategoryId: null, updatedAt: new Date().toISOString() }
      : game,
  );
  saveLocalGames(next);
  return next;
}
