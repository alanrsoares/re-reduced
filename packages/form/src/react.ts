import {
  type ActionSpec,
  type Actions,
  type ContainerDef,
  type Interpreters,
  type Store,
  shallow,
} from "@re-reduced/core";
import { useContainer } from "@re-reduced/react";
import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import type { CreateFormStoreOptions } from "./form";
import { createFormInterpreters } from "./intents";
import type { ArrayElement, ArrayFieldKey, FieldKey, FormState } from "./types";

export * from "./index";

export interface FieldBinding<K extends string, V> {
  readonly name: K;
  readonly value: V;
  readonly error: string | undefined;
  readonly touched: boolean;
  readonly dirty: boolean;
  readonly validating: boolean;
  readonly onChange: (value: V) => void;
  readonly onBlur: () => void;
  readonly setError: (error: string | undefined) => void;
}

export interface ArrayFieldBinding<K extends string, E> {
  readonly name: K;
  readonly items: ReadonlyArray<E>;
  readonly error: string | undefined;
  readonly touched: boolean;
  readonly dirty: boolean;
  readonly validating: boolean;
  readonly push: (value: E) => void;
  readonly remove: (index: number) => void;
  readonly insert: (index: number, value: E) => void;
  readonly move: (from: number, to: number) => void;
  readonly replace: (index: number, value: E) => void;
  readonly onBlur: () => void;
}

/**
 * React hook wrapping `useContainer` that auto-wires `createFormInterpreters()`.
 */
export function useFormContainer<
  S extends Record<string, unknown>,
  R extends Record<string, ActionSpec<S, unknown>>,
  D extends Record<string, () => unknown>,
  I extends { kind: string },
>(
  def: ContainerDef<S, R, D, I>,
  opts?: CreateFormStoreOptions<S, R, I>,
): Store<S, R, D> {
  const initialOpts = useRef(opts);
  const mergedOpts = useMemo(() => {
    const o = initialOpts.current;
    const interpreters = {
      ...createFormInterpreters<Actions<R>>(),
      ...(o?.interpreters ?? {}),
    } as unknown as Interpreters<I, Actions<R>>;
    return {
      ...o,
      interpreters,
    };
  }, []);

  return useContainer(def, mergedOpts);
}

/**
 * Subscribe fine-grainedly to a single form field.
 *
 * Uses `shallow` equality over `{ value, error, touched, dirty, validating }`,
 * so editing sibling fields does not re-render this component.
 */
export function useField<
  S extends FormState<Record<string, unknown>>,
  R extends Record<
    "setField" | "blurField" | "setFieldError",
    ActionSpec<S, unknown>
  >,
  D extends Record<string, () => unknown>,
  K extends FieldKey<S["values"]>,
>(store: Store<S, R, D>, name: K): FieldBinding<K, S["values"][K]> {
  const { subscribe, getSnapshot } = useMemo(() => {
    const sig = store.select(
      (s) => ({
        value: s.values.value[name] as S["values"][K],
        error: s.errors.value[name],
        touched: Boolean(s.touched.value[name]),
        dirty: Boolean(s.dirty.value[name]),
        validating: Boolean(s.validating.value[name]),
      }),
      shallow,
    );
    return {
      subscribe: (onChange: () => void) => sig.subscribe(onChange),
      getSnapshot: () => sig.peek(),
    };
  }, [store, name]);

  const slice = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const onChange = useCallback(
    (value: S["values"][K]) => {
      (
        store.actions.setField as (payload: {
          name: K;
          value: S["values"][K];
        }) => void
      )({ name, value });
    },
    [store, name],
  );

  const onBlur = useCallback(() => {
    (store.actions.blurField as (fieldName: K) => void)(name);
  }, [store, name]);

  const setError = useCallback(
    (error: string | undefined) => {
      (
        store.actions.setFieldError as (payload: {
          name: K;
          error: string | undefined;
        }) => void
      )({ name, error });
    },
    [store, name],
  );

  return {
    name,
    ...slice,
    onChange,
    onBlur,
    setError,
  };
}

/**
 * Subscribe fine-grainedly to an array-typed form field with push/remove/insert/move/replace helpers.
 */
export function useArrayField<
  S extends FormState<Record<string, unknown>>,
  R extends Record<
    | "pushField"
    | "removeField"
    | "insertField"
    | "moveField"
    | "replaceField"
    | "blurField",
    ActionSpec<S, unknown>
  >,
  D extends Record<string, () => unknown>,
  K extends ArrayFieldKey<S["values"]>,
>(
  store: Store<S, R, D>,
  name: K,
): ArrayFieldBinding<K, ArrayElement<S["values"][K]>> {
  type E = ArrayElement<S["values"][K]>;

  const { subscribe, getSnapshot } = useMemo(() => {
    const sig = store.select(
      (s) => ({
        items: (s.values.value[name] as ReadonlyArray<E>) ?? [],
        error: s.errors.value[name],
        touched: Boolean(s.touched.value[name]),
        dirty: Boolean(s.dirty.value[name]),
        validating: Boolean(s.validating.value[name]),
      }),
      shallow,
    );
    return {
      subscribe: (onChange: () => void) => sig.subscribe(onChange),
      getSnapshot: () => sig.peek(),
    };
  }, [store, name]);

  const slice = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  const push = useCallback(
    (value: E) => {
      (store.actions.pushField as (p: { name: K; value: E }) => void)({
        name,
        value,
      });
    },
    [store, name],
  );

  const remove = useCallback(
    (index: number) => {
      (store.actions.removeField as (p: { name: K; index: number }) => void)({
        name,
        index,
      });
    },
    [store, name],
  );

  const insert = useCallback(
    (index: number, value: E) => {
      (
        store.actions.insertField as (p: {
          name: K;
          index: number;
          value: E;
        }) => void
      )({ name, index, value });
    },
    [store, name],
  );

  const move = useCallback(
    (from: number, to: number) => {
      (
        store.actions.moveField as (p: {
          name: K;
          from: number;
          to: number;
        }) => void
      )({ name, from, to });
    },
    [store, name],
  );

  const replace = useCallback(
    (index: number, value: E) => {
      (
        store.actions.replaceField as (p: {
          name: K;
          index: number;
          value: E;
        }) => void
      )({ name, index, value });
    },
    [store, name],
  );

  const onBlur = useCallback(() => {
    (store.actions.blurField as (fieldName: K) => void)(name);
  }, [store, name]);

  return {
    name,
    ...slice,
    push,
    remove,
    insert,
    move,
    replace,
    onBlur,
  };
}
