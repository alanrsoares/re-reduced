import {
  type ActionSpec,
  type Actions,
  type ContainerDef,
  createContainer,
  type DerivedSignals,
  type Interpreters,
  type StateSignals,
  type Store,
} from "@re-reduced/core";
import { useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";

export interface UseContainerOptions<S, R, I extends { kind: string }> {
  interpreters?: Interpreters<I, Actions<R>>;
  init?: Partial<S> | undefined;
}

/**
 * Create a Store once for this component; dispose on unmount.
 *
 * StrictMode-safe: the dev mount→unmount→mount cycle destroys the store on the
 * simulated unmount, so the mount-only effect revives it (and re-renders with
 * the fresh one) if it sees a destroyed store. Empty deps avoid a destroy/revive
 * loop. In production this runs once and never revives.
 */
export function useContainer<
  S extends Record<string, unknown>,
  R extends Record<string, ActionSpec<S, unknown>>,
  D extends Record<string, () => unknown>,
  I extends { kind: string },
>(def: ContainerDef<S, R, D, I>, opts?: UseContainerOptions<S, R, I>): Store<S, R, D> {
  const [store, setStore] = useState(() => createContainer(def, opts));
  const optsRef = useRef(opts);
  optsRef.current = opts;
  // biome-ignore lint/correctness/useExhaustiveDependencies: mount-only; revives a StrictMode-destroyed store
  useEffect(() => {
    let current = store;
    if (current.destroyed) {
      current = createContainer(def, optsRef.current);
      setStore(current);
    }
    return () => current.destroy();
  }, []);
  return store;
}

/**
 * Subscribe to a derived slice. Backed by useSyncExternalStore over a stable
 * `computed` selector: it auto-tracks only the signals the selector reads, and
 * the component re-renders only when that value changes (ADR-0002 bail-out).
 *
 * Return primitives or stable references — a selector that builds a new object
 * each call defeats the bail-out, same as Redux/Zustand selectors. To select an
 * object anyway, pass `equals` (for example `shallow`) to keep the previous
 * reference while the new value is equal.
 */
export function useSelect<S, R, D extends Record<string, () => unknown>, T>(
  store: Store<S, R, D>,
  selector: (state: StateSignals<S>, derived: DerivedSignals<D>) => T,
  equals?: (a: T, b: T) => boolean,
): T {
  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const equalsRef = useRef(equals);
  equalsRef.current = equals;
  // Stable subscribe/getSnapshot per store — uSES requires stable identities,
  // else it re-subscribes every render. With `equals`, the computed keeps its
  // previous reference while the new value is equal, so it does not notify.
  const { subscribe, getSnapshot } = useMemo(() => {
    const sig = store.select(
      (s, d) => selectorRef.current(s, d),
      (a, b) => equalsRef.current?.(a, b) ?? false,
    );
    return {
      subscribe: (onChange: () => void) => sig.subscribe(onChange),
      getSnapshot: () => sig.peek(),
    };
  }, [store]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Run an effect when a derived slice changes (renamed from useEffectOn). */
export function useWatch<S, R, D extends Record<string, () => unknown>, T>(
  store: Store<S, R, D>,
  selector: (state: StateSignals<S>, derived: DerivedSignals<D>) => T,
  // biome-ignore lint/suspicious/noConfusingVoidType: effect body may return nothing or a cleanup
  effectFn: (value: T) => void | (() => void),
): void {
  const value = useSelect(store, selector);
  const effectRef = useRef(effectFn);
  effectRef.current = effectFn;
  useEffect(() => effectRef.current(value), [value]);
}

/** Plain values of the derived block (the computed results, not the thunks). */
export type DerivedValues<D> = {
  [K in keyof D]: D[K] extends () => infer T ? T : never;
};

interface ValueSource {
  peek(): unknown;
  subscribe(run: () => void): () => void;
}

/**
 * Destructuring read. Returns a proxy over state + derived where reading a key
 * during render subscribes the component to THAT key only — the per-field
 * bail-out is preserved, so `const { a } = useStoreValues(store)` re-renders
 * only when `a` changes (same discipline as a primitive `useSelect`).
 *
 * Destructure the keys you read; do NOT spread or `Object.keys` the result —
 * that touches every field and subscribes to all of them. Reads in event
 * handlers are free and never subscribe; `store.get(key)` works there too.
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: the order of the effects is the algorithm
export function useStoreValues<S, R, D extends Record<string, () => unknown>>(
  store: Store<S, R, D>,
): S & DerivedValues<D> {
  // Each render records its reads (key → value seen) in a fresh map; only a
  // committed render publishes it as `tracked`, and only `tracked` keys hold a
  // store subscription. A render that suspends or is discarded never touches
  // the live subscription. After commit `reads` points at a throwaway map, so
  // handler reads never subscribe.
  const rendered = new Map<string, unknown>();
  const reads = useRef(rendered);
  reads.current = rendered;
  const tracked = useRef(rendered);
  const snap = useRef<Record<string, unknown>>({});
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  const sources = useMemo(
    () => ({ ...store.$state, ...store.$derived }) as Record<string, ValueSource>,
    [store],
  );

  const sub = useRef<{
    sources: Record<string, ValueSource>;
    notify: () => void;
    live: Map<string, () => void>;
  } | null>(null);

  // `sync` makes the live per-key subscriptions match `tracked`; `subscribe`
  // opens the subscription set that `sync` then maintains across renders.
  const { subscribe, sync } = useMemo(() => {
    const sync = () => {
      const s = sub.current;
      // Between a store swap and useSyncExternalStore resubscribing, `s` still
      // belongs to the old sources.
      if (!s || s.sources !== sources) return;
      for (const k of tracked.current.keys()) {
        if (!s.live.has(k))
          s.live.set(
            k,
            (sources[k] as ValueSource).subscribe(() => s.notify()),
          );
      }
      for (const [k, unsub] of s.live) {
        if (!tracked.current.has(k)) {
          unsub();
          s.live.delete(k);
        }
      }
    };
    const subscribe = (onChange: () => void) => {
      const s = {
        sources,
        notify: onChange,
        live: new Map<string, () => void>(),
      };
      sub.current = s;
      sync();
      return () => {
        for (const unsub of s.live.values()) unsub();
        s.live.clear();
        if (sub.current === s) sub.current = null;
      };
    };
    return { subscribe, sync };
  }, [sources]);

  // Stable identity unless an *accessed* value changed.
  const getSnapshot = useMemo(
    () => () => {
      let next: Record<string, unknown> | undefined;
      for (const k of tracked.current.keys()) {
        const v = (sources[k] as ValueSource).peek();
        if (!Object.is(v, snap.current[k])) {
          next ??= { ...snap.current };
          next[k] = v;
        }
      }
      if (next) snap.current = next;
      return snap.current;
    },
    [sources],
  );

  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  // Publish this render's reads on commit, then sync subscriptions to them.
  // This must be a passive effect declared AFTER useSyncExternalStore: uSES
  // records the committed snapshot in its own passive effect, and a new
  // subscription fires once immediately — before that, the fire would compare
  // against a stale snapshot and cost an extra render. Seed before syncing for
  // the same reason. If a newly read key moved since render, re-render.
  useEffect(() => {
    tracked.current = rendered;
    let stale = false;
    for (const [k, v] of rendered) {
      snap.current[k] = v; // in place: a seed must not look like a change
      if (!Object.is((sources[k] as ValueSource).peek(), v)) stale = true;
    }
    sync();
    if (stale) rerender();
    reads.current = new Map(); // post-commit (handler) reads never reach `tracked`
  });

  return useMemo(
    () =>
      new Proxy({} as S & DerivedValues<D>, {
        get(_t, key) {
          if (typeof key !== "string") return undefined;
          const sig = sources[key];
          if (!sig) return undefined;
          const value = sig.peek();
          reads.current.set(key, value);
          return value;
        },
      }),
    [sources],
  );
}
