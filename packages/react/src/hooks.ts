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
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

// React 18 warns on useLayoutEffect during SSR; nothing to publish there anyway.
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export interface UseContainerOptions<S, R, I extends { kind: string }> {
  interpreters?: Interpreters<I, Actions<R>>;
  init?: Partial<S>;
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
>(
  def: ContainerDef<S, R, D, I>,
  opts?: UseContainerOptions<S, R, I>,
): Store<S, R, D> {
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
  // else it re-subscribes every render (and preact's immediate-invoke on
  // subscribe would register as a spurious store change → extra renders).
  const { subscribe, getSnapshot } = useMemo(() => {
    const sig = store.select((s, d) => selectorRef.current(s, d));
    // With `equals`, keep the previous reference while the new value is equal,
    // so a selector that returns an object does not re-render on every change.
    let last: { value: T } | undefined;
    return {
      subscribe: (onChange: () => void) => sig.subscribe(onChange),
      getSnapshot: () => {
        const next = sig.peek();
        const eq = equalsRef.current;
        if (eq && last && eq(last.value, next)) return last.value;
        last = { value: next };
        return next;
      },
    };
  }, [store]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** Run an effect when a derived slice changes (renamed from useEffectOn). */
export function useWatch<S, R, D extends Record<string, () => unknown>, T>(
  store: Store<S, R, D>,
  selector: (state: StateSignals<S>, derived: DerivedSignals<D>) => T,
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
 * that touches every field and subscribes to all of them. In event handlers,
 * prefer `store.get(key)`: a handler read costs at most one extra render.
 */
export function useStoreValues<S, R, D extends Record<string, () => unknown>>(
  store: Store<S, R, D>,
): S & DerivedValues<D> {
  // Each render records its reads (key → value seen) in a fresh map; only a
  // committed render publishes it as `tracked`. A render that suspends or is
  // discarded never touches the live subscription. After commit, `reads` and
  // `tracked` are the same map, so a handler read stays tracked until the next
  // render, then drops out.
  const rendered = new Map<string, unknown>();
  const reads = useRef(rendered);
  reads.current = rendered;
  const tracked = useRef(rendered);
  const snap = useRef<Record<string, unknown>>({});
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  const sources = useMemo(
    () =>
      ({ ...store.$state, ...store.$derived }) as Record<string, ValueSource>,
    [store],
  );

  const subscribe = useMemo(
    () => (onChange: () => void) => {
      const unsubs = Object.keys(sources).map((k) =>
        sources[k].subscribe(() => {
          if (tracked.current.has(k)) onChange(); // gate: only tracked keys wake us
        }),
      );
      return () => {
        for (const u of unsubs) u();
      };
    },
    [sources],
  );

  // Stable identity unless an *accessed* value changed → absorbs the spurious
  // immediate-fire on subscribe and keeps useSyncExternalStore from re-rendering
  // on untracked fields.
  const getSnapshot = useMemo(
    () => () => {
      let changed = false;
      for (const k of tracked.current.keys()) {
        const v = sources[k].peek();
        if (!Object.is(v, snap.current[k])) {
          snap.current[k] = v;
          changed = true;
        }
      }
      if (changed) snap.current = { ...snap.current };
      return snap.current;
    },
    [sources],
  );

  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  // Publish this render's reads on commit. Seed the snapshot with the values it
  // rendered; if a newly read key moved between render and commit, re-render.
  useIsomorphicLayoutEffect(() => {
    tracked.current = rendered;
    let stale = false;
    for (const [k, v] of rendered) {
      snap.current[k] = v;
      if (!Object.is(sources[k].peek(), v)) stale = true;
    }
    if (stale) rerender();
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
