// Dostihový kůň s žokejem (SVG, pohled z boku, míří doprava). Vzhled = „skin“.
import { useId } from "react";

export interface Skin {
  id: string;
  nazev: string;
  barvy: string[]; // gradient srsti
  hriva: string;
  kopyta?: string;
  zare?: string; // barva záře kolem koně
  trpyt?: boolean; // jiskry (diamant)
  vzacnost: "běžný" | "vzácný" | "legendární";
}

export const SKINY: Skin[] = [
  { id: "diamant", nazev: "Diamantový", barvy: ["#ffffff", "#c7f5ff", "#7dd3fc", "#e0f7ff", "#a5b4fc"], hriva: "#e0f2fe", kopyta: "#93c5fd", zare: "#7dd3fc", trpyt: true, vzacnost: "legendární" },
  { id: "zlaty", nazev: "Zlatý", barvy: ["#fff7c2", "#f8d34a", "#d4a017", "#9a6b06"], hriva: "#fff1a8", kopyta: "#7a5605", zare: "#facc15", trpyt: true, vzacnost: "legendární" },
  { id: "duhovy", nazev: "Duhový", barvy: ["#f43f5e", "#f59e0b", "#facc15", "#22c55e", "#3b82f6", "#a855f7"], hriva: "#ffffff", zare: "#e879f9", vzacnost: "legendární" },
  { id: "stribrny", nazev: "Stříbrný", barvy: ["#ffffff", "#d4d4d8", "#a1a1aa", "#71717a"], hriva: "#f4f4f5", kopyta: "#52525b", zare: "#e4e4e7", vzacnost: "vzácný" },
  { id: "ohnivy", nazev: "Ohnivý", barvy: ["#fde047", "#fb923c", "#ef4444", "#7f1d1d"], hriva: "#fde047", zare: "#f97316", vzacnost: "vzácný" },
  { id: "smaragd", nazev: "Smaragdový", barvy: ["#bbf7d0", "#34d399", "#059669", "#064e3b"], hriva: "#ecfdf5", zare: "#10b981", vzacnost: "vzácný" },
  { id: "rubin", nazev: "Rubínový", barvy: ["#fecdd3", "#fb7185", "#e11d48", "#881337"], hriva: "#fff1f2", zare: "#f43f5e", vzacnost: "vzácný" },
  { id: "bronz", nazev: "Bronzový", barvy: ["#f6c99a", "#d08a4a", "#a0582a", "#6b3410"], hriva: "#4a250c", vzacnost: "běžný" },
  { id: "hnedak", nazev: "Hnědák", barvy: ["#b5651d", "#8b4513", "#5c2e0e"], hriva: "#1c0f06", vzacnost: "běžný" },
  { id: "vranik", nazev: "Vraník", barvy: ["#525252", "#262626", "#0a0a0a"], hriva: "#000000", vzacnost: "běžný" },
  { id: "belous", nazev: "Bělouš", barvy: ["#ffffff", "#f1f5f9", "#cbd5e1"], hriva: "#94a3b8", vzacnost: "běžný" },
  { id: "ryzak", nazev: "Ryzák", barvy: ["#f3a35b", "#d2691e", "#9c4a12"], hriva: "#f8d9a8", vzacnost: "běžný" },
];

const BEZNE = ["hnedak", "vranik", "belous", "ryzak", "bronz"];

export function skinPro(id: string, kun: string | null | undefined): Skin {
  const s = SKINY.find((x) => x.id === kun);
  if (s) return s;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SKINY.find((x) => x.id === BEZNE[h % BEZNE.length])!;
}

