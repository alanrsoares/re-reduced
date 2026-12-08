import type { ReactNode } from "react";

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
  return (
    <Figure caption="Partial returns write only changed signals — unrelated leaves bail out structurally.">
      <svg
        viewBox="0 0 680 220"
        fill="none"
        className="w-full max-w-[680px] text-fd-foreground"
        role="img"
        aria-label="Action updates only the changed signal; only the subscribed component re-renders"
      >
        {/* Action box */}
        <rect
          x="16"
          y="74"
          width="148"
          height="72"
          rx="10"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="90"
          y="98"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[11px] font-semibold"
        >
          store.actions.add(1)
        </text>
        <line
          x1="32"
          y1="108"
          x2="148"
          y2="108"
          stroke="#EF5C4C"
          strokeOpacity="0.25"
          strokeWidth="1"
        />
        <text
          x="90"
          y="128"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.75"
          className="font-mono text-[11px]"
        >
          {"=> { count: s.count + 1 }"}
        </text>

        {/* Arrow: Action -> Store */}
        <path
          d="M164 110 H218"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M212 105 L218 110 L212 115"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <text
          x="191"
          y="99"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-mono text-[9.5px]"
        >
          O(1)
        </text>

        {/* Store container */}
        <rect
          x="224"
          y="20"
          width="184"
          height="180"
          rx="12"
          stroke="currentColor"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <text
          x="316"
          y="42"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.7"
          className="font-mono text-[10.5px] font-semibold tracking-wider"
        >
          STORE (PER-FIELD SIGNALS)
        </text>
        <line
          x1="240"
          y1="52"
          x2="392"
          y2="52"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1"
        />

        {/* Signal 1: $count (changed) */}
        <rect
          x="240"
          y="64"
          width="152"
          height="34"
          rx="7"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.08"
        />
        <circle cx="255" cy="81" r="3.5" fill="#EF5C4C" />
        <text
          x="266"
          y="85"
          fill="currentColor"
          className="font-mono text-[11.5px] font-semibold"
        >
          $count
        </text>
        <text
          x="380"
          y="85"
          textAnchor="end"
          fill="#EF5C4C"
          className="font-mono text-[10.5px]"
        >
          write
        </text>

        {/* Signal 2: $draft (unchanged) */}
        <rect
          x="240"
          y="108"
          width="152"
          height="34"
          rx="7"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.25"
        />
        <circle
          cx="255"
          cy="125"
          r="3"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="1.25"
        />
        <text
          x="266"
          y="129"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-mono text-[11.5px]"
        >
          $draft
        </text>
        <text
          x="380"
          y="129"
          textAnchor="end"
          fill="currentColor"
          fillOpacity="0.4"
          className="font-mono text-[10px]"
        >
          untouched
        </text>

        {/* Signal 3: $filter (unchanged) */}
        <rect
          x="240"
          y="152"
          width="152"
          height="34"
          rx="7"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.25"
        />
        <circle
          cx="255"
          cy="169"
          r="3"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="1.25"
        />
        <text
          x="266"
          y="173"
          fill="currentColor"
          fillOpacity="0.55"
          className="font-mono text-[11.5px]"
        >
          $filter
        </text>
        <text
          x="380"
          y="173"
          textAnchor="end"
          fill="currentColor"
          fillOpacity="0.4"
          className="font-mono text-[10px]"
        >
          untouched
        </text>

        {/* Connectors to components */}
        <path
          d="M392 81 H478"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M472 76 L478 81 L472 86"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M392 125 H478"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.25"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />
        <path
          d="M392 169 H478"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.25"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />

        {/* Component 1: Re-renders */}
        <rect
          x="484"
          y="60"
          width="180"
          height="42"
          rx="9"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="498"
          y="78"
          fill="currentColor"
          className="font-mono text-[11px] font-semibold"
        >
          &lt;CountBadge /&gt;
        </text>
        <text
          x="498"
          y="93"
          fill="#EF5C4C"
          className="font-sans text-[10.5px] font-medium"
        >
          re-renders
        </text>

        {/* Component 2: Bails out */}
        <rect
          x="484"
          y="108"
          width="180"
          height="34"
          rx="9"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.25"
          strokeDasharray="4 3"
        />
        <text
          x="498"
          y="129"
          fill="currentColor"
          fillOpacity="0.5"
          className="font-mono text-[11px]"
        >
          &lt;DraftInput /&gt; · bails out
        </text>

        {/* Component 3: Bails out */}
        <rect
          x="484"
          y="152"
          width="180"
          height="34"
          rx="9"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.25"
          strokeDasharray="4 3"
        />
        <text
          x="498"
          y="173"
          fill="currentColor"
          fillOpacity="0.5"
          className="font-mono text-[11px]"
        >
          &lt;FilterTabs /&gt; · bails out
        </text>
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
        viewBox="0 0 680 236"
        fill="none"
        className="w-full max-w-[680px] text-fd-foreground"
        role="img"
        aria-label="Pure container emits effect intents to an interpreter, which executes I/O and dispatches result actions back"
      >
        {/* Left zone: Pure Container */}
        <rect
          x="16"
          y="18"
          width="302"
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

        <path
          d="M146 79 H182"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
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
          width="114"
          height="42"
          rx="8"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="243"
          y="76"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[11px] font-semibold"
        >
          Reaction
        </text>
        <text
          x="243"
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
          width="266"
          height="44"
          rx="8"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1.25"
          strokeDasharray="4 3"
        />
        <text
          x="167"
          y="171"
          textAnchor="middle"
          fill="currentColor"
          className="font-mono text-[11px]"
        >
          actions.loaded(items)
        </text>
        <text
          x="167"
          y="186"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.5"
          className="font-sans text-[10px]"
        >
          results re-enter as typed actions
        </text>

        {/* Arrow from re-entry up to Action */}
        <path
          d="M90 152 V106"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.4"
          strokeLinecap="round"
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
        <line
          x1="348"
          y1="14"
          x2="348"
          y2="222"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />

        {/* Right zone: Adapter / Interpreters */}
        <rect
          x="378"
          y="18"
          width="286"
          height="200"
          rx="12"
          stroke="currentColor"
          strokeOpacity="0.3"
          strokeWidth="1.5"
        />
        <text
          x="394"
          y="40"
          fill="currentColor"
          fillOpacity="0.65"
          className="font-mono text-[10px] font-semibold tracking-wider"
        >
          INTERPRETER REGISTRY (I/O)
        </text>

        {/* Interpreter box */}
        <rect
          x="396"
          y="58"
          width="250"
          height="54"
          rx="8"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="521"
          y="78"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[11px] font-semibold"
        >
          interpreters[intent.kind]
        </text>
        <text
          x="521"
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
          x="396"
          y="152"
          width="250"
          height="44"
          rx="8"
          stroke="currentColor"
          strokeOpacity="0.25"
          strokeWidth="1.25"
        />
        <text
          x="521"
          y="171"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.8"
          className="font-mono text-[10.5px]"
        >
          AbortSignal + cleanup()
        </text>
        <text
          x="521"
          y="186"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.5"
          className="font-sans text-[10px]"
        >
          aborts in-flight work on unmount
        </text>

        {/* Top arrow: Reaction -> Interpreter (Intent data) */}
        <path
          d="M300 79 H390"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M385 74.5 L390.5 79 L385 83.5"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="312"
          y="53"
          width="72"
          height="19"
          rx="9.5"
          fill="var(--color-fd-card, #ffffff)"
          stroke="#EF5C4C"
          strokeWidth="1.2"
        />
        <text
          x="348"
          y="66"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[9.5px] font-semibold"
        >
          Intent
        </text>

        {/* Return arrow: Interpreter -> Re-entry action */}
        <path
          d="M521 112 V134 H348 V174 H306"
          stroke="currentColor"
          strokeOpacity="0.55"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M311 169.5 L305.5 174 L311 178.5"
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
        viewBox="0 0 680 206"
        fill="none"
        className="w-full max-w-[680px] text-fd-foreground"
        role="img"
        aria-label="A single defineContainer core connects to React, Preact, and headless adapters"
      >
        {/* Left: Core Definition */}
        <rect
          x="18"
          y="46"
          width="224"
          height="114"
          rx="12"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          fill="#EF5C4C"
          fillOpacity="0.06"
        />
        <text
          x="130"
          y="74"
          textAnchor="middle"
          fill="#EF5C4C"
          className="font-mono text-[11.5px] font-semibold"
        >
          defineContainer(name, def)
        </text>
        <line
          x1="36"
          y1="86"
          x2="224"
          y2="86"
          stroke="#EF5C4C"
          strokeOpacity="0.25"
          strokeWidth="1"
        />
        <text
          x="130"
          y="108"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.8"
          className="font-mono text-[10.5px]"
        >
          state · actions · derive · effects
        </text>
        <text
          x="130"
          y="132"
          textAnchor="middle"
          fill="currentColor"
          fillOpacity="0.5"
          className="font-sans text-[10.5px]"
        >
          pure TypeScript · zero renderer imports
        </text>

        {/* Branching monoline paths */}
        <path
          d="M242 103 H310 C334 103 334 42 362 42 H396"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M242 103 H396"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M242 103 H310 C334 103 334 164 362 164 H396"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="242" cy="103" r="3" fill="#EF5C4C" />

        {/* Right 1: React */}
        <rect
          x="402"
          y="18"
          width="260"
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
          width="260"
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
          native @preact/signals · fine-grained
        </text>

        {/* Right 3: Headless */}
        <rect
          x="402"
          y="140"
          width="260"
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
        <path
          d="M286 106 H342"
          stroke="#EF5C4C"
          strokeWidth="1.5"
          strokeLinecap="round"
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
        <path
          d="M509 96 V114 M436 114 H582 M436 114 V130 M582 114 V130"
          stroke="currentColor"
          strokeOpacity="0.38"
          strokeWidth="1.4"
          strokeLinecap="round"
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
