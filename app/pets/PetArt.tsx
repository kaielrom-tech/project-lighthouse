"use client";

export const PET_SPECIES = [
  "dog",
  "cat",
  "fox",
  "rabbit",
  "panda",
  "penguin",
  "turtle",
  "owl",
  "otter",
  "axolotl",
  "red-panda",
  "dragon",
  "capybara",
  "raccoon",
  "frog",
  "hamster",
] as const;

export type PetSpecies = (typeof PET_SPECIES)[number];

export const PET_LABELS: Record<PetSpecies, string> = {
  dog: "Dog",
  cat: "Cat",
  fox: "Fox",
  rabbit: "Rabbit",
  panda: "Panda",
  penguin: "Penguin",
  turtle: "Turtle",
  owl: "Owl",
  otter: "Otter",
  axolotl: "Axolotl",
  "red-panda": "Red panda",
  dragon: "Dragon",
  capybara: "Capybara",
  raccoon: "Raccoon",
  frog: "Frog",
  hamster: "Hamster",
};

type Stage = "baby" | "young" | "adult" | "special";

const PALETTE: Record<PetSpecies, { body: string; shade: string; belly: string; accent: string }> = {
  dog: { body: "#c9844a", shade: "#8d5528", belly: "#f3d7b0", accent: "#5c3318" },
  cat: { body: "#6d7c8a", shade: "#3e4a54", belly: "#e7eef2", accent: "#f2b15a" },
  fox: { body: "#d2652d", shade: "#8f3a16", belly: "#fff4e8", accent: "#2b211c" },
  rabbit: { body: "#e7d3c4", shade: "#b08978", belly: "#fff8f3", accent: "#e7a0b0" },
  panda: { body: "#f7f4ef", shade: "#2a2a2a", belly: "#ffffff", accent: "#1c1c1c" },
  penguin: { body: "#243140", shade: "#121820", belly: "#f8fbff", accent: "#f0a33a" },
  turtle: { body: "#6f9a55", shade: "#3f6a32", belly: "#d7e7b0", accent: "#c9843a" },
  owl: { body: "#8a623c", shade: "#5a3d24", belly: "#f0d7a8", accent: "#f0c14a" },
  otter: { body: "#8a5a3a", shade: "#5a3824", belly: "#e7c8a4", accent: "#2c1c14" },
  axolotl: { body: "#f2a7c3", shade: "#d46d96", belly: "#ffe4ef", accent: "#ef6f9d" },
  "red-panda": { body: "#c45a2a", shade: "#7a3014", belly: "#f6e2c8", accent: "#3a241c" },
  dragon: { body: "#3f8f78", shade: "#24584a", belly: "#d7f0e4", accent: "#e2b14a" },
  capybara: { body: "#b07a4a", shade: "#7a4e2c", belly: "#e6c39a", accent: "#4a2e1c" },
  raccoon: { body: "#8d8a84", shade: "#4a4844", belly: "#ece8e2", accent: "#2a2826" },
  frog: { body: "#5aa34a", shade: "#2f6d2c", belly: "#e5f3b8", accent: "#f2d24a" },
  hamster: { body: "#e0b06a", shade: "#b07a3a", belly: "#fff1d6", accent: "#c46a4a" },
};

function Eyes({ blink }: { blink: boolean }) {
  if (blink) {
    return (
      <>
        <path d="M78 92h14" stroke="#2b211c" strokeWidth="3" strokeLinecap="round" />
        <path d="M112 92h14" stroke="#2b211c" strokeWidth="3" strokeLinecap="round" />
      </>
    );
  }
  return (
    <>
      <circle cx="85" cy="92" r="5.5" fill="#2b211c" />
      <circle cx="119" cy="92" r="5.5" fill="#2b211c" />
      <circle cx="87" cy="90" r="1.6" fill="#fff" />
      <circle cx="121" cy="90" r="1.6" fill="#fff" />
    </>
  );
}

export function growthStage(xp: number): Stage {
  if (xp < 40) return "baby";
  if (xp < 120) return "young";
  if (xp < 240) return "adult";
  return "special";
}

