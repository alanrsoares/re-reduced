import { err, ok, type Result, type ResultData } from "@onrails/result";
import type { ActionSpec, ContainerDef, Store } from "@re-reduced/core";
import type { FieldErrors, FieldKey, FormState } from "./types";

export interface FormResultError<T extends Record<string, unknown>> {
  readonly fields: FieldErrors<T>;
  readonly form: string | undefined;
}

export type ResultFieldDerivations<T extends Record<string, unknown>> = {
  [K in FieldKey<T> as `${K}Result`]: () => Result<T[K], string>;
} & {
  result: () => Result<T, FormResultError<T>>;
};

/**
 * Container Definition decorator that adds signal-backed `@onrails/result`
 * derivations to any `defineFormContainer` definition:
 *
 * - `store.$derived.result` — `Result<T, FormResultError<T>>`
 * - `store.$derived.<field>Result` — `Result<T[K], string>` per field
 *
 * Each derivation memoizes its previous `(value, error)` pair with `Object.is`,
 * so editing a sibling field keeps the exact same `Result` reference and bails
 * out at the signal layer without notifying subscribers.
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: one derivation map, memoized per field
export function withResultFields<
  S extends FormState<Record<string, unknown>>,
  R extends Record<string, ActionSpec<S, unknown>>,
  D extends Record<string, () => unknown>,
  I extends { kind: string },
>(
  def: ContainerDef<S, R, D, I> & { name: string },
  keys?: ReadonlyArray<FieldKey<S["values"]>>,
): ContainerDef<S, R, D & ResultFieldDerivations<S["values"]>, I> & {
  name: string;
} {
  const fieldKeys = keys ?? (Object.keys(def.state.values) as Array<FieldKey<S["values"]>>);

  return {
    ...def,
    derive: ($) => {
      const base = def.derive ? def.derive($) : ({} as D);
      const extra: Record<string, () => unknown> = {};

      for (const key of fieldKeys) {
        let has = false;
        let lastVal: unknown;
        let lastErr: string | undefined;
        let lastRes: Result<unknown, string>;

        extra[`${key}Result`] = () => {
          const v = $.values.value[key];
          const e = $.errors.value[key];
          if (has && Object.is(v, lastVal) && Object.is(e, lastErr)) {
            return lastRes;
          }
          has = true;
          lastVal = v;
          lastErr = e;
          lastRes = e !== undefined ? err(e) : ok(v);
          return lastRes;
        };
      }

      let hasForm = false;
      let lastValues: unknown;
      let lastErrors: unknown;
      let lastFormError: string | undefined;
      let lastFormRes: Result<S["values"], FormResultError<S["values"]>>;

      extra.result = () => {
        const values = $.values.value;
        const errors = $.errors.value as FieldErrors<S["values"]>;
        const formError = $.formError.value;
        if (
          hasForm &&
          Object.is(values, lastValues) &&
          Object.is(errors, lastErrors) &&
          Object.is(formError, lastFormError)
        ) {
          return lastFormRes;
        }
        hasForm = true;
        lastValues = values;
        lastErrors = errors;
        lastFormError = formError;
        const hasFieldError = Object.values(errors).some((e) => e !== undefined);
        lastFormRes =
          formError !== undefined || hasFieldError
            ? err({ fields: errors, form: formError })
            : ok(values);
        return lastFormRes;
      };

      return { ...base, ...extra } as D & ResultFieldDerivations<S["values"]>;
    },
  };
}

/**
 * Lift a `useField` (or `{ value, error }`) binding into a live `@onrails/result`
 * `Result<V, string>` — giving you `.map`, `.flatMap`, `.match`, `.unwrapOr`,
 * and `pipe(...)` with zero custom Result dialect.
 */
export function toFieldResult<V>(field: {
  readonly value: V;
  readonly error: string | undefined;
}): Result<V, string>;
/**
 * Lift a `useArrayField` (or `{ items, error }`) binding into a live
 * `@onrails/result` `Result<ReadonlyArray<E>, string>`.
 */
