import type { CSSProperties, ReactNode } from "react";

function FlowPath({
  d,
  stroke,
  baseOpacity = 0.28,
  pulseOpacity = 1,
  strokeWidth = 1.5,
  duration = "2.2s",
  delay = "0s",
}: {
  d: string;
  stroke: string;
  baseOpacity?: number;
  pulseOpacity?: number;
  strokeWidth?: number;
  duration?: string;
  delay?: string;
}) {
  return (
    <>
      <path
        d={d}
        stroke={stroke}
        strokeOpacity={baseOpacity}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={d}
        pathLength={100}
        stroke={stroke}
        strokeOpacity={pulseOpacity}
        strokeWidth={strokeWidth + 0.35}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="rr-flow-line"
        style={
          {
            "--rr-flow-duration": duration,
            "--rr-flow-delay": delay,
          } as CSSProperties
        }
      />
    </>
  );
}

function Figure({
  caption,
  children,
}: {
  caption: string;
  children: ReactNode;
}) {
  return (
    <figure className="my-6 overflow-hidden rounded-xl border border-fd-border bg-fd-card/60">
      <div className="flex items-center justify-center px-4 py-6 sm:px-8 sm:py-8">
        {children}
      </div>
      <figcaption className="border-t border-fd-border/70 bg-fd-secondary/30 px-4 py-2.5 text-center text-xs text-fd-muted-foreground">
        {caption}
      </figcaption>
    </figure>
  );
}

/**
 * Core Concepts — Per-field signals & selective re-renders.
 * Shows an action returning a partial key `{ count }`, updating only `$count`,
 * while sibling signals and components stay untouched.
 */