export default function PetArt({
  species,
  stage,
  mood,
  accessory,
  animate,
}: {
  species: string;
  stage: Stage;
  mood: string;
  accessory: string;
  animate: boolean;
}) {
  const kind = (PET_SPECIES as readonly string[]).includes(species)
    ? (species as PetSpecies)
    : "owl";
  const color = PALETTE[kind];
  const scale = stage === "baby" ? 0.78 : stage === "young" ? 0.9 : 1;
  const sleeping = mood === "sleeping";

  return (
    <svg
      viewBox="0 0 200 200"
      width="100%"
      height="100%"
      role="img"
      aria-label={`${PET_LABELS[kind]}, ${stage}`}
      className={animate ? "pet-art" : undefined}
      data-mood={mood}
      data-stage={stage}
    >
      <g transform={`translate(100 118) scale(${scale}) translate(-100 -118)`}>
        {kind === "dog" ? <Dog color={color} stage={stage} sleeping={sleeping} /> : null}
        {kind === "cat" ? <Cat color={color} stage={stage} sleeping={sleeping} /> : null}
        {kind === "fox" ? <Fox color={color} stage={stage} sleeping={sleeping} /> : null}
        {kind === "rabbit" ? <Rabbit color={color} stage={stage} sleeping={sleeping} /> : null}
        {kind === "panda" ? <Panda color={color} sleeping={sleeping} /> : null}
        {kind === "penguin" ? <Penguin color={color} stage={stage} sleeping={sleeping} /> : null}
        {kind === "turtle" ? <Turtle color={color} stage={stage} sleeping={sleeping} /> : null}
        {kind === "owl" ? <Owl color={color} stage={stage} sleeping={sleeping} /> : null}
        {kind === "otter" ? <Otter color={color} sleeping={sleeping} /> : null}
        {kind === "axolotl" ? <Axolotl color={color} sleeping={sleeping} /> : null}
        {kind === "red-panda" ? <RedPanda color={color} sleeping={sleeping} /> : null}
        {kind === "dragon" ? <Dragon color={color} stage={stage} sleeping={sleeping} /> : null}
        {kind === "capybara" ? <Capybara color={color} sleeping={sleeping} /> : null}
        {kind === "raccoon" ? <Raccoon color={color} sleeping={sleeping} /> : null}
        {kind === "frog" ? <Frog color={color} stage={stage} sleeping={sleeping} /> : null}
        {kind === "hamster" ? <Hamster color={color} sleeping={sleeping} /> : null}
        {stage === "special" ? (
          <g fill={color.accent}>
            <path d="M100 28l4 9 10 1-8 6 2 10-8-5-8 5 2-10-8-6 10-1z" />
          </g>
        ) : null}
        {accessory === "scarf" ? (
          <path d="M72 128c12 10 44 10 56 0" stroke="#c44536" strokeWidth="8" fill="none" strokeLinecap="round" />
        ) : null}
        {accessory === "glasses" ? (
          <g fill="none" stroke="#2b211c" strokeWidth="2.5">
            <circle cx="85" cy="92" r="10" />
            <circle cx="119" cy="92" r="10" />
            <path d="M95 92h14" />
          </g>
        ) : null}
        {accessory === "hat" ? (
          <path d="M70 62h60l-8-18H78z" fill="#3d5a80" />
        ) : null}
        {accessory === "badge" ? <circle cx="128" cy="132" r="7" fill="#e2b14a" /> : null}
        {mood === "eating" ? <ellipse cx="100" cy="168" rx="16" ry="6" fill="#e7c39a" /> : null}
      </g>
    </svg>
  );
}

type Colors = (typeof PALETTE)[PetSpecies];

function Dog({ color, stage, sleeping }: { color: Colors; stage: Stage; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="128" rx={stage === "baby" ? 34 : 42} ry="30" fill={color.body} />
      <ellipse cx="100" cy="136" rx="24" ry="16" fill={color.belly} />
      <circle cx="100" cy="88" r={stage === "baby" ? 34 : 30} fill={color.body} />
      <path d="M68 78c-16-6-22 16-8 24" fill={color.shade} />
      <path d="M132 78c16-6 22 16 8 24" fill={color.shade} />
      <ellipse cx="100" cy="102" rx="12" ry="8" fill={color.belly} />
      <ellipse cx="100" cy="98" rx="5" ry="3.5" fill={color.accent} />
      <path className="pet-tail" d="M140 130c18 0 24-16 16-24" stroke={color.shade} strokeWidth="8" fill="none" strokeLinecap="round" />
      <Eyes blink={sleeping} />
    </g>
  );
}

