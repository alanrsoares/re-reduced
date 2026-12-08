import { Step, Steps } from "fumadocs-ui/components/steps";
import { Tab, Tabs } from "fumadocs-ui/components/tabs";
import defaultMdxComponents from "fumadocs-ui/mdx";
import { Popup, PopupContent, PopupTrigger } from "fumadocs-twoslash/ui";
import type { MDXComponents } from "mdx/types";
import {
  BenchDerive,
  BenchProvenance,
  BenchScaling,
  BenchThroughput,
} from "@/components/bench";
import {
  EffectsLoopIllustration,
  LocalToLiftedIllustration,
  MultiRendererIllustration,
  PerFieldSignalsIllustration,
  TestingStackIllustration,
} from "@/components/illustrations";
import { Snippet } from "@/components/snippet";

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Tab,
    Tabs,
    Step,
    Steps,
    // hover lenses emitted by transformerTwoslash for ```ts twoslash fences
    Popup,
    PopupContent,
    PopupTrigger,
    // <Snippet id="…" /> — render a generated, type-checked snippet module
    Snippet,
    // monoline architectural illustrations
    PerFieldSignalsIllustration,
    EffectsLoopIllustration,
    MultiRendererIllustration,
    LocalToLiftedIllustration,
    TestingStackIllustration,
    // benchmark charts + tables, rendered from lib/bench-results.json
    BenchProvenance,
    BenchThroughput,
    BenchScaling,
    BenchDerive,
    ...components,
  } satisfies MDXComponents;
}

export const useMDXComponents = getMDXComponents;

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>;
}