export function PerFieldSignalsIllustration() {
  const accent = "#EF5C4C";
  // Signal rows and subscriber rows share y-centers, so the hot path
  // (action → $count → <CountBadge />) reads as one straight line.
  const hot = 74;
  const idle = [
    { cy: 120, signal: "$draft", component: "<DraftInput />" },
    { cy: 166, signal: "$filter", component: "<FilterTabs />" },
  ] as const;

  return (
    <Figure caption="Partial returns write only changed signals — unrelated leaves bail out structurally.">
      <svg
        viewBox="0 0 720 208"
        fill="none"
        className="w-full max-w-[720px] text-fd-foreground"
        role="img"
        aria-label="Action updates only the changed signal; only the subscribed component re-renders"
      >
        {/* ── Action ───────────────────────────────────── */}
        <rect
          x="12"
          y="32"
          width="196"
          height="84"
          rx="10"
          stroke={accent}
          strokeWidth="1.5"
          fill={accent}
          fillOpacity="0.06"
        />
        <text
          x="26"
          y="52"
          fill="currentColor"
          fillOpacity="0.45"
          className="font-mono text-[9px] font-semibold tracking-[0.14em]"
        >
          ACTION
        </text>
        <text
          x="26"
          y={hot + 4}
          fill={accent}
          className="font-mono text-[11.5px] font-semibold"
        >
          store.actions.add(1)
        </text>
        <text x="26" y="100" className="font-mono text-[10.5px]">
          <tspan fill="currentColor" fillOpacity="0.55">
            {"=> { "}
          </tspan>
          <tspan fill={accent} fontWeight={600}>
            count
          </tspan>
          <tspan fill="currentColor" fillOpacity="0.55">
            {": s.count + 1 }"}
          </tspan>
        </text>

        {/* Arrow: action → $count (crosses the store boundary) */}
        <FlowPath
          d={`M208 ${hot} H277`}
          stroke={accent}
          baseOpacity={0.35}
          duration="1.8s"
        />
        <path
          d={`M272 ${hot - 5} L277 ${hot} L272 ${hot + 5}`}
          stroke={accent}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="235"
          y={hot - 8}
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.5"
          className="font-mono text-[9.5px]"
        >
          O(1)
        </text>

        {/* ── Store ────────────────────────────────────── */}
        <rect
          x="262"
          y="8"
          width="200"
          height="192"
          rx="12"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1.5"
        />
        <text
          x="278"
          y="32"
          fill="currentColor"
          fillOpacity="0.7"
          className="font-mono text-[10px] font-semibold tracking-[0.14em]"
        >
          STORE
        </text>
        <text
          x="446"
          y="32"
          textAnchor="end"
          fill="currentColor"
          fillOpacity="0.45"
          className="font-sans text-[10px]"
        >
          per-field signals
        </text>
        <line
          x1="278"
          y1="44"
          x2="446"
          y2="44"
          stroke="currentColor"
          strokeOpacity="0.12"
          strokeWidth="1"
        />

        {/* $count — written */}
        <rect
          x="278"
          y={hot - 18}
          width="168"
          height="36"
          rx="7"
          stroke={accent}
          strokeWidth="1.5"
          fill={accent}
          fillOpacity="0.08"
        />
        <circle cx="294" cy={hot} r="7" fill={accent} fillOpacity="0.18" />
        <circle cx="294" cy={hot} r="3.5" fill={accent} />
        <text
          x="306"
          y={hot + 4}
          fill="currentColor"
          className="font-mono text-[11.5px] font-semibold"
        >
          $count
        </text>
        <text
          x="434"
          y={hot + 4}
          textAnchor="end"
          fill={accent}
          className="font-mono text-[10.5px]"
        >
          write
        </text>

        {/* $draft / $filter — untouched */}
        {idle.map(({ cy, signal }) => (
          <g key={signal}>
            <rect
              x="278"
              y={cy - 18}
              width="168"
              height="36"
              rx="7"
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeWidth="1.25"
            />
            <circle
              cx="294"
              cy={cy}
              r="3"
              stroke="currentColor"
              strokeOpacity="0.4"
              strokeWidth="1.25"
            />
            <text
              x="306"
              y={cy + 4}
              fill="currentColor"
              fillOpacity="0.55"
              className="font-mono text-[11.5px]"
            >
              {signal}
            </text>
            <text
              x="434"
              y={cy + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity="0.4"
              className="font-mono text-[10px]"
            >
              untouched
            </text>
          </g>
        ))}

        {/* ── Subscribers ──────────────────────────────── */}
        <text
          x="504"
          y="32"
          fill="currentColor"
          fillOpacity="0.45"
          className="font-mono text-[10px] font-semibold tracking-[0.14em]"
        >
          SUBSCRIBERS
        </text>

        {/* $count → <CountBadge /> */}
        <FlowPath
          d={`M446 ${hot} H503`}
          stroke={accent}
          baseOpacity={0.35}
          duration="1.8s"
          delay="0.55s"
        />
        <path
          d={`M498 ${hot - 5} L503 ${hot} L498 ${hot + 5}`}
          stroke={accent}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="504"
          y={hot - 18}
          width="204"
          height="36"
          rx="9"
          stroke={accent}
          strokeWidth="1.5"
          fill={accent}
          fillOpacity="0.06"
        />
        <text
          x="518"
          y={hot + 4}
          fill="currentColor"
          className="font-mono text-[11px] font-semibold"
        >
          &lt;CountBadge /&gt;
        </text>
        <rect
          x="626"
          y={hot - 9}
          width="70"
          height="18"
          rx="9"
          fill={accent}
          fillOpacity="0.14"
        />
        <text
          x="661"
          y={hot + 3.5}
          textAnchor="middle"
          fill={accent}
          className="font-sans text-[10px] font-medium"
        >
          re-renders
        </text>

        {/* Idle signals → bailed-out subscribers (stop tick = no propagation) */}
        {idle.map(({ cy, component }) => (
          <g key={component}>
            <path
              d={`M446 ${cy} H490`}
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeWidth="1.25"
              strokeDasharray="3 4"
              strokeLinecap="round"
            />
            <path
              d={`M496 ${cy - 5} V${cy + 5}`}
              stroke="currentColor"
              strokeOpacity="0.35"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <rect
              x="504"
              y={cy - 18}
              width="204"
              height="36"
              rx="9"
              stroke="currentColor"
              strokeOpacity="0.22"
              strokeWidth="1.25"
              strokeDasharray="4 3"
            />
            <text
              x="518"
              y={cy + 4}
              fill="currentColor"
              fillOpacity="0.55"
              className="font-mono text-[11px]"
            >
              {component}
            </text>
            <text
              x="694"
              y={cy + 4}
              textAnchor="end"
              fill="currentColor"
              fillOpacity="0.4"
              className="font-sans text-[10px]"
            >
              bails out
            </text>
          </g>
        ))}
      </svg>
    </Figure>
  );
}

/**
 * Effects & Intents — Unidirectional pure-core + interpreter loop.
 * Shows the dashed purity boundary between pure container transitions/reactions
 * and the adapter's interpreters performing I/O and dispatching results back.
 */
export function EffectsLoopIllustration() {
  return (
    <Figure caption="Containers emit plain-data intents across the purity boundary; interpreters run I/O and feed results back as actions.">
      <svg
        viewBox="0 0 720 236"
        fill="none"
        className="w-full max-w-[720px] text-fd-foreground"
        role="img"
        aria-label="Pure container emits effect intents to an interpreter, which executes I/O and dispatches result actions back"
      >
        {/* Left zone: Pure Container */}
        <rect
          x="16"
          y="18"
          width="322"
          height="200"
          rx="12"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1.5"
        />
        <text
          x="32"
          y="40"
          fill="currentColor"
          fillOpacity="0.65"
          className="font-mono text-[10px] font-semibold tracking-wider"
        >
          PURE CORE (NO I/O)
        </text>

        {/* Action -> State -> Reaction boxes */}
        <rect
          x="34"
          y="58"
          width="112"
          height="42"
          rx="8"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.4"
        />
        <text
          x="90"
          y="76"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[11px] font-semibold"
        >
          Action
        </text>
        <text
          x="90"
          y="91"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-mono text-[9.5px]"
        >
          commit state
        </text>

        <FlowPath
          d="M146 79 H182"
          stroke="currentColor"
          baseOpacity={0.25}
          pulseOpacity={0.75}
          duration="2.4s"
          delay="0s"
        />
        <path
          d="M177 74.5 L182.5 79 L177 83.5"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <rect
          x="186"
          y="58"
          width="134"
          height="42"
          rx="8"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="253"
          y="76"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[11px] font-semibold"
        >
          Reaction
        </text>
        <text
          x="253"
          y="91"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.65"
          className="font-mono text-[9.5px]"
        >
          onAction / onChange
        </text>

        {/* Re-entry action box at bottom left */}
        <rect
          x="34"
          y="152"
          width="286"
          height="44"
          rx="8"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1.25"
          strokeDasharray="4 3"
        />
        <text
          x="177"
          y="171"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[11px]"
        >
          actions.loaded(items)
        </text>
        <text
          x="177"
          y="186"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.5"
          className="font-sans text-[10px]"
        >
          results re-enter as typed actions
        </text>

        {/* Arrow from re-entry up to Action */}
        <FlowPath
          d="M90 152 V106"
          stroke="currentColor"
          baseOpacity={0.25}
          pulseOpacity={0.75}
          strokeWidth={1.4}
          duration="2.4s"
          delay="1.55s"
        />
        <path
          d="M85.5 111 L90 105.5 L94.5 111"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Purity boundary dashed line */}
        {/* Gap leaves room for the Intent label where data crosses. */}
        <path
          d="M368 14 V54 M368 88 V222"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />

        {/* Right zone: Adapter / Interpreters */}
        <rect
          x="398"
          y="18"
          width="306"
          height="200"
          rx="12"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1.5"
        />
        <text
          x="414"
          y="40"
          fill="currentColor"
          fillOpacity="0.65"
          className="font-mono text-[10px] font-semibold tracking-wider"
        >
          INTERPRETER REGISTRY (I/O)
        </text>

        {/* Interpreter box */}
        <rect
          x="416"
          y="58"
          width="270"
          height="54"
          rx="8"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="551"
          y="78"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[11px] font-semibold"
        >
          interpreters[intent.kind]
        </text>
        <text
          x="551"
          y="96"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.65"
          className="font-mono text-[10px]"
        >
          TanStack Query · timers · storage
        </text>

        {/* AbortSignal pill */}
        <rect
          x="470"
          y="152"
          width="216"
          height="44"
          rx="8"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1.25"
        />
        <text
          x="578"
          y="171"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.8"
          className="font-mono text-[10.5px]"
        >
          AbortSignal + cleanup()
        </text>
        <text
          x="578"
          y="186"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.5"
          className="font-sans text-[10px]"
        >
          aborts in-flight work on unmount
        </text>

        {/* Top arrow: Reaction -> Interpreter (Intent data) */}
        <FlowPath
          d="M320 79 H410"
          stroke="#EF5C4C"
          baseOpacity={0.35}
          duration="2.4s"
          delay="0.4s"
        />
        <path
          d="M405 74.5 L410.5 79 L405 83.5"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="368"
          y="71"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[9.5px] font-semibold tracking-wider"
        >
          INTENT
        </text>

        {/* Return arrow: Interpreter -> Re-entry action */}
        <FlowPath
          d="M436 112 V166 Q436 174 428 174 H326"
          stroke="currentColor"
          baseOpacity={0.25}
          pulseOpacity={0.8}
          duration="2.4s"
          delay="0.95s"
        />
        <path
          d="M331 169.5 L325.5 174 L331 178.5"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </Figure>
  );
}