function Cat({ color, stage, sleeping }: { color: Colors; stage: Stage; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="130" rx="36" ry="28" fill={color.body} />
      <ellipse cx="100" cy="138" rx="18" ry="12" fill={color.belly} />
      <circle cx="100" cy="90" r={stage === "baby" ? 32 : 28} fill={color.body} />
      <path d="M74 70 L68 42 L92 64 Z" fill={color.body} />
      <path d="M126 70 L132 42 L108 64 Z" fill={color.body} />
      <path d="M76 66 L74 50 L88 64 Z" fill={color.accent} />
      <path d="M124 66 L126 50 L112 64 Z" fill={color.accent} />
      <path d="M100 102 l-4 4 h8 z" fill={color.accent} />
      <path d="M86 108 h-16 M114 108 h16" stroke={color.shade} strokeWidth="1.5" />
      <path className="pet-tail" d="M134 138c22 8 28-12 14-22" stroke={color.body} strokeWidth="7" fill="none" strokeLinecap="round" />
      <Eyes blink={sleeping} />
    </g>
  );
}

function Fox({ color, stage, sleeping }: { color: Colors; stage: Stage; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="132" rx="38" ry="26" fill={color.body} />
      <path d="M68 128c10 18 54 18 64 0c-8 8-56 8-64 0" fill={color.belly} />
      <path d="M100 58 L72 96 L128 96 Z" fill={color.body} />
      <path d="M78 70 L70 40 L96 64 Z" fill={color.body} />
      <path d="M122 70 L130 40 L104 64 Z" fill={color.body} />
      <path d="M100 78 L88 104 L112 104 Z" fill={color.belly} />
      <path d="M100 96 l-3 4 h6 z" fill={color.accent} />
      {stage !== "baby" ? (
        <path d="M70 118c-8 4-8 16 2 18" fill={color.belly} />
      ) : null}
      <path className="pet-tail" d="M136 134c28 4 36-18 18-30c8 16-2 26-18 30z" fill={color.body} />
      <path d="M148 128c8-2 12-10 8-16" fill={color.belly} />
      <Eyes blink={sleeping} />
    </g>
  );
}

function Rabbit({ color, stage, sleeping }: { color: Colors; stage: Stage; sleeping: boolean }) {
  const ear = stage === "baby" ? 28 : 46;
  return (
    <g>
      <ellipse cx="100" cy="136" rx="32" ry="26" fill={color.body} />
      <circle cx="100" cy="100" r="28" fill={color.body} />
      <ellipse className="pet-ear" cx="84" cy={100 - ear / 2} rx="8" ry={ear / 2} fill={color.body} />
      <ellipse className="pet-ear" cx="116" cy={100 - ear / 2} rx="8" ry={ear / 2} fill={color.body} />
      <ellipse cx="84" cy={102 - ear / 2} rx="4" ry={ear / 3} fill={color.accent} />
      <ellipse cx="116" cy={102 - ear / 2} rx="4" ry={ear / 3} fill={color.accent} />
      <ellipse cx="100" cy="112" rx="8" ry="5" fill={color.belly} />
      <circle cx="142" cy="140" r="8" fill={color.belly} />
      <Eyes blink={sleeping} />
    </g>
  );
}

function Panda({ color, sleeping }: { color: Colors; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="132" rx="40" ry="30" fill={color.body} stroke={color.shade} strokeWidth="2" />
      <circle cx="100" cy="92" r="32" fill={color.body} />
      <circle cx="74" cy="66" r="12" fill={color.shade} />
      <circle cx="126" cy="66" r="12" fill={color.shade} />
      <ellipse cx="84" cy="92" rx="10" ry="12" fill={color.shade} />
      <ellipse cx="116" cy="92" rx="10" ry="12" fill={color.shade} />
      <ellipse cx="100" cy="106" rx="8" ry="5" fill={color.shade} />
      <Eyes blink={sleeping} />
    </g>
  );
}

function Penguin({ color, stage, sleeping }: { color: Colors; stage: Stage; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="120" rx={stage === "baby" ? 28 : 32} ry="46" fill={color.body} />
      <ellipse cx="100" cy="128" rx="20" ry="32" fill={color.belly} />
      <circle cx="100" cy="78" r="24" fill={color.body} />
      <ellipse cx="100" cy="86" rx="12" ry="10" fill={color.belly} />
      <path d="M92 96 l8 8 8-8" fill={color.accent} />
      <ellipse cx="68" cy="124" rx="8" ry="18" fill={color.shade} transform="rotate(18 68 124)" />
      <ellipse cx="132" cy="124" rx="8" ry="18" fill={color.shade} transform="rotate(-18 132 124)" />
      <path d="M86 164 h12 l-2 8 h-12z" fill={color.accent} />
      <path d="M104 164 h12 l2 8 h-12z" fill={color.accent} />
      <Eyes blink={sleeping} />
    </g>
  );
}

