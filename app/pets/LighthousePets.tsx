"use client";

import { useEffect, useMemo, useState } from "react";
import PetArt, {
  PET_LABELS,
  PET_SPECIES,
  growthStage,
  type PetSpecies,
} from "./PetArt";
import styles from "./pets.module.css";

const STORAGE_KEY = "project-lighthouse.pet.v1";
const AQUATIC = new Set(["penguin", "turtle", "otter", "axolotl", "frog"]);
const PLACES = ["bedroom", "forest", "beach", "garden", "snow", "aquarium", "fantasy"];
const ACCESSORIES = ["none", "scarf", "glasses", "hat", "badge"];

type PetRecord = {
  adopted: boolean;
  species: PetSpecies;
  name: string;
  xp: number;
  level: number;
  accessory: string;
  environment: string;
  hunger: number;
  happiness: number;
  cleanliness: number;
  energy: number;
  mood: string;
  inventory: string[];
  lastCareAt: number;
};

const EMPTY: PetRecord = {
  adopted: false,
  species: "fox",
  name: "",
  xp: 0,
  level: 1,
  accessory: "none",
  environment: "bedroom",
  hunger: 72,
  happiness: 78,
  cleanliness: 80,
  energy: 80,
  mood: "idle",
  inventory: ["kibble", "ball"],
  lastCareAt: Date.now(),
};

function isSpecies(value: string): value is PetSpecies {
  return (PET_SPECIES as readonly string[]).includes(value);
}

function settle(pet: PetRecord): PetRecord {
  const hours = Math.max(0, (Date.now() - (pet.lastCareAt || Date.now())) / 3_600_000);
  return {
    ...pet,
    hunger: Math.max(40, pet.hunger - Math.min(hours, 6) * 1.5),
    happiness: Math.max(60, pet.happiness - Math.min(hours, 4)),
    lastCareAt: Date.now(),
    mood: pet.mood === "sleeping" ? "sleeping" : "idle",
  };
}

function readLocal(): PetRecord | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PetRecord> & { species?: string };
    const species = parsed.species && isSpecies(parsed.species)
      ? parsed.species
      : parsed.species === "red panda"
        ? "red-panda"
        : "owl";
    const adopted =
      parsed.adopted === true ||
      (parsed.adopted !== false && Boolean(parsed.name) && Boolean(parsed.species));
    const legacyPlace: Record<string, string> = {
      study: "bedroom",
      library: "bedroom",
      night: "fantasy",
    };
    const environment = legacyPlace[parsed.environment ?? ""] ?? parsed.environment ?? "bedroom";
    return settle({
      ...EMPTY,
      ...parsed,
      species,
      adopted,
      environment,
      name: parsed.name || (adopted ? "Lumen" : ""),
      hunger: parsed.hunger ?? 72,
      happiness: parsed.happiness ?? 78,
    });
  } catch {
    return null;
  }
}

function writeLocal(pet: PetRecord) {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ ...pet, level: Math.max(1, Math.floor(pet.xp / 40) + 1) }),
  );
}

function persist(pet: PetRecord) {
  writeLocal(pet);
  void fetch("/api/pets", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(pet),
  }).catch(() => undefined);
}

const STAGE_LABEL = {
  baby: "Baby",
  young: "Young",
  adult: "Adult",
  special: "Fully grown",
};

