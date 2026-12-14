import type { VehicleId } from "@shared";

/**
 * Original, lightweight SVG vehicle illustrations (no stock photography is
 * bundled, so there are no licensing risks). Real vehicle photos can be
 * uploaded per category in Admin → Fleet and replace these automatically.
 */
type Kind = "van" | "mpv" | "hatch" | "coach" | "sleeper";

interface Style {
  kind: Kind;
  body: string;
  glass: string;
  trim: string;
  stripe: string;
}

const STYLES: Record<VehicleId, Style> = {
  "force-urbania": { kind: "van", body: "#F1F5F9", glass: "#1E293B", trim: "#CBD5E1", stripe: "var(--brand-gold)" },
  "tempo-traveller-ac": { kind: "van", body: "#DCE6F5", glass: "#0F2547", trim: "#B7C6DD", stripe: "var(--brand-blue)" },
  "innova-crysta": { kind: "mpv", body: "#2B3445", glass: "#0B1220", trim: "#8E9BB0", stripe: "var(--brand-gold)" },
  "swift-etios": { kind: "hatch", body: "#2F6BF0", glass: "#0B1B3F", trim: "#9DB8F5", stripe: "#FFFFFF" },
  "ac-sleeper-bus": { kind: "sleeper", body: "#10204A", glass: "#7FA6E8", trim: "#2B3F73", stripe: "var(--brand-gold)" },
  "volvo-bus": { kind: "coach", body: "#FFFFFF", glass: "#13224B", trim: "#D5DCE8", stripe: "var(--brand-navy)" },
};

function Wheel({ cx, cy = 148, r = 24 }: { cx: number; cy?: number; r?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#0F172A" />
      <circle cx={cx} cy={cy} r={r * 0.58} fill="#CBD5E1" />
      <circle cx={cx} cy={cy} r={r * 0.22} fill="#475569" />
    </g>
  );
}

function Shape({ s }: { s: Style }) {
  switch (s.kind) {
    case "van":
      return (
        <>
          <path d="M34 142V76Q34 60 50 60H298Q318 60 332 78L364 114Q372 124 372 136V142Q372 150 364 150H42Q34 150 34 142Z" fill={s.body} />
          <path d="M304 72H330L358 108H304Z" fill={s.glass} />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={58 + i * 60} y={74} width={50} height={34} rx={7} fill={s.glass} />
          ))}
          <rect x={34} y={118} width={338} height={7} fill={s.stripe} />
          <rect x={34} y={128} width={338} height={22} rx={6} fill={s.trim} opacity={0.55} />
          <rect x={362} y={118} width={10} height={9} rx={2} fill="#FDE68A" />
          <Wheel cx={104} />
          <Wheel cx={300} />
        </>
      );
    case "mpv":
      return (
        <>
          <path d="M28 142V114Q28 100 44 96L96 90Q120 56 162 54H260Q292 56 314 88L352 96Q374 100 374 120V142Q374 150 366 150H36Q28 150 28 142Z" fill={s.body} />
          <path d="M118 90L136 66H184V90Z" fill={s.glass} />
          <path d="M192 90V66H250Q268 68 284 90Z" fill={s.glass} />
          <rect x={28} y={112} width={346} height={5} fill={s.stripe} opacity={0.9} />
          <rect x={28} y={128} width={346} height={22} rx={6} fill="#000" opacity={0.22} />
          <rect x={364} y={112} width={10} height={9} rx={2} fill="#FDE68A" />
          <rect x={28} y={110} width={9} height={8} rx={2} fill="#F87171" />
          <Wheel cx={104} />
          <Wheel cx={298} />
        </>
      );
    case "hatch":
      return (
        <>
          <path d="M24 142V120Q24 106 40 102L102 96Q126 66 164 64H248Q282 66 304 94L354 102Q374 106 374 124V142Q374 150 366 150H32Q24 150 24 142Z" fill={s.body} />
          <path d="M124 94L142 74H190V94Z" fill={s.glass} />
          <path d="M198 94V74H244Q262 76 280 94Z" fill={s.glass} />
          <rect x={24} y={116} width={350} height={4} fill={s.stripe} opacity={0.85} />
          <rect x={24} y={130} width={350} height={20} rx={6} fill="#000" opacity={0.18} />
          <rect x={364} y={114} width={10} height={9} rx={2} fill="#FDE68A" />
          <rect x={24} y={112} width={8} height={8} rx={2} fill="#F87171" />
          <Wheel cx={100} r={23} />
          <Wheel cx={294} r={23} />
        </>
      );
    case "coach":
      return (
        <>
          <path d="M20 142V58Q20 44 34 44H322Q346 44 358 74L378 114Q384 124 384 136V142Q384 150 376 150H28Q20 150 20 142Z" fill={s.body} stroke="#E2E8F0" strokeWidth={1.5} />
          <rect x={36} y={58} width={282} height={42} rx={8} fill={s.glass} />
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={54 + i * 56} y={58} width={4} height={42} fill={s.body} />
          ))}
          <path d="M326 56H336Q348 58 356 78L368 102H326Z" fill={s.glass} />
          <rect x={20} y={108} width={364} height={9} fill={s.stripe} />
          <rect x={20} y={113} width={364} height={3} fill="var(--brand-gold)" />
          <rect x={60} y={122} width={70} height={22} rx={4} fill={s.trim} />
          <rect x={140} y={122} width={70} height={22} rx={4} fill={s.trim} />
          <rect x={374} y={116} width={10} height={9} rx={2} fill="#FDE68A" />
          <Wheel cx={92} r={25} />
          <Wheel cx={300} r={25} />
        </>
      );
    case "sleeper":
      return (
        <>
          <path d="M20 142V52Q20 38 34 38H322Q346 38 358 70L378 112Q384 122 384 134V142Q384 150 376 150H28Q20 150 20 142Z" fill={s.body} />
          {[0, 1, 2, 3, 4].map((i) => (
            <g key={i}>
              <rect x={38 + i * 56} y={50} width={46} height={24} rx={6} fill={s.glass} opacity={0.9} />
              <rect x={38 + i * 56} y={80} width={46} height={24} rx={6} fill={s.glass} opacity={0.7} />
            </g>
          ))}
          <path d="M326 50H336Q348 52 356 74L368 100H326Z" fill={s.glass} opacity={0.9} />
          <rect x={20} y={110} width={364} height={7} fill={s.stripe} />
          <rect x={20} y={122} width={364} height={28} rx={6} fill={s.trim} opacity={0.7} />
          <rect x={374} y={114} width={10} height={9} rx={2} fill="#FDE68A" />
          <Wheel cx={92} r={25} />
          <Wheel cx={300} r={25} />
        </>
      );
  }
}

export function VehicleArt({ id, className }: { id: VehicleId; className?: string }) {
  const s = STYLES[id];
  return (
    <svg viewBox="0 0 400 190" role="img" aria-hidden="true" focusable="false" className={className} preserveAspectRatio="xMidYMid meet">
      <ellipse cx={200} cy={170} rx={168} ry={9} fill="#0B132B" opacity={0.16} />
      <Shape s={s} />
    </svg>
  );
}