function Turtle({ color, stage, sleeping }: { color: Colors; stage: Stage; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="72" cy="140" rx="10" ry="7" fill={color.body} />
      <ellipse cx="128" cy="140" rx="10" ry="7" fill={color.body} />
      <ellipse cx="100" cy="128" rx={stage === "baby" ? 30 : 42} ry="24" fill={color.shade} />
      <ellipse cx="100" cy="124" rx={stage === "baby" ? 22 : 32} ry="16" fill={color.body} />
      <path d="M100 110 v28 M84 118 l32 14 M116 118 l-32 14" stroke={color.shade} strokeWidth="2" />
      <circle cx="146" cy="112" r={stage === "baby" ? 14 : 16} fill={color.body} />
      <circle cx="152" cy="108" r="3" fill={sleeping ? color.body : "#2b211c"} />
      {stage === "special" ? <circle cx="100" cy="124" r="6" fill={color.accent} /> : null}
    </g>
  );
}

function Owl({ color, stage, sleeping }: { color: Colors; stage: Stage; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="124" rx="34" ry="40" fill={color.body} />
      <ellipse cx="100" cy="132" rx="20" ry="24" fill={color.belly} />
      <circle cx="100" cy="86" r="30" fill={color.body} />
      <path d="M76 64 l8-16 10 14z" fill={color.shade} />
      <path d="M124 64 l-8-16 -10 14z" fill={color.shade} />
      <circle cx="86" cy="88" r="12" fill={color.belly} />
      <circle cx="114" cy="88" r="12" fill={color.belly} />
      <Eyes blink={sleeping} />
      <path d="M100 98 l-5 8 h10 z" fill={color.accent} />
      {stage !== "baby" ? (
        <>
          <path d="M68 120c-10 8-8 24 4 22" fill={color.shade} />
          <path d="M132 120c10 8 8 24-4 22" fill={color.shade} />
        </>
      ) : null}
    </g>
  );
}