export default function LighthousePets() {
  const [pet, setPet] = useState<PetRecord>(EMPTY);
  const [ready, setReady] = useState(false);
  const [choice, setChoice] = useState<PetSpecies>("fox");
  const [draftName, setDraftName] = useState("");
  const [note, setNote] = useState("Pick a companion, then give them a name.");
  const [game, setGame] = useState<"none" | "fetch" | "memory" | "hide" | "words" | "puzzle">("none");
  const [animate, setAnimate] = useState(true);
  const [memory, setMemory] = useState<string[]>([]);
  const [flipped, setFlipped] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [hiddenAt, setHiddenAt] = useState(3);
  const [wordIndex, setWordIndex] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAnimate(!reduced);
    const local = readLocal();
    if (local?.adopted) setPet(local);
    setReady(true);
    void fetch("/api/pets")
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { pet?: Partial<PetRecord> & { adopted?: boolean } } | null) => {
        if (!payload?.pet || local?.adopted) return;
        if (!payload.pet.adopted) return;
        const species = payload.pet.species && isSpecies(payload.pet.species) ? payload.pet.species : "owl";
        const next = settle({
          ...EMPTY,
          ...payload.pet,
          species,
          adopted: true,
          name: payload.pet.name || "Lumen",
        });
        setPet(next);
        writeLocal(next);
      })
      .catch(() => undefined);
  }, []);

  const stage = growthStage(pet.xp);
  const words = useMemo(
    () => [
      { prompt: "A synonym for happy", answer: "glad" },
      { prompt: "The opposite of ancient", answer: "modern" },
      { prompt: "A word for a baby dog", answer: "puppy" },
    ],
    [],
  );

  function update(patch: Partial<PetRecord>, message: string) {
    setPet((current) => {
      const next = {
        ...current,
        ...patch,
        lastCareAt: Date.now(),
        level: Math.max(1, Math.floor((patch.xp ?? current.xp) / 40) + 1),
      };
      persist(next);
      return next;
    });
    setNote(message);
  }

  function adopt() {
    const name = draftName.trim().slice(0, 24);
    if (!name) {
      setNote("Give your companion a name before adopting.");
      return;
    }
    const next: PetRecord = {
      ...EMPTY,
      adopted: true,
      species: choice,
      name,
      environment: AQUATIC.has(choice) ? "aquarium" : "bedroom",
      lastCareAt: Date.now(),
    };
    setPet(next);
    persist(next);
    setNote(`${name} is home.`);
  }

  function startMemory() {
    const cards = ["leaf", "star", "moon", "drop", "leaf", "star", "moon", "drop"];
    for (let i = cards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    setMemory(cards);
    setFlipped([]);
    setMatched([]);
    setGame("memory");
  }

  if (!ready) {
    return <p className={styles.quiet}>Opening the pet home…</p>;
  }

  if (!pet.adopted) {
    return (
      <section className={styles.page}>
        <div className={styles.adoption}>
          <div className={styles.adoptHeader}>
            <h1>Adopt a companion</h1>
            <p>Choose an animal, look closely, and name them before they come home.</p>
          </div>
          <div className={styles.speciesGrid}>
            {PET_SPECIES.map((species) => (
              <button
                key={species}
                type="button"
                className={styles.speciesButton}
                aria-pressed={choice === species}
                onClick={() => setChoice(species)}
              >
                <span className={styles.speciesThumb}>
                  <PetArt species={species} stage="young" mood="idle" accessory="none" animate={false} />
                </span>
                {PET_LABELS[species]}
              </button>
            ))}
          </div>
          <div className={styles.previewRow}>
            <div className={`${styles.previewStage} ${styles.habitat}`} data-place={AQUATIC.has(choice) ? "aquarium" : "bedroom"}>
              <div className={styles.previewPet}>
                <PetArt species={choice} stage="baby" mood="idle" accessory="none" animate={animate} />
              </div>
            </div>
            <div>
              <h2 className={styles.homeName}>{PET_LABELS[choice]}</h2>
              <p className={styles.quiet}>This is how your {PET_LABELS[choice].toLowerCase()} will look when they arrive.</p>
              <label className={styles.nameField}>
                Name
                <input
                  value={draftName}
                  maxLength={24}
                  onChange={(event) => setDraftName(event.target.value)}
                  placeholder="Name your pet"
                />
              </label>
              <button type="button" className={styles.primaryButton} onClick={adopt}>
                Adopt {draftName.trim() || PET_LABELS[choice]}
              </button>
              <p className={styles.status} role="status">{note}</p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.page}>
      <div className={styles.home}>
        <div className={`${styles.habitat}`} data-place={pet.environment}>
          <div className={styles.habitatTop} style={{ position: "absolute", inset: "1rem 1.1rem auto", zIndex: 2 }}>
            <div>
              <h1 className={styles.homeName}>{pet.name}</h1>
              <p className={styles.quiet}>
                {PET_LABELS[pet.species]} · {STAGE_LABEL[stage]}
              </p>
            </div>
          </div>
          <div className={styles.habitatPet} data-mood={pet.mood}>
            <PetArt
              species={pet.species}
              stage={stage}
              mood={pet.mood}
              accessory={pet.accessory}
              animate={animate}
            />
          </div>
        </div>
        <div className={styles.meters}>
          <span>Hunger {Math.round(pet.hunger)}</span>
          <span>Happiness {Math.round(pet.happiness)}</span>
        </div>
        <div className={styles.careBar}>
          <button type="button" className={styles.careButton} onClick={() => update({ hunger: Math.min(100, pet.hunger + 18), mood: "eating", happiness: Math.min(100, pet.happiness + 4) }, `${pet.name} enjoyed a meal.`)}>Feed</button>
          <button type="button" className={styles.careButton} onClick={() => update({ happiness: Math.min(100, pet.happiness + 12), mood: "playing", energy: Math.max(30, pet.energy - 6) }, `${pet.name} is playing.`)}>Play</button>
          <button type="button" className={styles.careButton} onClick={() => update({ happiness: Math.min(100, pet.happiness + 8), mood: "happy" }, `${pet.name} leans into the pet.`)}>Pet</button>
          <button type="button" className={styles.careButton} onClick={() => update({ cleanliness: 100, mood: "happy" }, `${pet.name} is freshly groomed.`)}>Groom</button>
          <button type="button" className={styles.careButton} onClick={() => update({ mood: "sleeping", energy: Math.min(100, pet.energy + 16) }, `${pet.name} is resting.`)}>Rest</button>
          <button type="button" className={styles.careButton} onClick={() => update({ happiness: Math.min(100, pet.happiness + 10), mood: "eating", hunger: Math.min(100, pet.hunger + 6) }, `${pet.name} got a treat.`)}>Treat</button>
          <button type="button" className={styles.careButton} onClick={() => setGame("fetch")}>Fetch</button>
          <button type="button" className={styles.careButton} onClick={startMemory}>Memory</button>
          <button type="button" className={styles.careButton} onClick={() => { setHiddenAt(Math.floor(Math.random() * 8)); setGame("hide"); }}>Hide and seek</button>
          <button type="button" className={styles.careButton} onClick={() => { setWordIndex(0); setGame("words"); }}>Words</button>
          <button type="button" className={styles.careButton} onClick={() => setGame("puzzle")}>Puzzle</button>
        </div>
        <div className={styles.decorate}>
          <label>
            Accessory{" "}
            <select value={pet.accessory} onChange={(event) => update({ accessory: event.target.value }, "Looking good.")}>
              {ACCESSORIES.filter((item) => {
                if (item === pet.accessory || item === "none" || item === "scarf") return true;
                if (item === "glasses") return pet.xp >= 40;
                if (item === "hat") return pet.xp >= 120;
                if (item === "badge") return pet.xp >= 240;
                return true;
              }).map((item) => (
                <option key={item} value={item}>{item === "none" ? "None" : item}</option>
              ))}
            </select>
          </label>
          <label>
            Place{" "}
            <select value={pet.environment} onChange={(event) => update({ environment: event.target.value }, "The room changed.")}>
              {PLACES.filter((place) => {
                if (place === pet.environment || place === "bedroom" || place === "garden") return true;
                if (place === "aquarium") return AQUATIC.has(pet.species) || pet.xp >= 40;
                if (place === "forest" || place === "beach") return pet.xp >= 40;
                if (place === "snow") return pet.xp >= 120;
                if (place === "fantasy") return pet.xp >= 240;
                return true;
              }).map((place) => (
                <option key={place} value={place}>{place}</option>
              ))}
            </select>
          </label>
          <span className={styles.quiet}>Forest and fantasy open as your companion grows.</span>
        </div>
        <p className={styles.status} role="status">{note}</p>
        {game === "fetch" ? (
          <div className={styles.gamePanel}>
            <p>Throw the ball. {pet.name} will bring it back.</p>
            <button type="button" className={styles.primaryButton} onClick={() => { update({ mood: "playing", happiness: Math.min(100, pet.happiness + 6), xp: pet.xp + 2 }, `${pet.name} fetched the ball.`); setGame("none"); }}>Throw</button>
          </div>
        ) : null}
        {game === "memory" ? (
          <div className={styles.gamePanel}>
            <p>Match the pairs.</p>
            <div className={styles.memoryGrid}>
              {memory.map((card, index) => {
                const open = flipped.includes(index) || matched.includes(index);
                return (
                  <button
                    key={`${card}-${index}`}
                    type="button"
                    className={styles.tile}
                    onClick={() => {
                      if (open || flipped.length === 2) return;
                      const next = [...flipped, index];
                      setFlipped(next);
                      if (next.length === 2) {
                        const [a, b] = next;
                        if (memory[a] === memory[b]) {
                          setMatched((current) => [...current, a, b]);
                          setFlipped([]);
                        } else {
                          window.setTimeout(() => setFlipped([]), 650);
                        }
                      }
                    }}
                  >
                    {open ? card : "?"}
                  </button>
                );
              })}
            </div>
            {matched.length === memory.length && memory.length > 0 ? <p>All pairs found.</p> : null}
          </div>
        ) : null}
        {game === "hide" ? (
          <div className={styles.gamePanel}>
            <p>Find the hidden treat.</p>
            <div className={styles.hiddenGrid}>
              {Array.from({ length: 8 }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  className={styles.tile}
                  onClick={() => {
                    if (index === hiddenAt) {
                      update({ mood: "happy", happiness: Math.min(100, pet.happiness + 6) }, "Found it.");
                      setGame("none");
                    } else {
                      setNote("Not here.");
                    }
                  }}
                >
                  Bush {index + 1}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {game === "words" ? (
          <div className={styles.gamePanel}>
            <p>{words[wordIndex]?.prompt}</p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const value = String(new FormData(event.currentTarget).get("answer") ?? "").trim().toLowerCase();
                if (value === words[wordIndex]?.answer) {
                  if (wordIndex >= words.length - 1) {
                    update({ mood: "happy", xp: pet.xp + 4 }, "Vocabulary complete.");
                    setGame("none");
                  } else {
                    setWordIndex((current) => current + 1);
                    setNote("Correct.");
                  }
                } else {
                  setNote(`The answer is ${words[wordIndex]?.answer}.`);
                }
              }}
            >
              <input name="answer" aria-label="Vocabulary answer" />
              <button type="submit" className={styles.careButton}>Check</button>
            </form>
          </div>
        ) : null}
        {game === "puzzle" ? (
          <div className={styles.gamePanel}>
            <p>Put the numbers in order by tapping the next one.</p>
            <Puzzle
              onDone={() => {
                update({ mood: "happy", happiness: Math.min(100, pet.happiness + 5) }, "Puzzle solved.");
                setGame("none");
              }}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Puzzle({ onDone }: { onDone: () => void }) {
  const [next, setNext] = useState(1);
  const order = [3, 1, 4, 2];
  return (
    <div className={styles.hiddenGrid}>
      {order.map((value) => (
        <button
          key={value}
          type="button"
          className={styles.tile}
          onClick={() => {
            if (value !== next) return;
            if (value === 4) onDone();
            else setNext(value + 1);
          }}
        >
          {value}
        </button>
      ))}
    </div>
  );
}
