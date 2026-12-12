"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  GAME_TYPES,
  GAME_TYPE_LABELS,
  type GameDifficulty,
  type GameType,
  type SavedGame,
} from "@/lib/games/types";
import { validateGameDefinition } from "@/lib/games/validate";
import {
  clearGameCategory,
  loadLocalGames,
  upsertLocalGame,
} from "@/lib/games/storage";
import { loadStudySets } from "@/app/study/storage";
import type { StudySet, Subject } from "@/app/study/types";
import { awardPetXp } from "@/lib/pets/client";
import MultiFileDropzone, { type PendingUpload } from "@/app/components/MultiFileDropzone";
import OrganizationRail from "@/app/components/OrganizationRail";
import {
  matchesOrganizationFilter,
  type OrganizationFilter,
} from "@/lib/categories/types";
import GamePlayer from "./GamePlayer";
import styles from "./games.module.css";

type StudyGamesProps = {
  orgFilter?: OrganizationFilter;
  onOrgFilterChange?: (filter: OrganizationFilter) => void;
};

function createId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `game-${Date.now()}`;
}

const LIBRARY_TYPES: GameType[] = GAME_TYPES.filter((type) => type !== "custom");

const TYPE_HINTS: Record<GameType, string> = {
  matching: "Pair each term with its meaning.",
  trivia: "Choose the answer that fits.",
  jeopardy: "Pick a category and point value.",
  vocabulary: "Match words to definitions.",
  timed: "Answer before the clock runs out.",
  memory: "Flip cards and find the pairs.",
  fill_blank: "Complete the missing word.",
  category_sort: "Place each item in its group.",
  treasure: "Follow clues to the next find.",
  word_puzzle: "Unscramble the key term.",
  adventure: "Move through rooms with answers.",
  custom: "Describe the game you want.",
};