function Otter({ color, sleeping }: { color: Colors; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="128" rx="48" ry="22" fill={color.body} />
      <ellipse cx="100" cy="134" rx="28" ry="10" fill={color.belly} />
      <circle cx="58" cy="112" r="22" fill={color.body} />
      <circle cx="48" cy="100" r="6" fill={color.shade} />
      <circle cx="68" cy="98" r="6" fill={color.shade} />
      <ellipse cx="52" cy="118" rx="8" ry="5" fill={color.belly} />
      <circle cx="52" cy="110" r="3" fill={sleeping ? color.body : "#2b211c"} />
      <circle cx="66" cy="108" r="3" fill={sleeping ? color.body : "#2b211c"} />
      <path className="pet-tail" d="M146 130c16 8 22-4 14-12" stroke={color.shade} strokeWidth="8" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Axolotl({ color, sleeping }: { color: Colors; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="104" cy="124" rx="46" ry="20" fill={color.body} />
      <circle cx="62" cy="112" r="24" fill={color.body} />
      <path d="M46 96c-14-16-4-22 6-8" fill={color.accent} />
      <path d="M62 88c-2-18 10-20 10-6" fill={color.accent} />
      <path d="M78 96c12-16 16-6 8 6" fill={color.accent} />
      <circle cx="54" cy="112" r="3.5" fill={sleeping ? color.body : "#2b211c"} />
      <circle cx="70" cy="110" r="3.5" fill={sleeping ? color.body : "#2b211c"} />
      <path d="M148 124c16 2 18-10 8-14" fill={color.shade} />
      <ellipse cx="96" cy="140" rx="8" ry="5" fill={color.belly} />
    </g>
  );
}

function RedPanda({ color, sleeping }: { color: Colors; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="130" rx="38" ry="26" fill={color.body} />
      <circle cx="100" cy="92" r="28" fill={color.body} />
      <path d="M76 72 L70 50 L94 68 Z" fill={color.body} />
      <path d="M124 72 L130 50 L106 68 Z" fill={color.body} />
      <ellipse cx="86" cy="96" rx="8" ry="7" fill={color.belly} />
      <ellipse cx="114" cy="96" rx="8" ry="7" fill={color.belly} />
      <ellipse cx="100" cy="106" rx="8" ry="5" fill={color.belly} />
      <path className="pet-tail" d="M136 136c22 2 28-16 14-24" stroke={color.accent} strokeWidth="10" fill="none" strokeLinecap="round" />
      <Eyes blink={sleeping} />
    </g>
  );
}

function Dragon({ color, stage, sleeping }: { color: Colors; stage: Stage; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="130" rx="40" ry="26" fill={color.body} />
      <ellipse cx="100" cy="138" rx="22" ry="12" fill={color.belly} />
      <path d="M78 100c0-28 44-28 44 0c0 16-44 16-44 0z" fill={color.body} />
      <path d="M84 78 L78 56 L96 74 Z" fill={color.accent} />
      <path d="M116 78 L122 56 L104 74 Z" fill={color.accent} />
      {stage !== "baby" ? (
        <>
          <path d="M70 118c-22-8-28 16-8 22" fill={color.shade} />
          <path d="M130 118c22-8 28 16 8 22" fill={color.shade} />
        </>
      ) : null}
      <path d="M100 104 l-4 6 h8 z" fill={color.accent} />
      <path className="pet-tail" d="M138 136c20 10 28-6 16-16" stroke={color.shade} strokeWidth="7" fill="none" />
      <Eyes blink={sleeping} />
    </g>
  );
}

function Capybara({ color, sleeping }: { color: Colors; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="104" cy="128" rx="50" ry="28" fill={color.body} />
      <rect x="58" y="96" width="52" height="36" rx="16" fill={color.body} />
      <ellipse cx="70" cy="94" rx="6" ry="5" fill={color.shade} />
      <ellipse cx="98" cy="92" rx="6" ry="5" fill={color.shade} />
      <ellipse cx="66" cy="122" rx="14" ry="8" fill={color.belly} />
      <circle cx="62" cy="118" r="3" fill={color.accent} />
      <circle cx="78" cy="108" r="3.5" fill={sleeping ? color.body : "#2b211c"} />
      <circle cx="96" cy="106" r="3.5" fill={sleeping ? color.body : "#2b211c"} />
      <ellipse cx="78" cy="152" rx="8" ry="5" fill={color.shade} />
      <ellipse cx="126" cy="152" rx="8" ry="5" fill={color.shade} />
    </g>
  );
}

function Raccoon({ color, sleeping }: { color: Colors; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="132" rx="36" ry="26" fill={color.body} />
      <circle cx="100" cy="92" r="28" fill={color.body} />
      <path d="M76 70 L72 50 L92 66 Z" fill={color.body} />
      <path d="M124 70 L128 50 L108 66 Z" fill={color.body} />
      <path d="M72 90c10-8 22-8 28 0c-8 8-20 8-28 0z" fill={color.accent} />
      <path d="M100 90c8-8 20-8 28 0c-8 8-20 8-28 0z" fill={color.accent} />
      <ellipse cx="100" cy="108" rx="10" ry="6" fill={color.belly} />
      <path className="pet-tail" d="M134 136c18 6 26-8 16-18" stroke={color.shade} strokeWidth="10" fill="none" strokeLinecap="round" />
      <Eyes blink={sleeping} />
    </g>
  );
}

function Frog({ color, stage, sleeping }: { color: Colors; stage: Stage; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="132" rx={stage === "baby" ? 30 : 40} ry="24" fill={color.body} />
      <ellipse cx="100" cy="140" rx="22" ry="10" fill={color.belly} />
      <circle cx="78" cy="96" r="14" fill={color.body} />
      <circle cx="122" cy="96" r="14" fill={color.body} />
      <circle cx="78" cy="94" r="6" fill={sleeping ? color.body : "#fff"} />
      <circle cx="122" cy="94" r="6" fill={sleeping ? color.body : "#fff"} />
      <circle cx="79" cy="95" r="3" fill="#2b211c" />
      <circle cx="123" cy="95" r="3" fill="#2b211c" />
      <path d="M86 118c8 8 20 8 28 0" stroke={color.shade} strokeWidth="2" fill="none" />
      <ellipse cx="70" cy="150" rx="12" ry="6" fill={color.shade} />
      <ellipse cx="130" cy="150" rx="12" ry="6" fill={color.shade} />
      {stage === "special" ? <circle cx="100" cy="78" r="5" fill={color.accent} /> : null}
    </g>
  );
}

function Hamster({ color, sleeping }: { color: Colors; sleeping: boolean }) {
  return (
    <g>
      <ellipse cx="100" cy="128" rx="34" ry="28" fill={color.body} />
      <circle cx="100" cy="100" r="30" fill={color.body} />
      <circle cx="76" cy="78" r="10" fill={color.body} />
      <circle cx="124" cy="78" r="10" fill={color.body} />
      <circle cx="76" cy="78" r="5" fill={color.accent} />
      <circle cx="124" cy="78" r="5" fill={color.accent} />
      <circle cx="78" cy="112" r="10" fill={color.belly} />
      <circle cx="122" cy="112" r="10" fill={color.belly} />
      <ellipse cx="100" cy="112" rx="7" ry="5" fill={color.accent} />
      <Eyes blink={sleeping} />
    </g>
  );
}