export function Kun({ skin, dres = "#e11d48", cislo, bezi = false, velikost = 96, className, lehky = false }: {
  lehky?: boolean; // na dráze: záře přes gradient místo drahého filtru
  skin: Skin;
  dres?: string; // barva žokejova dresu
  cislo?: number;
  bezi?: boolean;
  velikost?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const g = `srst-${uid}`;
  const lesk = `lesk-${uid}`;
  const stops = skin.barvy.map((c, i) => <stop key={i} offset={`${(i / Math.max(1, skin.barvy.length - 1)) * 100}%`} stopColor={c} />);
  const kopyta = skin.kopyta ?? "#1f1309";
  const noha = (x: number, y: number, cls: string, zadni = false) => (
    <g className={bezi ? cls : undefined} style={{ transformOrigin: `${x + 2.5}px ${y}px`, transformBox: "view-box" }}>
      <path d={zadni ? `M${x},${y} q-3,12 1,18 l1,12 h5 l-1,-13 q-1,-8 2,-17 z` : `M${x},${y} l-1,17 q0,6 2,13 h5 l-2,-13 q0,-8 2,-17 z`} fill={`url(#${g})`} />
      <rect x={x - 0.5} y={y + 28} width={6.5} height={3.5} rx={1} fill={kopyta} />
    </g>
  );

  return (
    <svg viewBox="0 0 130 92" width={velikost} height={(velikost * 92) / 130} className={className} style={{ overflow: "visible", filter: skin.zare && !lehky ? `drop-shadow(0 0 6px ${skin.zare})` : undefined }}>
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="1" y2="1">{stops}</linearGradient>
        {skin.zare && (
          <radialGradient id={`zare-${uid}`}>
            <stop offset="0%" stopColor={skin.zare} stopOpacity="0.55" />
            <stop offset="100%" stopColor={skin.zare} stopOpacity="0" />
          </radialGradient>
        )}
        <linearGradient id={lesk} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="60%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <style>{`
        @keyframes nP { 0%{transform:rotate(28deg)} 50%{transform:rotate(-30deg)} 100%{transform:rotate(28deg)} }
        @keyframes nZ { 0%{transform:rotate(-26deg)} 50%{transform:rotate(30deg)} 100%{transform:rotate(-26deg)} }
        @keyframes telo { 0%,100%{transform:translateY(0) rotate(0)} 50%{transform:translateY(-3px) rotate(-2deg)} }
        @keyframes ocas { 0%,100%{transform:rotate(0)} 50%{transform:rotate(12deg)} }
        @keyframes jiskra { 0%,100%{opacity:0;transform:scale(.3)} 50%{opacity:1;transform:scale(1)} }
        .np1{animation:nP .42s linear infinite}.np2{animation:nP .42s linear infinite;animation-delay:-.12s}
        .nz1{animation:nZ .42s linear infinite;animation-delay:-.2s}.nz2{animation:nZ .42s linear infinite;animation-delay:-.32s}
        .telo-bezi{animation:telo .42s ease-in-out infinite;transform-box:view-box;transform-origin:60px 50px}
        .ocas-bezi{animation:ocas .42s ease-in-out infinite;transform-box:view-box;transform-origin:30px 38px}
        .jiskra{animation:jiskra 1.4s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
      `}</style>

      {skin.zare && lehky && <ellipse cx="64" cy="46" rx="66" ry="48" fill={`url(#zare-${uid})`} />}
      {/* stín na zemi */}
      <ellipse cx="62" cy="88" rx="42" ry="4" fill="#000" opacity="0.25" />

      {/* vzdálené nohy (tmavší) */}
      <g opacity="0.7">
        {noha(82, 52, "np2")}
        {noha(38, 50, "nz2", true)}
      </g>

      <g className={bezi ? "telo-bezi" : undefined}>
        {/* ocas */}
        <path className={bezi ? "ocas-bezi" : undefined} d="M32,38 C18,32 8,40 4,56 C10,52 14,50 18,50 C14,56 14,62 16,66 C22,56 26,48 34,44 Z" fill={skin.hriva} />
        {/* tělo */}
        <path d="M30,44 C30,32 44,28 62,30 C76,31 84,30 90,34 C94,40 92,52 86,56 C74,61 50,62 38,58 C32,56 30,50 30,44 Z" fill={`url(#${g})`} />
        {/* krk + hlava */}
        <path d="M80,36 C84,26 90,16 98,10 C102,7 106,8 110,12 L122,24 C125,27 124,31 120,31 L110,29 C106,30 102,34 98,42 C94,48 88,48 84,44 Z" fill={`url(#${g})`} />
        {/* ucho */}
        <path d="M100,9 L101,1 L106,8 Z" fill={`url(#${g})`} />
        {/* hříva */}
        <path d="M99,9 C92,14 86,22 82,34 C86,30 88,28 90,30 C92,24 96,18 102,13 Z" fill={skin.hriva} />
        {/* oko, nozdra */}
        <circle cx="108" cy="15" r="1.6" fill="#111" />
        <circle cx="121" cy="27" r="1" fill="#111" opacity="0.6" />
        {/* uzda */}
        <path d="M104,12 L114,27 M114,27 L92,30" stroke="#3b2414" strokeWidth="1.2" fill="none" opacity="0.8" />
        {/* lesk */}
        <path d="M36,40 C40,32 60,30 78,33 C70,36 52,37 36,40 Z" fill={`url(#${lesk})`} />
        {/* deka s číslem */}
        <path d="M48,32 L70,32 L68,48 L50,48 Z" fill={dres} stroke="#fff" strokeWidth="1" />
        {cislo != null && <text x="59" y="44" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff" fontFamily="system-ui">{cislo}</text>}
        {/* sedlo */}
        <path d="M52,30 C56,27 64,27 68,30 L66,33 L54,33 Z" fill="#2b1a10" />
        {/* žokej */}
        <path d="M58,29 L54,20 C56,15 62,13 66,15 L70,22 L64,30 Z" fill={dres} />
        <path d="M66,18 L76,22 L77,25 L67,22 Z" fill={dres} />
        <path d="M57,28 L52,36 L56,37 L60,30 Z" fill="#f8fafc" />
        <circle cx="66" cy="11" r="5" fill={dres} />
        <path d="M61,10 C62,5 70,5 71,10 Z" fill="#fff" opacity="0.5" />
        <rect x="69" y="10" width="4" height="1.8" rx="0.9" fill="#111" />
      </g>

      {/* bližší nohy */}
      {noha(78, 54, "np1")}
      {noha(34, 52, "nz1", true)}

      {skin.trpyt && (
        <g fill="#fff">
          {[[44, 36, 0], [86, 22, 0.5], [64, 52, 0.9], [100, 16, 0.3], [28, 50, 1.1]].map(([x, y, d], i) => (
            <path key={i} className="jiskra" style={{ animationDelay: `${d}s` }} d={`M${x},${y - 4} L${x + 1},${y - 1} L${x + 4},${y} L${x + 1},${y + 1} L${x},${y + 4} L${x - 1},${y + 1} L${x - 4},${y} L${x - 1},${y - 1} Z`} />
          ))}
        </g>
      )}
    </svg>
  );
}
