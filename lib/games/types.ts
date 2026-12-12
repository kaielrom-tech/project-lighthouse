export const GAME_TYPES = [
  "matching",
  "trivia",
  "jeopardy",
  "vocabulary",
  "timed",
  "memory",
  "fill_blank",
  "category_sort",
  "treasure",
  "word_puzzle",
  "adventure",
  "custom",
] as const;

export type GameType = (typeof GAME_TYPES)[number];
export type GameDifficulty = "easy" | "medium" | "hard";

export type GameItem = {
  id: string;
  prompt: string;
  answer: string;
  choices: string[];
  category: string;
  pair: string;
};

export type GameDefinition = {
  type: GameType;
  title: string;
  instructions: string;
  difficulty: GameDifficulty;
  timeLimitSeconds: number;
  items: GameItem[];
  mechanicNote?: string;
};

export type SavedGame = {
  id: string;
  title: string;
  gameType: GameType;
  difficulty: GameDifficulty;
  definition: GameDefinition;
  /** Optional subject folder for library filtering. */
  subject?: string | null;
  /** Optional user category. Cleared when the category is deleted; content remains. */
  customCategoryId?: string | null;
  score?: number;
  maxScore?: number;
  plays?: number;
  lastPlayedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export function isGameType(value: unknown): value is GameType {
  return typeof value === "string" && (GAME_TYPES as readonly string[]).includes(value);
}

export const GAME_TYPE_LABELS: Record<GameType, string> = {
  matching: "Matching",
  trivia: "Trivia",
  jeopardy: "Jeopardy",
  vocabulary: "Vocabulary match",
  timed: "Timed challenge",
  memory: "Memory match",
  fill_blank: "Fill in the blank",
  category_sort: "Sorting",
  treasure: "Treasure hunt",
  word_puzzle: "Word puzzle",
  adventure: "Learning adventure",
  custom: "Custom game",
};
