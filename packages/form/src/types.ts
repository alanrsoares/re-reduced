import type {
  ActionSpec,
  Actions,
  AnyReaction,
  ContainerDef,
  EffectBuilder,
  OnBuilder,
  StateSignals,
  Store,
} from "@re-reduced/core";
import type {
  AsyncFieldValidator,
  AsyncFormValidator,
  SyncFieldValidator,
  SyncFormValidator,
} from "./schema";

export type FieldKey<T> = keyof T & string;

export type ArrayFieldKey<T> = {
  [K in keyof T & string]: T[K] extends ReadonlyArray<unknown> ? K : never;
}[keyof T & string];

export type ArrayElement<A> = A extends ReadonlyArray<infer E> ? E : never;

export type FieldErrors<T> = Partial<Record<FieldKey<T>, string>>;
export type FieldFlags<T> = Partial<Record<FieldKey<T>, boolean>>;

export type FormState<T extends Record<string, unknown>> = {
  values: T;
  initialValues: T;
  errors: FieldErrors<T>;
  formError: string | undefined;
  touched: FieldFlags<T>;
  dirty: FieldFlags<T>;
  validating: FieldFlags<T>;
  validatingForm: boolean;
  isSubmitting: boolean;
  submitCount: number;
  submitError: unknown;
};

export type SetFieldPayload<T extends Record<string, unknown>> = {
  [K in FieldKey<T>]: { readonly name: K; readonly value: T[K] };
}[FieldKey<T>];

export type PushFieldPayload<T extends Record<string, unknown>> = {
  [K in ArrayFieldKey<T>]: {
    readonly name: K;
    readonly value: ArrayElement<T[K]>;
  };
}[ArrayFieldKey<T>];

export type InsertFieldPayload<T extends Record<string, unknown>> = {
  [K in ArrayFieldKey<T>]: {
    readonly name: K;
    readonly index: number;
    readonly value: ArrayElement<T[K]>;
  };
}[ArrayFieldKey<T>];

export type ReplaceFieldPayload<T extends Record<string, unknown>> = {
  [K in ArrayFieldKey<T>]: {
    readonly name: K;
    readonly index: number;
    readonly value: ArrayElement<T[K]>;
  };
}[ArrayFieldKey<T>];

export interface RemoveFieldPayload<T extends Record<string, unknown>> {
  readonly name: ArrayFieldKey<T>;
  readonly index: number;
}

export interface MoveFieldPayload<T extends Record<string, unknown>> {
  readonly name: ArrayFieldKey<T>;
  readonly from: number;
  readonly to: number;
}

export interface FieldValidatorConfig<V, T extends Record<string, unknown>> {
  readonly onChange?: SyncFieldValidator<V, T>;
  readonly onBlur?: SyncFieldValidator<V, T>;
  readonly onSubmit?: SyncFieldValidator<V, T>;
  readonly onChangeAsync?: AsyncFieldValidator<V, T>;
  readonly onChangeAsyncDebounceMs?: number;
  readonly onBlurAsync?: AsyncFieldValidator<V, T>;
  readonly onBlurAsyncDebounceMs?: number;
}

export type FieldsValidatorsConfig<T extends Record<string, unknown>> = {
  readonly [K in FieldKey<T>]?: FieldValidatorConfig<T[K], T>;
};

export interface FormValidatorsConfig<T extends Record<string, unknown>> {
  readonly onChange?: SyncFormValidator<T>;
  readonly onBlur?: SyncFormValidator<T>;
  readonly onSubmit?: SyncFormValidator<T>;
  readonly onChangeAsync?: AsyncFormValidator<T>;
  readonly onChangeAsyncDebounceMs?: number;
  readonly onBlurAsync?: AsyncFormValidator<T>;
  readonly onBlurAsyncDebounceMs?: number;
  readonly onSubmitAsync?: AsyncFormValidator<T>;
  readonly fields?: FieldsValidatorsConfig<T>;
}

export type FormActions<
  T extends Record<string, unknown>,
  S extends FormState<T> = FormState<T>,