export default function StudyGames({
  orgFilter: controlledFilter,
  onOrgFilterChange,
}: StudyGamesProps = {}) {
  const [games, setGames] = useState<SavedGame[]>([]);
  const [title, setTitle] = useState("Study Game");
  const [type, setType] = useState<GameType>("trivia");
  const [difficulty, setDifficulty] = useState<GameDifficulty>("medium");
  const [source, setSource] = useState("");
  const [instructions, setInstructions] = useState("");
  const [setId, setSetId] = useState("");
  const [files, setFiles] = useState<PendingUpload[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState<SavedGame | null>(null);
  const [studySets, setStudySets] = useState<StudySet[]>([]);
  const [creating, setCreating] = useState(false);
  const [step, setStep] = useState(1);
  const [assigned, setAssigned] = useState<Array<{ id: string; title: string }>>([]);
  const [localFilter, setLocalFilter] = useState<OrganizationFilter>({ kind: "all" });
  const generatingRef = useRef(false);
  const orgFilter = controlledFilter ?? localFilter;
  const setOrgFilter = onOrgFilterChange ?? setLocalFilter;

  useEffect(() => {
    const local = loadLocalGames();
    setGames(local);
    setStudySets(loadStudySets());
    void fetch("/api/games")
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { games?: SavedGame[]; persisted?: boolean } | null) => {
        if (payload?.persisted && Array.isArray(payload.games) && payload.games.length > 0) {
          setGames(payload.games);
        }
      })
      .catch(() => undefined);
    void fetch("/api/dashboard")
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { assignments?: Array<{ id: string; title: string }> } | null) => {
        if (payload?.assignments) setAssigned(payload.assignments.slice(0, 6));
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    function onCategoryDeleted(event: Event) {
      const id = (event as CustomEvent<{ id?: string }>).detail?.id;
      if (!id) return;
      setGames(clearGameCategory(id));
      if (orgFilter.kind === "custom" && orgFilter.categoryId === id) {
        setOrgFilter({ kind: "all" });
      }
    }
    window.addEventListener("lighthouse-category-deleted", onCategoryDeleted);
    return () =>
      window.removeEventListener("lighthouse-category-deleted", onCategoryDeleted);
  }, [orgFilter, setOrgFilter]);

  function startCreate(nextType?: GameType) {
    if (nextType) setType(nextType);
    setCreating(true);
    setStep(1);
    setError(null);
    setWarning(null);
  }

  async function generate() {
    if (generatingRef.current) return;
    generatingRef.current = true;
    setBusy(true);
    setError(null);
    setWarning(null);
    const selected = studySets.find((set) => set.id === setId);
    const material = [
      source,
      selected
        ? [
            selected.title,
            ...selected.vocabulary.map((item) => `${item.term}: ${item.definition}`),
            ...selected.keyDefinitions.map((item) => `${item.term}: ${item.definition}`),
            ...selected.flashcards.map((item) => `${item.front}: ${item.back}`),
            ...selected.quizQuestions.map((item) => `${item.question} ${item.correctAnswer}`),
          ].join("\n")
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    try {
      const form = new FormData();
      form.set("title", title);
      form.set("type", type);
      form.set("difficulty", difficulty);
      form.set("source", material);
      form.set("instructions", instructions);
      for (const file of files) form.append("attachment", file.file, file.name);

      const response = await fetch("/api/games/generate", {
        method: "POST",
        body: form,
      });
      const payload = (await response.json().catch(() => null)) as {
        definition?: unknown;
        error?: string;
        warning?: string;
        stage?: string;
      } | null;
      if (!response.ok || !payload) {
        setError(payload?.error ?? `Game creation failed (${response.status}).`);
        setBusy(false);
        generatingRef.current = false;
        return;
      }
      const definition = validateGameDefinition(payload.definition);
      if (!definition) {
        setError("The generated game could not be verified. Try again with clearer material.");
        setBusy(false);
        generatingRef.current = false;
        return;
      }
      if (payload.warning) setWarning(payload.warning);
      const selectedSubject = selected?.subject ?? null;
      const saved: SavedGame = {
        id: createId(),
        title: definition.title,
        gameType: definition.type,
        difficulty: definition.difficulty,
        definition,
        subject:
          orgFilter.kind === "subject"
            ? orgFilter.subject
            : selectedSubject,
        customCategoryId:
          orgFilter.kind === "custom" ? orgFilter.categoryId : null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        lastPlayedAt: new Date().toISOString(),
      };
      const persist = await fetch("/api/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ definition }),
      });
      if (persist.ok) {
        const created = (await persist.json()) as { game?: { id: string } };
        if (created.game?.id) saved.id = created.game.id;
      }
      setGames(upsertLocalGame(saved));
      setPlaying(saved);
      setCreating(false);
    } catch {
      setError("The game request did not finish. Check your connection and try again.");
    }
    setBusy(false);
    generatingRef.current = false;
  }

  const filteredGames = useMemo(
    () => games.filter((game) => matchesOrganizationFilter(orgFilter, game)),
    [games, orgFilter],
  );

  const recent = useMemo(
    () =>
      [...filteredGames]
        .sort((a, b) =>
          (b.lastPlayedAt ?? b.updatedAt).localeCompare(a.lastPlayedAt ?? a.updatedAt),
        )
        .slice(0, 4),
    [filteredGames],
  );

  if (playing) {
    return (
      <div className={styles.page}>
        <GamePlayer
          definition={playing.definition}
          onExit={() => setPlaying(null)}
          onComplete={(score, maxScore) => {
            const next = {
              ...playing,
              score,
              maxScore,
              plays: (playing.plays ?? 0) + 1,
              lastPlayedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            setGames(upsertLocalGame(next));
            void fetch(`/api/games/${playing.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ score, maxScore }),
            });
            void awardPetXp("game", 10);
          }}
        />
      </div>
    );
  }

  if (creating) {
    return (
      <div className={styles.page}>
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.title}>Create a game</h1>
            <p className={styles.lead}>Choose material, pick a game, then play.</p>
          </div>
          <button type="button" className={styles.secondary} onClick={() => setCreating(false)}>
            Back to library
          </button>
        </div>
        <ol className={styles.steps}>
          <li className={step === 1 ? styles.stepOn : ""}>Material</li>
          <li className={step === 2 ? styles.stepOn : ""}>Game</li>
          <li className={step === 3 ? styles.stepOn : ""}>Play</li>
        </ol>

        {step === 1 ? (
          <section className={styles.panel}>
            <label className={styles.field}>
              Topic, notes, or vocabulary
              <textarea
                className={styles.textarea}
                rows={5}
                value={source}
                onChange={(event) => setSource(event.target.value)}
                placeholder="Paste notes, a topic, or a vocabulary list"
              />
            </label>
            <label className={styles.field}>
              Study set
              <select className={styles.select} value={setId} onChange={(event) => setSetId(event.target.value)}>
                <option value="">None</option>
                {studySets.map((set) => (
                  <option key={set.id} value={set.id}>
                    {set.title}
                  </option>
                ))}
              </select>
            </label>
            <MultiFileDropzone files={files} onChange={setFiles} compact busy={busy} />
            <button type="button" className={styles.button} onClick={() => setStep(2)}>
              Continue
            </button>
          </section>
        ) : null}

        {step === 2 ? (
          <section className={styles.panel}>
            <label className={styles.field}>
              Title
              <input className={styles.input} value={title} onChange={(event) => setTitle(event.target.value)} />
            </label>
            <div className={styles.typeGrid}>
              {LIBRARY_TYPES.map((item) => (
                <button
                  key={item}
                  type="button"
                  className={`${styles.typeChoice} ${type === item ? styles.typeChoiceOn : ""}`}
                  aria-pressed={type === item}
                  onClick={() => setType(item)}
                >
                  <strong>{GAME_TYPE_LABELS[item]}</strong>
                  <span>{TYPE_HINTS[item]}</span>
                </button>
              ))}
              <button
                type="button"
                className={`${styles.typeChoice} ${type === "custom" ? styles.typeChoiceOn : ""}`}
                aria-pressed={type === "custom"}
                onClick={() => setType("custom")}
              >
                <strong>Custom game</strong>
                <span>{TYPE_HINTS.custom}</span>
              </button>
            </div>
            <label className={styles.field}>
              Difficulty
              <select
                className={styles.select}
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value as GameDifficulty)}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
            <label className={styles.field}>
              Custom instructions
              <input
                className={styles.input}
                value={instructions}
                onChange={(event) => setInstructions(event.target.value)}
                placeholder="Optional. Describe the game you want to play."
              />
            </label>
            <p className={styles.muted}>
              Custom games can use questions, matching, rooms, clues, and sorting. They do not run generated code.
            </p>
            <div className={styles.actions}>
              <button type="button" className={styles.secondary} onClick={() => setStep(1)}>
                Back
              </button>
              <button type="button" className={styles.button} onClick={() => setStep(3)}>
                Continue
              </button>
            </div>
          </section>
        ) : null}

        {step === 3 ? (
          <section className={styles.panel}>
            <p>
              {title} · {GAME_TYPE_LABELS[type]} · {difficulty}
            </p>
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
            {warning ? <p className={styles.muted}>{warning}</p> : null}
            <div className={styles.actions}>
              <button type="button" className={styles.secondary} onClick={() => setStep(2)} disabled={busy}>
                Back
              </button>
              <button type="button" className={styles.button} disabled={busy} onClick={() => void generate()}>
                {busy ? "Creating…" : error ? "Try again" : "Generate game"}
              </button>
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Game library</h1>
          <p className={styles.lead}>Play a saved game or create one from your material.</p>
        </div>
        <button type="button" className={styles.button} onClick={() => startCreate()}>
          Create game
        </button>
      </div>

      <div className={styles.orgLayout}>
        <OrganizationRail
          filter={orgFilter}
          onFilterChange={setOrgFilter}
          onSubjectSelect={(subject) =>
            setOrgFilter({ kind: "subject", subject: subject as Subject })
          }
          compact
        />
        <div className={styles.orgMain}>
          <section>
            <h2 className={styles.sectionTitle}>Game types</h2>
            <div className={styles.typeGrid}>
              {LIBRARY_TYPES.map((item) => (
                <button key={item} type="button" className={styles.typeChoice} onClick={() => startCreate(item)}>
                  <strong>{GAME_TYPE_LABELS[item]}</strong>
                  <span>{TYPE_HINTS[item]}</span>
                </button>
              ))}
            </div>
          </section>

          {recent.length > 0 ? (
            <section>
              <h2 className={styles.sectionTitle}>Recently played</h2>
              <ul className={styles.library}>
                {recent.map((game) => (
                  <li key={`recent-${game.id}`}>
                    <button type="button" className={styles.libraryItem} onClick={() => setPlaying(game)}>
                      <strong>{game.title}</strong>
                      <span>
                        {GAME_TYPE_LABELS[game.gameType] ?? game.gameType}
                        {typeof game.score === "number" ? ` · ${game.score}/${game.maxScore ?? "?"}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section>
            <h2 className={styles.sectionTitle}>Saved games</h2>
            {filteredGames.length === 0 ? (
              <p className={styles.muted}>
                {games.length === 0
                  ? "No saved games yet."
                  : "No games in this folder yet."}
              </p>
            ) : null}
            <ul className={styles.library}>
              {filteredGames.map((game) => (
                <li key={game.id}>
                  <button type="button" className={styles.libraryItem} onClick={() => setPlaying(game)}>
                    <strong>{game.title}</strong>
                    <span>
                      {GAME_TYPE_LABELS[game.gameType] ?? game.gameType} · {game.difficulty}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className={styles.sectionTitle}>Classroom assignments</h2>
            {assigned.length === 0 ? (
              <p className={styles.muted}>Assigned games appear here when you are signed in and have classroom work.</p>
            ) : (
              <ul className={styles.library}>
                {assigned.map((item) => (
                  <li key={item.id}>{item.title}</li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