/**
 * Multi-Renderer — One Container Definition powering React, Preact, and headless runtimes.
 */
export function MultiRendererIllustration() {
  return (
    <Figure caption="One framework-agnostic Container Definition runs unchanged across React, Preact, and headless runtimes.">
      <svg
        viewBox="0 0 720 206"
        fill="none"
        className="w-full max-w-[720px] text-fd-foreground"
        role="img"
        aria-label="A single defineContainer core connects to React, Preact, and headless adapters"
      >
        {/* Left: Core Definition */}
        <rect
          x="14"
          y="46"
          width="244"
          height="114"
          rx="12"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="136"
          y="74"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[11.5px] font-semibold"
        >
          defineContainer(name, def)
        </text>
        <line
          x1="32"
          y1="86"
          x2="240"
          y2="86"
          stroke="#EF5C4C"
          strokeOpacity="0.25"
          strokeWidth="1"
        />
        <text
          x="136"
          y="108"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.8"
          className="font-mono text-[10.5px]"
        >
          state · actions · derive · effects
        </text>
        <text
          x="136"
          y="132"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.5"
          className="font-sans text-[10.5px]"
        >
          pure TypeScript · zero renderer imports
        </text>

        {/* Branching monoline paths */}
        <FlowPath
          d="M318 103 C342 103 342 42 366 42 H396"
          stroke="currentColor"
          baseOpacity={0.25}
          pulseOpacity={0.75}
          duration="2.2s"
          delay="0.45s"
        />
        <FlowPath
          d="M258 103 H396"
          stroke="#EF5C4C"
          baseOpacity={0.35}
          duration="2.2s"
          delay="0s"
        />
        <FlowPath
          d="M318 103 C342 103 342 164 366 164 H396"
          stroke="currentColor"
          baseOpacity={0.25}
          pulseOpacity={0.75}
          duration="2.2s"
          delay="0.45s"
        />
        <circle cx="258" cy="103" r="3" fill="#EF5C4C" />

        {/* Right 1: React */}
        <rect
          x="402"
          y="18"
          width="300"
          height="48"
          rx="10"
          stroke="currentColor"
          strokeOpacity="0.32"
          strokeWidth="1.4"
        />
        <text
          x="418"
          y="39"
          fill="currentColor"
          className="font-mono text-[11.5px] font-semibold"
        >
          @re-reduced/react
        </text>
        <text
          x="418"
          y="55"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-mono text-[10px]"
        >
          useSyncExternalStore · tearing-safe
        </text>

        {/* Right 2: Preact */}
        <rect
          x="402"
          y="79"
          width="300"
          height="48"
          rx="10"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="418"
          y="100"
          fill="#EF5C4C"
          className="font-mono text-[11.5px] font-semibold"
        >
          @re-reduced/preact
        </text>
        <text
          x="418"
          y="116"
          fill="currentColor"
          fillOpacity="0.65"
          className="font-mono text-[10px]"
        >
          fine-grained hooks · zero extra deps
        </text>

        {/* Right 3: Headless */}
        <rect
          x="402"
          y="140"
          width="300"
          height="48"
          rx="10"
          stroke="currentColor"
          strokeOpacity="0.32"
          strokeWidth="1.4"
          strokeDasharray="4 3"
        />
        <text
          x="418"
          y="161"
          fill="currentColor"
          className="font-mono text-[11.5px] font-semibold"
        >
          @re-reduced/core
        </text>
        <text
          x="418"
          y="177"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-mono text-[10px]"
        >
          createContainer() · scripts, workers, tests
        </text>
      </svg>
    </Figure>
  );
}

