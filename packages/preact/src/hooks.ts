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
import { useEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";

export interface UseContainerOptions<S, R, I extends { kind: string }> {
  interpreters?: Interpreters<I, Actions<R>>;
  init?: Partial<S> | undefined;
}

/** Create a Store once for this component; dispose on unmount. */
export function useContainer<
  S extends Record<string, unknown>,
  R extends Record<string, ActionSpec<S, unknown>>,
  D extends Record<string, () => unknown>,
  I extends { kind: string },
>(def: ContainerDef<S, R, D, I>, opts?: UseContainerOptions<S, R, I>): Store<S, R, D> {
  const [store] = useState(() => createContainer(def, opts));
  useEffect(() => () => store.destroy(), [store]);
  return store;
}

/**
 * Subscribe to a derived slice. Backed by a stable `computed` selector:
 * auto-tracks only the signals the selector reads, and the component re-renders
 * only when that value changes (ADR-0002 bail-out).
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
  const sig = useMemo(
    () =>
      store.select(
        (s, d) => selectorRef.current(s, d),
        (a, b) => equalsRef.current?.(a, b) ?? false,
      ),
    [store],
  );
  const value = sig.peek();
  const valueRef = useRef(value);
  valueRef.current = value;
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    const unsub = sig.subscribe(() => rerender(undefined));
    if (!Object.is(sig.peek(), valueRef.current)) rerender(undefined);
    return unsub;
  }, [sig]);

  return value;
}

/** Run an effect when a derived slice changes. */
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