export function toFieldResult<E>(field: {
  readonly items: ReadonlyArray<E>;
  readonly error: string | undefined;
}): Result<ReadonlyArray<E>, string>;
export function toFieldResult<V>(
  field:
    | { readonly value: V; readonly error: string | undefined }
    | { readonly items: ReadonlyArray<V>; readonly error: string | undefined },
): Result<V | ReadonlyArray<V>, string> {
  if (field.error !== undefined) {
    return err(field.error);
  }
  return "value" in field ? ok(field.value) : ok(field.items);
}

/**
 * Lift a form Store's current validity snapshot into a live `@onrails/result`
 * `Result<T, FormResultError<T>>`.
 */
export function toFormResult<
  S extends FormState<Record<string, unknown>>,
  R extends Record<string, ActionSpec<S, unknown>>,
  D extends Record<string, () => unknown>,
>(store: Store<S, R, D>): Result<S["values"], FormResultError<S["values"]>> {
  const errors = store.get("errors") as FieldErrors<S["values"]>;
  const formError = store.get("formError");
  const hasFieldError = Object.values(errors).some((e) => e !== undefined);

  if (formError !== undefined || hasFieldError) {
    return err({ fields: errors, form: formError });
  }
  return ok(store.get("values"));
}

/**
 * Adapt a sync `@onrails/result` parser/validator into a field validator for
 * `defineFormContainer`.
 */
export function fromResultValidator<V, T extends Record<string, unknown> = Record<string, unknown>>(
  fn: (value: V, values: Readonly<T>) => ResultData<unknown, string>,
): (value: V, values: Readonly<T>) => string | undefined {
  return (value, values) => {
    const res = fn(value, values);
    return res._tag === "Err" ? res.error : undefined;
  };
}

/**
 * Adapt an async `@onrails/result` validator (`ResultAsync` or `Promise<Result>`)
 * into an async field validator for `defineFormContainer`.
 */
export function fromResultAsyncValidator<
  V,
  T extends Record<string, unknown> = Record<string, unknown>,
>(
  fn: (
    value: V,
    ctx: { readonly values: Readonly<T>; readonly signal: AbortSignal },
  ) => PromiseLike<ResultData<unknown, string>>,
): (
  value: V,
  ctx: { readonly values: Readonly<T>; readonly signal: AbortSignal },
) => Promise<string | undefined> {
  return async (value, ctx) => {
    const res = await fn(value, ctx);
    return res._tag === "Err" ? res.error : undefined;
  };
}

/**
 * Adapt a sync `@onrails/result` form-level validator into a `SyncFormValidator`.
 */
export function fromFormResultValidator<T extends Record<string, unknown>>(
  fn: (
    values: Readonly<T>,
  ) => ResultData<unknown, Partial<Record<FieldKey<T>, string | undefined>> | string>,
): (values: Readonly<T>) => Partial<Record<FieldKey<T>, string | undefined>> | string | undefined {
  return (values) => {
    const res = fn(values);
    return res._tag === "Err" ? res.error : undefined;
  };
}

/**
 * Adapt an async `@onrails/result` form-level validator (`ResultAsync` or
 * `Promise<Result>`) into an `AsyncFormValidator`.
 */
export function fromFormResultAsyncValidator<T extends Record<string, unknown>>(
  fn: (
    values: Readonly<T>,
    ctx: { readonly signal: AbortSignal },
  ) => PromiseLike<ResultData<unknown, Partial<Record<FieldKey<T>, string | undefined>> | string>>,
): (
  values: Readonly<T>,
  ctx: { readonly signal: AbortSignal },
) => Promise<Partial<Record<FieldKey<T>, string | undefined>> | string | undefined> {
  return async (values, ctx) => {
    const res = await fn(values, ctx);
    return res._tag === "Err" ? res.error : undefined;
  };
}