/**
 * Local-first to Lifted — Component-scoped Store vs Provider subtree.
 */
export function LocalToLiftedIllustration() {
  return (
    <Figure caption="Start local with useContainer; lift to a subtree with createContainerContext when siblings need the same Store.">
      <svg
        viewBox="0 0 680 212"
        fill="none"
        className="w-full max-w-[680px] text-fd-foreground"
        role="img"
        aria-label="Local component-scoped Store on the left, lifted Provider subtree on the right"
      >
        {/* Left: Local */}
        <rect
          x="18"
          y="20"
          width="254"
          height="172"
          rx="12"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1.5"
        />
        <text
          x="145"
          y="42"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.65"
          className="font-mono text-[10px] font-semibold tracking-wider"
        >
          1. LOCAL-FIRST
        </text>

        <rect
          x="52"
          y="60"
          width="186"
          height="108"
          rx="10"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.4"
        />
        <text
          x="145"
          y="82"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[11.5px] font-semibold"
        >
          &lt;Counter /&gt;
        </text>
        <rect
          x="74"
          y="96"
          width="142"
          height="54"
          rx="8"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="145"
          y="118"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[10.5px] font-semibold"
        >
          useContainer(def)
        </text>
        <text
          x="145"
          y="136"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.6"
          className="font-sans text-[10px]"
        >
          disposed on unmount
        </text>

        {/* Transition arrow */}
        <FlowPath
          d="M286 106 H342"
          stroke="#EF5C4C"
          baseOpacity={0.35}
          duration="1.8s"
        />
        <path
          d="M336 101 L342 106 L336 111"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="314"
          y="95"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-mono text-[9.5px]"
        >
          lift
        </text>

        {/* Right: Lifted via Context */}
        <rect
          x="356"
          y="20"
          width="306"
          height="172"
          rx="12"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1.5"
        />
        <text
          x="509"
          y="42"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.65"
          className="font-mono text-[10px] font-semibold tracking-wider"
        >
          2. LIFTED SUBTREE (CONTEXT)
        </text>

        {/* Provider */}
        <rect
          x="412"
          y="56"
          width="194"
          height="40"
          rx="8"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="509"
          y="74"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[10.5px] font-semibold"
        >
          &lt;Ctx.Provider init=&#123;…&#125;&gt;
        </text>
        <text
          x="509"
          y="88"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.6"
          className="font-sans text-[9.5px]"
        >
          owns one signal-backed Store
        </text>

        {/* Tree edges */}
        <FlowPath
          d="M509 96 V114 H436 V130"
          stroke="currentColor"
          baseOpacity={0.25}
          pulseOpacity={0.7}
          strokeWidth={1.4}
          duration="2.2s"
          delay="0.3s"
        />
        <FlowPath
          d="M509 96 V114 H582 V130"
          stroke="#EF5C4C"
          baseOpacity={0.32}
          strokeWidth={1.4}
          duration="2.2s"
          delay="0s"
        />

        {/* Leaf A */}
        <rect
          x="374"
          y="130"
          width="124"
          height="44"
          rx="8"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.35"
        />
        <text
          x="436"
          y="149"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[10.5px] font-semibold"
        >
          &lt;Toolbar /&gt;
        </text>
        <text
          x="436"
          y="164"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-mono text-[9.5px]"
        >
          Ctx.useActions()
        </text>

        {/* Leaf B */}
        <rect
          x="520"
          y="130"
          width="124"
          height="44"
          rx="8"
          stroke="#EF5C4C"
          strokeWidth="1.35"
          fill="#EF5C4C"
          fillOpacity="0.04"
        />
        <text
          x="582"
          y="149"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[10.5px] font-semibold"
        >
          &lt;Summary /&gt;
        </text>
        <text
          x="582"
          y="164"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[9.5px]"
        >
          Ctx.useSelect(…)
        </text>
      </svg>
    </Figure>
  );
}

