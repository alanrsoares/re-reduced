/**
 * Standard Schema v1 structural types (https://standardschema.dev/).
 *
 * Compatible with Zod v3.24+/v4, Valibot, ArkType, and any other library
 * implementing the Standard Schema v1 spec — with zero runtime dependencies.
 */

export interface StandardSchemaPathSegment {
  readonly key: PropertyKey;
}

export interface StandardSchemaIssue {
  readonly message: string;
  readonly path?: ReadonlyArray<PropertyKey | StandardSchemaPathSegment>;
}

export type StandardSchemaResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<StandardSchemaIssue> };

export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly "~standard": {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (
      value: unknown,
    ) => StandardSchemaResult<Output> | Promise<StandardSchemaResult<Output>>;
  };
}

export interface FormValidationResult<T extends Record<string, unknown>> {
  readonly fieldErrors: Partial<Record<keyof T & string, string>>;
  readonly formError: string | undefined;
}

export type SyncFieldValidator<V, T extends Record<string, unknown>> =
  | StandardSchemaV1<V, unknown>
  | ((value: V, values: Readonly<T>) => string | undefined);

export type AsyncFieldValidator<V, T extends Record<string, unknown>> =
  | StandardSchemaV1<V, unknown>
  | ((
      value: V,
      ctx: { readonly values: Readonly<T>; readonly signal: AbortSignal },
    ) => Promise<string | undefined>);

export type SyncFormValidator<T extends Record<string, unknown>> =
  | StandardSchemaV1<T, unknown>
  | ((
      values: Readonly<T>,
    ) =>
      | Partial<Record<keyof T & string, string | undefined>>
      | string
      | undefined);

export type AsyncFormValidator<T extends Record<string, unknown>> =
  | StandardSchemaV1<T, unknown>
  | ((
      values: Readonly<T>,
      ctx: { readonly signal: AbortSignal },
    ) => Promise<
      Partial<Record<keyof T & string, string | undefined>> | string | undefined
    >);

export const isStandardSchema = (
  value: unknown,
): value is StandardSchemaV1<unknown, unknown> =>
  (typeof value === "object" || typeof value === "function") &&
  value !== null &&
  "~standard" in value &&
  typeof (value as { "~standard"?: unknown })["~standard"] === "object" &&
  (value as { "~standard"?: { validate?: unknown } })["~standard"] !== null &&
  typeof (value as { "~standard": { validate?: unknown } })["~standard"]
    .validate === "function";

const isPromiseLike = <R>(value: R | Promise<R>): value is Promise<R> =>
  typeof value === "object" &&
  value !== null &&
  "then" in value &&
  typeof (value as { then?: unknown }).then === "function";

const extractRootKey = (issue: StandardSchemaIssue): string | undefined => {
  const first = issue.path?.[0];
  if (first === undefined) return undefined;
  const key =
    typeof first === "object" && first !== null && "key" in first
      ? first.key
      : first;
  return typeof key === "string" || typeof key === "number"
    ? String(key)
    : undefined;
};

const issuesToFormResult = <T extends Record<string, unknown>>(
  issues: ReadonlyArray<StandardSchemaIssue> | undefined,
): FormValidationResult<T> => {
  const fieldErrors: Partial<Record<keyof T & string, string>> = {};
  let formError: string | undefined;
  if (!issues || issues.length === 0) {
    return { fieldErrors, formError };
  }
  for (const issue of issues) {
    const key = extractRootKey(issue) as (keyof T & string) | undefined;
    if (key !== undefined) {
      if (!Object.hasOwn(fieldErrors, key)) {
        fieldErrors[key] = issue.message;
      }
    } else if (formError === undefined) {
      formError = issue.message;
    }
  }
  return { fieldErrors, formError };
};

const normalizeFormFnResult = <T extends Record<string, unknown>>(
  raw:
    | Partial<Record<keyof T & string, string | undefined>>
    | string
    | undefined,
): FormValidationResult<T> => {
  if (raw === undefined) {
    return { fieldErrors: {}, formError: undefined };
  }
  if (typeof raw === "string") {
    return { fieldErrors: {}, formError: raw };
  }
  const fieldErrors: Partial<Record<keyof T & string, string>> = {};
  for (const key of Object.keys(raw) as Array<keyof T & string>) {
    const msg = raw[key];
    if (msg !== undefined) {
      fieldErrors[key] = msg;
    }
  }
  return { fieldErrors, formError: undefined };
};

export const runSyncFieldValidator = <V, T extends Record<string, unknown>>(
  validator: SyncFieldValidator<V, T>,
  value: V,
  values: Readonly<T>,
): string | undefined => {
  if (isStandardSchema(validator)) {
    const res = validator["~standard"].validate(value);
    if (isPromiseLike(res)) {
      throw new Error(
        "Async Standard Schema passed to a sync field validator; use onChangeAsync/onBlurAsync instead.",
      );
    }
    return res.issues?.[0]?.message;
  }
  return validator(value, values);
};

export const runAsyncFieldValidator = async <
  V,
  T extends Record<string, unknown>,
>(
  validator: AsyncFieldValidator<V, T>,
  value: V,
  values: Readonly<T>,
  signal: AbortSignal,
): Promise<string | undefined> => {
  if (isStandardSchema(validator)) {
    const res = await validator["~standard"].validate(value);
    return res.issues?.[0]?.message;
  }
  return validator(value, { values, signal });
};

export const runSyncFormValidator = <T extends Record<string, unknown>>(
  validator: SyncFormValidator<T>,
  values: Readonly<T>,
): FormValidationResult<T> => {
  if (isStandardSchema(validator)) {
    const res = validator["~standard"].validate(values);
    if (isPromiseLike(res)) {
      throw new Error(
        "Async Standard Schema passed to a sync form validator; use onChangeAsync/onBlurAsync/onSubmitAsync instead.",
      );
    }
    return issuesToFormResult<T>(res.issues);
  }
  return normalizeFormFnResult<T>(validator(values));
};

export const runAsyncFormValidator = async <T extends Record<string, unknown>>(
  validator: AsyncFormValidator<T>,
  values: Readonly<T>,
  signal: AbortSignal,
): Promise<FormValidationResult<T>> => {
  if (isStandardSchema(validator)) {
    const res = await validator["~standard"].validate(values);
    return issuesToFormResult<T>(res.issues);
  }
  return normalizeFormFnResult<T>(await validator(values, { signal }));
};
