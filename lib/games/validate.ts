import {
  isGameType,
  type GameDefinition,
  type GameDifficulty,
  type GameItem,
  type GameType,
} from "./types";

function text(value: unknown, fallback = "", max = 240): string {
  if (typeof value !== "string") return fallback;
  return value.replace(/[<>]/g, "").trim().slice(0, max);
}

function asDifficulty(value: unknown): GameDifficulty {
  return value === "easy" || value === "hard" ? value : "medium";
}

function firstString(row: Record<string, unknown>, keys: string[], max: number): string {
  for (const key of keys) {
    const value = text(row[key], "", max);
    if (value) return value;
  }
  return "";
}

export function validateGameDefinition(input: unknown): GameDefinition | null {
  if (!input || typeof input !== "object") return null;
  const raw = input as Record<string, unknown>;
  const type: GameType = isGameType(raw.type) ? raw.type : "trivia";
  const itemsRaw = Array.isArray(raw.items)
    ? raw.items
    : Array.isArray(raw.questions)
      ? raw.questions
      : Array.isArray(raw.pairs)
        ? raw.pairs
        : [];
  const items: GameItem[] = [];

  for (const item of itemsRaw.slice(0, 24)) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const prompt = firstString(row, ["prompt", "question", "term", "front", "clue"], 280);
    const answer = firstString(row, ["answer", "definition", "back", "pair", "correctAnswer"], 180);
    if (!prompt || !answer) continue;
    const choices = Array.isArray(row.choices)
      ? row.choices
          .filter((choice): choice is string => typeof choice === "string")
          .map((choice) => text(choice, "", 120))
          .filter(Boolean)
          .slice(0, 6)
      : [];
    if (choices.length > 0 && !choices.some((choice) => choice.toLowerCase() === answer.toLowerCase())) {
      choices.unshift(answer);
    }
    items.push({
      id: text(row.id, `item-${items.length + 1}`, 60) || `item-${items.length + 1}`,
      prompt,
      answer,
      choices: choices.slice(0, 6),
      category: text(row.category, "General", 60) || "General",
      pair: text(row.pair, answer, 180) || answer,
    });
  }

  if (items.length === 0) return null;

  const timed = type === "timed";
  const timeLimit =
    timed && typeof raw.timeLimitSeconds === "number" && Number.isFinite(raw.timeLimitSeconds)
      ? Math.max(20, Math.min(600, Math.round(raw.timeLimitSeconds)))
      : timed
        ? 90
        : 0;

  return {
    type,
    title: text(raw.title, "Study Game", 80) || "Study Game",
    instructions:
      text(raw.instructions, "Play through the activity and check your answers.", 280) ||
      "Play through the activity and check your answers.",
    difficulty: asDifficulty(raw.difficulty),
    timeLimitSeconds: timeLimit,
    items,
    mechanicNote: text(raw.mechanicNote, "", 180) || undefined,
  };
}

export function gameFromStudyMaterial(options: {
  title: string;
  type: GameType;
  difficulty: GameDifficulty;
  pairs: Array<{ prompt: string; answer: string; category?: string }>;
}): GameDefinition | null {
  const playType = options.type === "custom" ? "adventure" : options.type;
  return validateGameDefinition({
    type: playType,
    title: options.title,
    difficulty: options.difficulty,
    instructions: "Answer from the material. This game uses Lighthouse's built-in player.",
    mechanicNote:
      options.type === "custom"
        ? "Custom games use trusted mechanics such as rooms, clues, matching, and questions."
        : undefined,
    items: options.pairs.map((pair, index) => ({
      id: `item-${index + 1}`,
      prompt: pair.prompt,
      answer: pair.answer,
      pair: pair.answer,
      category: pair.category ?? "General",
      choices: [],
    })),
  });
}