> = {
  setField: ActionSpec<S, SetFieldPayload<T>>;
  blurField: ActionSpec<S, FieldKey<T>>;
  setValues: ActionSpec<S, Partial<T>>;
  setFieldError: ActionSpec<
    S,
    { readonly name: FieldKey<T>; readonly error: string | undefined }
  >;
  setErrors: ActionSpec<
    S,
    { readonly errors: FieldErrors<T>; readonly formError?: string | undefined }
  >;
  setFormError: ActionSpec<S, string | undefined>;
  setFieldValidating: ActionSpec<
    S,
    { readonly name: FieldKey<T>; readonly validating: boolean }
  >;
  _setFormValidating: ActionSpec<S, boolean>;
  touchAll: ActionSpec<S, void>;
  validateField: ActionSpec<S, FieldKey<T>>;
  validateForm: ActionSpec<S, void>;
  submit: ActionSpec<S, void>;
  _submitSuccess: ActionSpec<S, void>;
  _submitFailure: ActionSpec<S, { readonly error: unknown }>;
  // biome-ignore lint/suspicious/noConfusingVoidType: allows calling reset() with no args or Partial<T>
  reset: ActionSpec<S, Partial<T> | void>;
  pushField: ActionSpec<S, PushFieldPayload<T>>;
  removeField: ActionSpec<S, RemoveFieldPayload<T>>;
  insertField: ActionSpec<S, InsertFieldPayload<T>>;
  moveField: ActionSpec<S, MoveFieldPayload<T>>;
  replaceField: ActionSpec<S, ReplaceFieldPayload<T>>;
};

export type FormDerived = {
  isDirty: () => boolean;
  isTouched: () => boolean;
  isValidating: () => boolean;
  isValid: () => boolean;
  canSubmit: () => boolean;
};

export interface FormSubmitContext<
  T extends Record<string, unknown>,
  ExtraR extends Record<string, ActionSpec<FormState<T> & ExtraS, unknown>>,
  ExtraS extends Record<string, unknown>,
> {
  readonly signal: AbortSignal;
  readonly actions: Actions<FormActions<T, FormState<T> & ExtraS> & ExtraR>;
}

export type EmptyRecord = Record<never, never>;

export interface FormContainerConfig<
  T extends Record<string, unknown>,
  ExtraS extends Record<string, unknown> = EmptyRecord,
  ExtraR extends Record<
    string,
    ActionSpec<FormState<T> & ExtraS, unknown>
  > = EmptyRecord,
  ExtraD extends Record<string, () => unknown> = EmptyRecord,
  ExtraRS extends ReadonlyArray<
    AnyReaction<
      FormState<T> & ExtraS,
      Actions<FormActions<T, FormState<T> & ExtraS> & ExtraR>
    >
  > = readonly [],
> {
  readonly defaultValues: T;
  readonly validators?: FormValidatorsConfig<NoInfer<T>>;
  readonly onSubmit?: (
    values: Readonly<NoInfer<T>>,
    ctx: FormSubmitContext<NoInfer<T>, ExtraR, ExtraS>,
  ) => void | Promise<void>;
  /** Optional extra state keys merged into the form container. */
  readonly state?: ExtraS;
  /** Optional extra actions merged with the built-in form actions. */
  readonly actions?: (on: OnBuilder<FormState<T> & ExtraS>) => ExtraR;
  /** Optional extra derivations merged with the built-in form derivations. */
  readonly derive?: (state: StateSignals<FormState<T> & ExtraS>) => ExtraD;
  /** Optional extra reactions merged with the built-in form reactions. */
  readonly effects?: (
    fx: EffectBuilder<
      FormState<T> & ExtraS,
      keyof (FormActions<T, FormState<T> & ExtraS> & ExtraR) & string,
      Actions<FormActions<T, FormState<T> & ExtraS> & ExtraR>
    >,
  ) => ExtraRS;
}

/** Structural constraint for any Store produced from `defineFormContainer`. */
export type AnyFormStore<T extends Record<string, unknown>> = Store<
  FormState<T>,
  FormActions<T, FormState<T>>,
  FormDerived
>;

/** Extract the `Store` type from any `ContainerDef` (including `defineFormContainer`). */
export type FormStoreOf<Def> =
  Def extends ContainerDef<infer S, infer R, infer D, { kind: string }>
    ? Store<S, R, D>
    : never;
