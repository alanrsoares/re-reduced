import { ArrowRight, Layers, ShieldCheck, Workflow, Zap } from "lucide-react";
import Link from "next/link";
import { CodeTabs } from "@/components/code-tabs";
import { PerFieldSignalsIllustration } from "@/components/illustrations";
import { Logo } from "@/components/logo";
import { TwoslashSnippet } from "@/components/twoslash-snippet";
import { gitConfig } from "@/lib/shared";
import { snippets } from "@/lib/snippets.generated";

// File tabs for the landing-page code frame — each maps to a generated,
// type-checked snippet module (packages/demos/src/snippets/*).
const examples = [
  { id: "counter", filename: "counter.ts", lang: "ts" },
  { id: "counter-component", filename: "Counter.tsx", lang: "tsx" },
  { id: "users", filename: "users.ts", lang: "ts" },
] as const;

const features = [
  {
    icon: Zap,
    title: "Per-field signals, zero spread tax",
    body: "Each top-level state key is its own signal. Actions return only the keys they change, so dispatch stays O(changed keys) and unrelated leaves bail out automatically.",
  },
  {
    icon: ShieldCheck,
    title: "Inferred from top to bottom",
    body: "One defineContainer call infers state, action payloads, derivations, and the effect-intent union. Missing an interpreter is a compile error — with zero any.",
  },
  {
    icon: Workflow,
    title: "Declarative effects as data",
    body: "Reactions emit plain-data intents instead of running I/O inline. Adapters execute them and feed results back as actions, so your container tests cleanly with no DOM.",
  },
  {
    icon: Layers,
    title: "Local-first, multi-renderer",
    body: "Scope a Store to a component, lift it to a Provider when siblings need it, and run the exact same Container Definition in React, Preact, or headless workers.",
  },
];

export default function HomePage() {
  return (
    <main className="flex flex-1 flex-col items-center px-4">
      {/* hero */}
      <section className="flex w-full max-w-5xl flex-col items-center pt-16 pb-14 text-center sm:pt-24">
        <div className="mb-6 flex items-center justify-center rounded-2xl border border-fd-border/80 bg-fd-card p-3.5 shadow-sm">
          <Logo size={44} />
        </div>
        <span className="mb-4 rounded-full border border-fd-border bg-fd-secondary/60 px-3 py-1 text-xs font-medium tracking-wide text-fd-muted-foreground">
          per-field signals · zero-any · effects as data
        </span>
        <h1 className="bg-gradient-to-b from-fd-foreground to-fd-foreground/65 bg-clip-text text-5xl font-bold tracking-tight text-transparent sm:text-7xl">
          re-reduced
        </h1>
        <p className="mt-5 max-w-2xl text-balance text-lg text-fd-muted-foreground sm:text-xl">
          Signal-backed state and effect containers for component-scoped logic.
          Own your transitions and effect intent — and leave server state to
          your data layer.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/docs/getting-started"
            className="inline-flex items-center gap-2 rounded-lg bg-fd-primary px-5 py-2.5 text-sm font-semibold text-fd-primary-foreground transition-opacity hover:opacity-90"
          >
            Get started <ArrowRight className="size-4" />
          </Link>
          <Link
            href="/docs"
            className="rounded-lg border border-fd-border px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-fd-accent"
          >
            Read the docs
          </Link>
          <a
            href={`https://github.com/${gitConfig.user}/${gitConfig.repo}`}
            className="rounded-lg border border-fd-border px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-fd-accent"
          >
            GitHub
          </a>
        </div>
      </section>

      {/* code sample — file tabs live in the browser chrome bar; each panel is
          extracted from a type-checked module, hover types live */}
      <section className="w-full max-w-3xl pb-16 text-left">
        <CodeTabs
          tabs={examples.map(({ id, filename }) => ({ label: id, filename }))}
        >
          {examples.map(({ id, lang }) => (
            <TwoslashSnippet key={id} code={snippets[id].twoslash} lang={lang} />
          ))}
        </CodeTabs>
      </section>

      {/* features */}
      <section className="grid w-full max-w-5xl gap-4 pb-12 sm:grid-cols-2">
        {features.map(({ icon: Icon, title, body }) => (
          <div
            key={title}
            className="rounded-xl border border-fd-border bg-fd-card p-5 transition-colors hover:border-fd-primary/40"
          >
            <div className="mb-3 inline-flex rounded-lg bg-fd-primary/10 p-2 text-fd-primary">
              <Icon className="size-5" />
            </div>
            <h2 className="mb-1.5 font-semibold">{title}</h2>
            <p className="text-sm leading-relaxed text-fd-muted-foreground">
              {body}
            </p>
          </div>
        ))}
      </section>

      {/* monoline architecture overview */}
      <section className="w-full max-w-4xl pb-16">
        <PerFieldSignalsIllustration />
      </section>

      <p className="mb-16 text-center text-sm text-fd-muted-foreground">
        v1 (the Redux/redux-saga helper) is frozen and still published as{" "}
        <code className="rounded bg-fd-secondary px-1.5 py-0.5 text-xs">
          re-reduced@2
        </code>
        . v2 ships under the{" "}
        <code className="rounded bg-fd-secondary px-1.5 py-0.5 text-xs">
          @re-reduced/*
        </code>{" "}
        scope.
      </p>
    </main>
  );
}
