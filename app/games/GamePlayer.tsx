"use client";

import { useEffect, useMemo, useState } from "react";
import type { GameDefinition, GameItem } from "@/lib/games/types";
import { GAME_TYPE_LABELS } from "@/lib/games/types";
import styles from "./games.module.css";

type GamePlayerProps = {
  definition: GameDefinition;
  onComplete: (score: number, maxScore: number) => void;
  onExit: () => void;
};

type Miss = { prompt: string; given: string; answer: string };

function normalize(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function isCorrect(item: GameItem, answer: string) {
  return normalize(answer) === normalize(item.answer) || normalize(answer) === normalize(item.pair);
}

function shuffle<T>(items: T[]): T[] {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

function scramble(value: string, seed: string) {
  const letters = value.replace(/\s+/g, "").split("");
  let hash = 0;
  for (const ch of seed) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  for (let i = letters.length - 1; i > 0; i -= 1) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  return letters.join("") || value;
}

export default function GamePlayer({ definition, onComplete, onExit }: GamePlayerProps) {
  const items = definition.items;
  const playType = definition.type === "custom" ? "adventure" : definition.type;
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [input, setInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedPrompt, setSelectedPrompt] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(definition.timeLimitSeconds);
  const [flipped, setFlipped] = useState<string[]>([]);
  const [memoryMatched, setMemoryMatched] = useState<string[]>([]);
  const [used, setUsed] = useState<string[]>([]);
  const [misses, setMisses] = useState<Miss[]>([]);
  const [done, setDone] = useState(false);
  const [rightOrder, setRightOrder] = useState(items);
  const [memoryCards, setMemoryCards] = useState<Array<{ key: string; pair: string; label: string }>>([]);

  const current = items[index];
  const categories = useMemo(() => [...new Set(items.map((item) => item.category))], [items]);

  useEffect(() => {
    setRightOrder(shuffle(items));
    setMemoryCards(
      shuffle(
        items.flatMap((item) => [
          { key: `${item.id}-a`, pair: item.id, label: item.prompt },
          { key: `${item.id}-b`, pair: item.id, label: item.pair || item.answer },
        ]),
      ),
    );
  }, [items]);

  useEffect(() => {
    if (playType !== "timed" || !definition.timeLimitSeconds || done) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((value) => {
        if (value <= 1) {
          window.clearInterval(timer);
          setDone(true);
          onComplete(score, items.length);
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [definition.timeLimitSeconds, done, items.length, onComplete, playType, score]);

  function finish(nextScore: number) {
    setDone(true);
    onComplete(nextScore, items.length);
  }

  function recordMiss(item: GameItem, given: string) {
    setMisses((currentMisses) => [
      ...currentMisses,
      { prompt: item.prompt, given, answer: item.answer },
    ]);
  }

  function advance(correct: boolean, given: string) {
    if (!current) return;
    const nextScore = score + (correct ? 1 : 0);
    if (!correct) recordMiss(current, given);
    setScore(nextScore);
    setFeedback(correct ? "Correct." : `The answer is ${current.answer}.`);
    window.setTimeout(() => {
      setFeedback(null);
      setInput("");
      if (index + 1 >= items.length) finish(nextScore);
      else setIndex((value) => value + 1);
    }, 650);
  }

  function replay() {
    setIndex(0);
    setScore(0);
    setInput("");
    setFeedback(null);
    setSelectedPrompt(null);
    setMatched([]);
    setSecondsLeft(definition.timeLimitSeconds);
    setFlipped([]);
    setMemoryMatched([]);
    setUsed([]);
    setMisses([]);
    setDone(false);
    setRightOrder(shuffle(items));
  }

  if (done) {
    return (
      <section className={styles.play} aria-live="polite">
        <h2>Results</h2>
        <p className={styles.scoreLine}>
          {score} of {items.length} correct
        </p>
        {misses.length > 0 ? (
          <div className={styles.review}>
            <h3>Review</h3>
            <ul>
              {misses.map((miss, missIndex) => (
                <li key={`${miss.prompt}-${missIndex}`}>
                  <strong>{miss.prompt}</strong>
                  <span>
                    Your answer: {miss.given || "No answer"}. Correct answer: {miss.answer}.
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className={styles.muted}>Every answer was correct.</p>
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={replay}>
            Play again
          </button>
          <button type="button" className={styles.secondary} onClick={onExit}>
            Back to library
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={`${styles.play} ${styles[`play_${playType}`] ?? ""}`} aria-live="polite">
      <div className={styles.playTop}>
        <div>
          <p className={styles.kicker}>{GAME_TYPE_LABELS[definition.type]}</p>
          <h2>{definition.title}</h2>
        </div>
        <button type="button" className={styles.secondary} onClick={onExit}>
          Exit
        </button>
      </div>
      <p className={styles.muted}>{definition.instructions}</p>
      {definition.mechanicNote ? <p className={styles.muted}>{definition.mechanicNote}</p> : null}
      {playType === "timed" ? <p>Time left: {secondsLeft}s</p> : null}
      <p className={styles.progressText}>
        Score {score} · {Math.min(index + 1, items.length)} of {items.length}
      </p>

      {(playType === "matching" || playType === "vocabulary") && (
        <div className={styles.matchBoard}>
          <div className={styles.matchCol}>
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`${styles.tile} ${selectedPrompt === item.id ? styles.tileOn : ""}`}
                disabled={matched.includes(item.id)}
                onClick={() => setSelectedPrompt(item.id)}
              >
                {item.prompt}
              </button>
            ))}
          </div>
          <div className={styles.matchCol}>
            {rightOrder.map((item) => (
              <button
                key={`${item.id}-pair`}
                type="button"
                className={styles.tile}
                disabled={!selectedPrompt || matched.includes(item.id)}
                onClick={() => {
                  const prompt = items.find((entry) => entry.id === selectedPrompt);
                  const correct = Boolean(prompt && prompt.id === item.id);
                  if (correct && prompt) {
                    const nextMatched = [...matched, prompt.id];
                    setMatched(nextMatched);
                    const nextScore = score + 1;
                    setScore(nextScore);
                    setFeedback("Matched.");
                    if (nextMatched.length === items.length) finish(nextScore);
                  } else {
                    if (prompt) recordMiss(prompt, item.pair || item.answer);
                    setFeedback("Not a match. Try another pair.");
                  }
                  setSelectedPrompt(null);
                }}
              >
                {item.pair || item.answer}
              </button>
            ))}
          </div>
        </div>
      )}

      {playType === "memory" && (
        <div className={styles.memoryGrid}>
          {memoryCards.map((card) => {
            const open = flipped.includes(card.key) || memoryMatched.includes(card.pair);
            return (
              <button
                key={card.key}
                type="button"
                className={`${styles.memoryCard} ${open ? styles.memoryOpen : ""}`}
                onClick={() => {
                  if (open || flipped.length === 2) return;
                  const next = [...flipped, card.key];
                  setFlipped(next);
                  if (next.length === 2) {
                    const first = memoryCards.find((entry) => entry.key === next[0]);
                    const second = memoryCards.find((entry) => entry.key === next[1]);
                    if (first && second && first.pair === second.pair && first.key !== second.key) {
                      const matchedPairs = [...memoryMatched, first.pair];
                      setMemoryMatched(matchedPairs);
                      const nextScore = score + 1;
                      setScore(nextScore);
                      setFlipped([]);
                      if (matchedPairs.length === items.length) finish(nextScore);
                    } else {
                      window.setTimeout(() => setFlipped([]), 700);
                    }
                  }
                }}
              >
                <span>{open ? card.label : "Flip"}</span>
              </button>
            );
          })}
        </div>
      )}

      {playType === "category_sort" && current ? (
        <div className={styles.stack}>
          <p className={styles.prompt}>{current.prompt}</p>
          <div className={styles.choiceRow}>
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className={styles.tile}
                onClick={() => advance(normalize(category) === normalize(current.category), category)}
              >
                {category}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {playType === "jeopardy" ? (
        <div className={styles.stack}>
          <div className={styles.jeopardy}>
            {categories.map((category) => (
              <div key={category} className={styles.jeopardyCol}>
                <strong>{category}</strong>
                {items
                  .filter((item) => item.category === category)
                  .map((item, itemIndex) => (
                    <button
                      key={item.id}
                      type="button"
                      className={styles.jeopardyCell}
                      disabled={used.includes(item.id)}
                      onClick={() => setIndex(items.findIndex((entry) => entry.id === item.id))}
                    >
                      {(itemIndex + 1) * 100}
                    </button>
                  ))}
              </div>
            ))}
          </div>
          {current && !used.includes(current.id) ? (
            <div className={styles.stack}>
              <p className={styles.prompt}>{current.prompt}</p>
              <input
                className={styles.input}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    const correct = isCorrect(current, input);
                    if (!correct) recordMiss(current, input);
                    const nextScore = score + (correct ? 1 : 0);
                    const nextUsed = [...used, current.id];
                    setUsed(nextUsed);
                    setScore(nextScore);
                    setFeedback(correct ? "Correct." : `The answer is ${current.answer}.`);
                    setInput("");
                    if (nextUsed.length === items.length) finish(nextScore);
                  }
                }}
                aria-label="Your answer"
              />
              <button
                type="button"
                className={styles.button}
                onClick={() => {
                  const correct = isCorrect(current, input);
                  if (!correct) recordMiss(current, input);
                  const nextScore = score + (correct ? 1 : 0);
                  const nextUsed = [...used, current.id];
                  setUsed(nextUsed);
                  setScore(nextScore);
                  setFeedback(correct ? "Correct." : `The answer is ${current.answer}.`);
                  setInput("");
                  if (nextUsed.length === items.length) finish(nextScore);
                }}
              >
                Check
              </button>
            </div>
          ) : (
            <p className={styles.muted}>Choose a point value to reveal a clue.</p>
          )}
        </div>
      ) : null}

      {(playType === "treasure" || playType === "adventure") && current ? (
        <div className={styles.stack}>
          <p className={styles.kicker}>
            {playType === "treasure" ? `Clue ${index + 1}` : `Room ${index + 1}`}
          </p>
          <p className={styles.prompt}>{current.prompt}</p>
          <AnswerBox
            item={current}
            input={input}
            setInput={setInput}
            onAnswer={(value) => advance(isCorrect(current, value), value)}
          />
        </div>
      ) : null}

      {playType === "word_puzzle" && current ? (
        <div className={styles.stack}>
          <p className={styles.prompt}>{current.prompt}</p>
          <p className={styles.scramble} aria-label="Scrambled letters">
            {scramble(current.answer, current.id).toUpperCase()}
          </p>
          <AnswerBox
            item={current}
            input={input}
            setInput={setInput}
            typed
            onAnswer={(value) => advance(isCorrect(current, value), value)}
          />
        </div>
      ) : null}

      {(playType === "trivia" || playType === "timed" || playType === "fill_blank") && current ? (
        <div className={styles.stack}>
          <p className={styles.prompt}>{current.prompt}</p>
          <AnswerBox
            item={current}
            input={input}
            setInput={setInput}
            typed={playType === "fill_blank" || current.choices.length === 0}
            onAnswer={(value) => advance(isCorrect(current, value), value)}
          />
        </div>
      ) : null}

      {feedback ? <p className={styles.feedback}>{feedback}</p> : null}
    </section>
  );
}

function AnswerBox({
  item,
  input,
  setInput,
  onAnswer,
  typed = false,
}: {
  item: GameItem;
  input: string;
  setInput: (value: string) => void;
  onAnswer: (value: string) => void;
  typed?: boolean;
}) {
  if (!typed && item.choices.length > 0) {
    return (
      <div className={styles.choiceRow}>
        {item.choices.map((choice) => (
          <button key={choice} type="button" className={styles.tile} onClick={() => onAnswer(choice)}>
            {choice}
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className={styles.answerRow}>
      <input
        className={styles.input}
        value={input}
        onChange={(event) => setInput(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onAnswer(input);
        }}
        aria-label="Your answer"
      />
      <button type="button" className={styles.button} onClick={() => onAnswer(input)}>
        Check
      </button>
    </div>
  );
}