/**
 * Testing — 4-layer testing stack showing why most tests need zero DOM.
 */
export function TestingStackIllustration() {
  return (
    <Figure caption="Most behavior lives in the pure core and tests without a DOM; renderer tests stay thin.">
      <svg
        viewBox="0 0 680 220"
        fill="none"
        className="w-full max-w-[680px] text-fd-foreground"
        role="img"
        aria-label="Four-layer testing stack: pure container tests at the wide base, effect intents, compile-time type tests, and thin renderer tests at the top"
      >
        {/* Layer 4 (top): Renderer */}
        <rect
          x="210"
          y="18"
          width="260"
          height="38"
          rx="8"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1.35"
          strokeDasharray="4 3"
        />
        <text
          x="340"
          y="36"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[10.5px] font-semibold"
        >
          4. Renderer &amp; render counts
        </text>
        <text
          x="340"
          y="49"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-sans text-[9.5px]"
        >
          testing-library + happy-dom (thin)
        </text>

        {/* Layer 3: Type tests */}
        <rect
          x="156"
          y="66"
          width="368"
          height="38"
          rx="8"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.35"
        />
        <text
          x="340"
          y="84"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[10.5px] font-semibold"
        >
          3. Compile-time inference contracts
        </text>
        <text
          x="340"
          y="97"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-sans text-[9.5px]"
        >
          ts-expect + tsc · zero runtime cost
        </text>

        {/* Layer 2: Effects */}
        <rect
          x="102"
          y="114"
          width="476"
          height="38"
          rx="8"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.4"
        />
        <text
          x="340"
          y="132"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[10.5px] font-semibold"
        >
          2. Effect intents &amp; result paths
        </text>
        <text
          x="340"
          y="145"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.6"
          className="font-sans text-[9.5px]"
        >
          createTestStore() · inspect store.intents · no network or timers
        </text>

        {/* Layer 1 (base): Pure container */}
        <rect
          x="48"
          y="162"
          width="584"
          height="42"
          rx="9"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.07"
        />
        <text
          x="340"
          y="180"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[11px] font-semibold"
        >
          1. Pure transitions &amp; derivations — createContainer()
        </text>
        <text
          x="340"
          y="195"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.65"
          className="font-sans text-[10px]"
        >
          no DOM · no Provider · no renderHook · bulk of your logic
        </text>
      </svg>
    </Figure>
  );
}
