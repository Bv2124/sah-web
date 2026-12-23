import type { JSX } from "react";

/**
 * The calm, flat illustrations used on the status pages (not found, something went wrong, nothing here yet, …).
 * The same drawings as the phone app's, so both apps look like one product: ink outlines, brand-colour fills and a
 * small heart-red heart as the only warm accent. Decoration only – hidden from screen readers; the words beside them
 * say everything. Plain SVG with no hooks, so it works in server components and in the error page.
 */
export type ArtName = "house" | "offline" | "toolbox" | "hourglass" | "shield" | "armchair" | "van" | "check";

const colors = {
  ink: "#34503F",
  teal: "#4F6F5D",
  sage: "#769382",
  lightSage: "#C0C3B9",
  beige: "#E9DEC8",
  paper: "#F3EFE3",
  heart: "#D93A48",
  white: "#FFFFFF",
} as const;

const INK = colors.ink;
const SW = 2.5;
const line = { stroke: INK, strokeWidth: SW, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Heart({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0 8 C-14 -2 -8 -14 0 -6 C8 -14 14 -2 0 8 Z" fill={colors.heart} {...line} strokeWidth={2} />
    </g>
  );
}

function Leaf({ x, y, rot, fill = colors.sage }: { x: number; y: number; rot: number; fill?: string }) {
  return <ellipse cx={x} cy={y} rx={7} ry={14} fill={fill} {...line} strokeWidth={2} transform={`rotate(${rot} ${x} ${y})`} />;
}

function Ground({ w = 140 }: { w?: number }) {
  return <ellipse cx={100} cy={146} rx={w / 2} ry={9} fill={colors.beige} />;
}

function House() {
  return (
    <>
      <Ground w={150} />
      <rect x={120} y={42} width={14} height={24} rx={2} fill={colors.beige} {...line} />
      <rect x={55} y={76} width={90} height={62} rx={3} fill={colors.white} {...line} />
      <polygon points="44,80 100,34 156,80" fill={colors.teal} {...line} />
      <rect x={92} y={102} width={16} height={36} rx={2} fill={colors.beige} {...line} />
      <circle cx={104} cy={121} r={1.6} fill={INK} />
      <rect x={65} y={94} width={18} height={18} rx={2} fill={colors.lightSage} {...line} />
      <line x1={74} y1={94} x2={74} y2={112} {...line} strokeWidth={1.8} />
      <line x1={65} y1={103} x2={83} y2={103} {...line} strokeWidth={1.8} />
      <rect x={117} y={94} width={18} height={18} rx={2} fill={colors.lightSage} {...line} />
      <line x1={126} y1={94} x2={126} y2={112} {...line} strokeWidth={1.8} />
      <line x1={117} y1={103} x2={135} y2={103} {...line} strokeWidth={1.8} />
      <Heart x={100} y={66} s={0.9} />
      <Leaf x={36} y={128} rot={-15} />
      <Leaf x={46} y={126} rot={20} fill={colors.teal} />
      <Leaf x={164} y={128} rot={15} />
      <Leaf x={154} y={126} rot={-20} fill={colors.teal} />
      <ellipse cx={84} cy={149} rx={9} ry={3} fill={colors.lightSage} />
      <ellipse cx={116} cy={151} rx={8} ry={3} fill={colors.lightSage} />
    </>
  );
}

function Offline() {
  return (
    <>
      <Ground w={150} />
      <path d="M100 142 C100 120 98 100 100 76" fill="none" {...line} />
      <Leaf x={86} y={108} rot={-45} />
      <Leaf x={114} y={96} rot={45} fill={colors.teal} />
      <Heart x={100} y={62} s={1.5} />
      <path d="M22 134 C48 156 66 112 96 128 C112 136 116 118 126 116" fill="none" {...line} strokeWidth={3} />
      <g transform="rotate(-18 150 112)">
        <rect x={126} y={98} width={34} height={28} rx={6} fill={colors.lightSage} {...line} />
        <line x1={160} y1={106} x2={172} y2={106} {...line} />
        <line x1={160} y1={118} x2={172} y2={118} {...line} />
      </g>
      <path d="M168 70 L178 60 M176 76 L188 72" fill="none" {...line} stroke={colors.heart} strokeWidth={2} />
    </>
  );
}

function Toolbox() {
  return (
    <>
      <Ground w={130} />
      <g transform="rotate(-28 78 78)">
        <rect x={70} y={32} width={14} height={62} rx={5} fill={colors.lightSage} {...line} />
        <circle cx={77} cy={30} r={10} fill={colors.lightSage} {...line} />
        <rect x={73} y={16} width={8} height={12} fill={colors.paper} />
      </g>
      <g transform="rotate(28 122 78)">
        <rect x={115} y={32} width={14} height={62} rx={5} fill={colors.lightSage} {...line} />
        <circle cx={122} cy={30} r={10} fill={colors.lightSage} {...line} />
        <rect x={118} y={16} width={8} height={12} fill={colors.paper} />
      </g>
      <path d="M82 82 V70 Q82 62 90 62 H110 Q118 62 118 70 V82" fill="none" {...line} />
      <rect x={48} y={80} width={104} height={58} rx={9} fill={colors.beige} {...line} />
      <line x1={48} y1={102} x2={152} y2={102} {...line} />
      <rect x={91} y={96} width={18} height={14} rx={3} fill={colors.teal} {...line} />
      <Heart x={100} y={34} s={1.3} />
    </>
  );
}

function Hourglass() {
  return (
    <>
      <Ground w={160} />
      <rect x={36} y={28} width={54} height={9} rx={4} fill={colors.teal} {...line} />
      <rect x={36} y={125} width={54} height={9} rx={4} fill={colors.teal} {...line} />
      <path d="M42 37 H84 C84 62 68 68 63 81 C68 94 84 100 84 125 H42 C42 100 58 94 63 81 C58 68 42 62 42 37 Z" fill={colors.white} {...line} />
      <path d="M48 40 H78 C76 54 68 60 63 70 C58 60 50 54 48 40 Z" fill={colors.beige} />
      <path d="M52 123 C54 108 60 100 63 96 C66 100 72 108 74 123 Z" fill={colors.beige} />
      <line x1={63} y1={72} x2={63} y2={96} stroke={colors.sage} strokeWidth={2} strokeLinecap="round" />
      <ellipse cx={142} cy={132} rx={44} ry={9} fill={colors.lightSage} {...line} />
      <path d="M112 94 H170 C170 118 160 128 141 128 C122 128 112 118 112 94 Z" fill={colors.white} {...line} />
      <path d="M170 100 C186 98 186 120 168 118" fill="none" {...line} />
      <ellipse cx={141} cy={94} rx={29} ry={5} fill={colors.beige} {...line} strokeWidth={2} />
      <path d="M130 82 C124 72 136 68 130 58 M148 82 C142 72 154 68 148 58" fill="none" {...line} stroke={colors.sage} />
    </>
  );
}

function Shield() {
  return (
    <>
      <Ground w={150} />
      <path d="M100 22 L142 36 V80 C142 108 124 128 100 140 C76 128 58 108 58 80 V36 Z" fill={colors.lightSage} {...line} />
      <path d="M100 32 L132 43 V80 C132 102 118 118 100 128 C82 118 68 102 68 80 V43 Z" fill={colors.paper} />
      <rect x={84} y={74} width={32} height={26} rx={5} fill={colors.teal} {...line} />
      <path d="M90 74 V66 C90 55 110 55 110 66 V74" fill="none" {...line} />
      <circle cx={100} cy={86} r={3.5} fill={colors.paper} />
      <Heart x={100} y={44} s={0.9} />
      <rect x={152} y={116} width={22} height={24} rx={4} fill={colors.beige} {...line} />
      <Leaf x={156} y={104} rot={-25} />
      <Leaf x={170} y={102} rot={25} fill={colors.teal} />
    </>
  );
}

function Armchair() {
  return (
    <>
      <Ground w={170} />
      <rect x={34} y={62} width={84} height={52} rx={16} fill={colors.beige} {...line} />
      <rect x={26} y={84} width={26} height={44} rx={12} fill={colors.beige} {...line} />
      <rect x={100} y={84} width={26} height={44} rx={12} fill={colors.beige} {...line} />
      <rect x={46} y={92} width={60} height={26} rx={8} fill={colors.paper} {...line} />
      <line x1={38} y1={130} x2={36} y2={142} {...line} />
      <line x1={114} y1={130} x2={116} y2={142} {...line} />
      <rect x={146} y={108} width={28} height={34} rx={5} fill={colors.teal} {...line} />
      <path d="M160 108 C150 90 140 82 138 66 M160 108 C162 86 172 76 178 60 M160 108 C158 92 156 80 160 52" fill="none" {...line} stroke={INK} strokeWidth={2} />
      <Leaf x={138} y={78} rot={-30} />
      <Leaf x={176} y={74} rot={30} fill={colors.teal} />
      <Leaf x={160} y={64} rot={0} />
      <Heart x={76} y={44} s={1.1} />
    </>
  );
}

function Van() {
  return (
    <>
      <Ground w={170} />
      <line x1={14} y1={96} x2={40} y2={96} {...line} stroke={colors.sage} />
      <line x1={8} y1={108} x2={34} y2={108} {...line} stroke={colors.sage} />
      <line x1={18} y1={120} x2={38} y2={120} {...line} stroke={colors.sage} />
      <path d="M46 126 V78 Q46 66 58 66 H128 V126 Z" fill={colors.white} {...line} />
      <path d="M128 66 H152 Q160 66 166 78 L176 100 Q180 108 180 116 V126 H128 Z" fill={colors.paper} {...line} />
      <path d="M138 76 H152 Q156 76 159 82 L166 98 H138 Z" fill={colors.lightSage} {...line} />
      <rect x={54} y={46} width={60} height={9} rx={3} fill={colors.lightSage} {...line} />
      <line x1={62} y1={55} x2={62} y2={66} {...line} />
      <line x1={106} y1={55} x2={106} y2={66} {...line} />
      <g>
        <line x1={74} y1={84} x2={102} y2={112} {...line} stroke={colors.teal} strokeWidth={5} />
        <line x1={102} y1={84} x2={74} y2={112} {...line} stroke={colors.teal} strokeWidth={5} />
      </g>
      <Heart x={88} y={74} s={0.7} />
      <circle cx={76} cy={128} r={13} fill={colors.ink} {...line} />
      <circle cx={76} cy={128} r={5} fill={colors.lightSage} />
      <circle cx={152} cy={128} r={13} fill={colors.ink} {...line} />
      <circle cx={152} cy={128} r={5} fill={colors.lightSage} />
    </>
  );
}

function Check() {
  return (
    <>
      <Ground w={150} />
      <circle cx={100} cy={80} r={46} fill={colors.lightSage} {...line} />
      <circle cx={100} cy={80} r={36} fill={colors.paper} {...line} strokeWidth={2} />
      <path d="M82 82 L95 95 L120 66" fill="none" {...line} stroke={colors.teal} strokeWidth={7} />
      <Heart x={100} y={22} s={1.1} />
      <Leaf x={48} y={130} rot={-20} />
      <Leaf x={60} y={134} rot={20} fill={colors.teal} />
      <Leaf x={152} y={134} rot={-20} fill={colors.teal} />
      <Leaf x={164} y={130} rot={20} />
      <path d="M156 46 L164 38 M162 56 L174 54 M42 52 L34 44" fill="none" {...line} stroke={colors.heart} strokeWidth={2} />
    </>
  );
}

const ART: Record<ArtName, () => JSX.Element> = {
  house: House,
  offline: Offline,
  toolbox: Toolbox,
  hourglass: Hourglass,
  shield: Shield,
  armchair: Armchair,
  van: Van,
  check: Check,
};

/** One illustration, drawn in a 200 × 160 box. `size` is the width in pixels; the height follows. */
export function Illustration({ name, size = 200, className }: { name: ArtName; size?: number; className?: string }) {
  const Art = ART[name];
  return (
    <svg
      width={size}
      height={(size * 160) / 200}
      viewBox="0 0 200 160"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <Art />
    </svg>
  );
}
