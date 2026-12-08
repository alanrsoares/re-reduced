import {
  type ActionSpec,
  type Actions,
  type AnyReaction,
  type ContainerDef,
  createContainer,
  defineContainer,
  type IntentOf,
  type Interpreters,
  type Reaction,
  type Store,
} from "@re-reduced/core";
import {
  createFormInterpreters,
  type FormIntent,
  formSubmit,
  formValidateAsync,
} from "./intents";
import {
  runAsyncFieldValidator,
  runAsyncFormValidator,
  runSyncFieldValidator,
  runSyncFormValidator,
} from "./schema";
import type {
  ArrayElement,
  ArrayFieldKey,
  EmptyRecord,
  FieldErrors,
  FieldFlags,
  FieldKey,
  FormActions,
  FormContainerConfig,
  FormDerived,
  FormState,
  FormValidatorsConfig,
  InsertFieldPayload,
  MoveFieldPayload,
  PushFieldPayload,
  RemoveFieldPayload,
  ReplaceFieldPayload,
  SetFieldPayload,
} from "./types";

const isAbortError = (err: unknown): boolean =>
  err instanceof Error && err.name === "AbortError";

const errorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

const setErrorKey = <T extends Record<string, unknown>>(
  prev: FieldErrors<T>,
  name: FieldKey<T>,
  error: string | undefined,
): FieldErrors<T> => {
  if (prev[name] === error) return prev;
  const next = { ...prev };
  if (error === undefined) {
    delete next[name];
  } else {
    next[name] = error;
  }
  return next;
};

const hasAnyErrors = <T extends Record<string, unknown>>(
  errors: FieldErrors<T>,
  formError: string | undefined,
): boolean => {
  if (formError !== undefined) return true;
  for (const key of Object.keys(errors) as Array<FieldKey<T>>) {
    if (errors[key] !== undefined) return true;
  }
  return false;
};

const validateFieldSync = <T extends Record<string, unknown>>(
  validators: FormValidatorsConfig<T> | undefined,
  phase: "onChange" | "onBlur" | "onSubmit",
  name: FieldKey<T>,
  values: Readonly<T>,
  prevErrors: FieldErrors<T>,
  prevFormError: string | undefined,
): { errors: FieldErrors<T>; formError: string | undefined } => {
  const formValidator = validators?.[phase];
  const fieldValidator = validators?.fields?.[name]?.[phase];

  let nextErrors = prevErrors;
  let nextFormError = prevFormError;

  if (formValidator) {
    const res = runSyncFormValidator(formValidator, values);
    nextErrors = { ...res.fieldErrors };
    nextFormError = res.formError;
  } else if (phase === "onChange" && prevFormError !== undefined) {
    nextFormError = undefined;
  }

  if (fieldValidator) {
    const err = runSyncFieldValidator(fieldValidator, values[name], values);
    nextErrors = setErrorKey(nextErrors, name, err);
  } else if (
    !formValidator &&
    phase === "onChange" &&
    prevErrors[name] !== undefined
  ) {
    // Clear stale errors (e.g. from a prior submit) once the user edits the field,
    // so `canSubmit` cannot deadlock when no `onChange` validator is configured.
    nextErrors = setErrorKey(nextErrors, name, undefined);
  }

  return { errors: nextErrors, formError: nextFormError };
};

const getSyncFieldError = <T extends Record<string, unknown>>(
  validators: FormValidatorsConfig<T> | undefined,
  phase: "onChange" | "onBlur",
  name: FieldKey<T>,
  values: Readonly<T>,
): string | undefined => {
  const fv = validators?.fields?.[name]?.[phase];
  if (fv) {
    const err = runSyncFieldValidator(fv, values[name], values);
    if (err !== undefined) return err;
  }
  const formV = validators?.[phase];
  if (formV) {
    const res = runSyncFormValidator(formV, values);
    if (res.fieldErrors[name] !== undefined) return res.fieldErrors[name];
  }
  return undefined;
};

const validateAllSync = <T extends Record<string, unknown>>(
  validators: FormValidatorsConfig<T> | undefined,
  phase: "onChange" | "onBlur" | "onSubmit",
  values: Readonly<T>,
): { errors: FieldErrors<T>; formError: string | undefined } => {
  let errors: FieldErrors<T> = {};
  let formError: string | undefined;

  const formValidator = validators?.[phase];
  if (formValidator) {
    const res = runSyncFormValidator(formValidator, values);
    errors = { ...res.fieldErrors };
    formError = res.formError;
  }

  const fields = validators?.fields;
  if (fields) {
    for (const key of Object.keys(fields) as Array<FieldKey<T>>) {
      const fv = fields[key]?.[phase];
      if (!fv) continue;
      const err = runSyncFieldValidator(fv, values[key], values);
      if (err !== undefined) {
        errors[key] = err;
      }
    }
  }

  return { errors, formError };
};

const validateSingleFieldAllPhases = <T extends Record<string, unknown>>(
  validators: FormValidatorsConfig<T> | undefined,
  name: FieldKey<T>,
  values: Readonly<T>,
  prevErrors: FieldErrors<T>,
): FieldErrors<T> => {
  const fieldCfg = validators?.fields?.[name];
  for (const phase of ["onChange", "onBlur", "onSubmit"] as const) {
    const fv = fieldCfg?.[phase];
    if (fv) {
      const err = runSyncFieldValidator(fv, values[name], values);
      if (err !== undefined) return setErrorKey(prevErrors, name, err);
    }
    const formV = validators?.[phase];
    if (formV) {
      const res = runSyncFormValidator(formV, values);
      if (res.fieldErrors[name] !== undefined) {
        return setErrorKey(prevErrors, name, res.fieldErrors[name]);
      }
    }
  }
  return setErrorKey(prevErrors, name, undefined);
};

const applyFieldUpdate = <T extends Record<string, unknown>>(
  s: Readonly<FormState<T>>,
  validators: FormValidatorsConfig<T> | undefined,
  name: FieldKey<T>,
  value: T[FieldKey<T>],
): Partial<FormState<T>> => {
  const nextValues = { ...s.values, [name]: value } as T;
  const isFieldDirty = !Object.is(value, s.initialValues[name]);
  const nextDirty: FieldFlags<T> =
    s.dirty[name] === isFieldDirty
      ? s.dirty
      : { ...s.dirty, [name]: isFieldDirty };
  const { errors, formError } = validateFieldSync(
    validators,
    "onChange",
    name,
    nextValues,
    s.errors,
    s.formError,
  );
  return {
    values: nextValues,
    dirty: nextDirty,
    errors,
    formError,
  };
};

/**
 * Define a typed, signal-backed form Container Definition.
 *
 * Returns a standard `ContainerDef` compatible with `useContainer`,
 * `createContainerContext`, `createContainer`, and `createFormStore` /
 * `useFormContainer` (which auto-wire `createFormInterpreters()`).
 */
export function defineFormContainer<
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
>(
  name: string,
  config: FormContainerConfig<T, ExtraS, ExtraR, ExtraD, ExtraRS>,
): ContainerDef<
  FormState<T> & ExtraS,
  FormActions<T, FormState<T> & ExtraS> & ExtraR,
  FormDerived & ExtraD,
  FormIntent | IntentOf<ExtraRS>
> & { name: string } {
  const { defaultValues, validators, onSubmit } = config;

  type S = FormState<T> & ExtraS;
  type R = FormActions<T, S> & ExtraR;
  type D = FormDerived & ExtraD;
  type I = FormIntent | IntentOf<ExtraRS>;

  const initialFormState: FormState<T> = {
    values: { ...defaultValues },
    initialValues: { ...defaultValues },
    errors: {},
    formError: undefined,
    touched: {},
    dirty: {},
    validating: {},
    validatingForm: false,
    isSubmitting: false,
    submitCount: 0,
    submitError: undefined,
  };

  const mergedState = {
    ...initialFormState,
    ...(config.state ?? ({} as ExtraS)),
  } as S;

  return defineContainer(name, {
    state: mergedState,
    actions: (on) => {
      const baseActions: FormActions<T, S> = {
        setField: on<SetFieldPayload<T>>(
          (s, payload) =>
            applyFieldUpdate(
              s,
              validators,
              payload.name,
              payload.value,
            ) as Partial<S>,
        ),

        blurField: on<FieldKey<T>>((s, fieldName) => {
          const nextTouched: FieldFlags<T> = s.touched[fieldName]
            ? s.touched
            : { ...s.touched, [fieldName]: true };
          const { errors, formError } = validateFieldSync(
            validators,
            "onBlur",
            fieldName,
            s.values,
            s.errors,
            s.formError,
          );
          return {
            touched: nextTouched,
            errors,
            formError,
          } as Partial<S>;
        }),

        setValues: on<Partial<T>>((s, partial) => {
          const nextValues = { ...s.values, ...partial } as T;
          const nextDirty: FieldFlags<T> = { ...s.dirty };
          let nextErrors: FieldErrors<T> = s.errors;
          let nextFormError: string | undefined = s.formError;

          const changedKeys = Object.keys(partial) as Array<FieldKey<T>>;
          for (const key of changedKeys) {
            nextDirty[key] = !Object.is(nextValues[key], s.initialValues[key]);
          }

          if (validators?.onChange) {
            const res = runSyncFormValidator(validators.onChange, nextValues);
            nextErrors = { ...res.fieldErrors };
            nextFormError = res.formError;
          } else {
            nextFormError = undefined;
          }

          for (const key of changedKeys) {
            const fv = validators?.fields?.[key]?.onChange;
            if (fv) {
              const fieldErr = runSyncFieldValidator(
                fv,
                nextValues[key],
                nextValues,
              );
              if (fieldErr !== undefined || !validators?.onChange) {
                nextErrors = setErrorKey(nextErrors, key, fieldErr);
              }
            } else if (!validators?.onChange && nextErrors[key] !== undefined) {
              nextErrors = setErrorKey(nextErrors, key, undefined);
            }
          }

          return {
            values: nextValues,
            dirty: nextDirty,
            errors: nextErrors,
            formError: nextFormError,
          } as Partial<S>;
        }),

        setFieldError: on<{
          readonly name: FieldKey<T>;
          readonly error: string | undefined;
        }>(
          (s, { name: fieldName, error }) =>
            ({
              errors: setErrorKey(s.errors, fieldName, error),
            }) as Partial<S>,
        ),

        setErrors: on<{
          readonly errors: FieldErrors<T>;
          readonly formError?: string | undefined;
        }>(
          (_s, payload) =>
            ({
              errors: { ...payload.errors },
              ...(Object.hasOwn(payload, "formError")
                ? { formError: payload.formError }
                : {}),
            }) as Partial<S>,
        ),

        setFormError: on<string | undefined>(
          (_s, formError) =>
            ({
              formError,
            }) as Partial<S>,
        ),

        setFieldValidating: on<{
          readonly name: FieldKey<T>;
          readonly validating: boolean;
        }>((s, { name: fieldName, validating }) => {
          if (Boolean(s.validating[fieldName]) === validating) return {};
          const next: FieldFlags<T> = { ...s.validating };
          if (validating) {
            next[fieldName] = true;
          } else {
            delete next[fieldName];
          }
          return { validating: next } as Partial<S>;
        }),

        _setFormValidating: on<boolean>(
          (_s, validatingForm) =>
            ({
              validatingForm,
            }) as Partial<S>,
        ),

        touchAll: on((s) => {
          const nextTouched: FieldFlags<T> = {};
          for (const key of Object.keys(s.values) as Array<FieldKey<T>>) {
            nextTouched[key] = true;
          }
          return { touched: nextTouched } as Partial<S>;
        }),

        validateField: on<FieldKey<T>>(
          (s, fieldName) =>
            ({
              errors: validateSingleFieldAllPhases(
                validators,
                fieldName,
                s.values,
                s.errors,
              ),
            }) as Partial<S>,
        ),

        validateForm: on((s) => {
          const onChange = validateAllSync(validators, "onChange", s.values);
          const onBlur = validateAllSync(validators, "onBlur", s.values);
          const onSubmitRes = validateAllSync(validators, "onSubmit", s.values);
          return {
            errors: {
              ...onChange.errors,
              ...onBlur.errors,
              ...onSubmitRes.errors,
            },
            formError:
              onSubmitRes.formError ?? onBlur.formError ?? onChange.formError,
          } as Partial<S>;
        }),

        submit: on((s) => {
          const nextTouched: FieldFlags<T> = {};
          for (const key of Object.keys(s.values) as Array<FieldKey<T>>) {
            nextTouched[key] = true;
          }
          const { errors, formError } = validateAllSync(
            validators,
            "onSubmit",
            s.values,
          );
          const invalid = hasAnyErrors(errors, formError);
          return {
            touched: nextTouched,
            errors,
            formError,
            submitCount: s.submitCount + 1,
            isSubmitting: !invalid,
            submitError: undefined,
          } as Partial<S>;
        }),

        _submitSuccess: on(
          () =>
            ({
              isSubmitting: false,
              submitError: undefined,
            }) as Partial<S>,
        ),

        _submitFailure: on<{ readonly error: unknown }>(
          (_s, { error }) =>
            ({
              isSubmitting: false,
              submitError: error,
            }) as Partial<S>,
        ),

        // biome-ignore lint/suspicious/noConfusingVoidType: allows calling reset() with no args or Partial<T>
        reset: on<Partial<T> | void>((s, nextInitial) => {
          const base = nextInitial
            ? ({ ...s.initialValues, ...nextInitial } as T)
            : ({ ...s.initialValues } as T);
          return {
            values: base,
            initialValues: { ...base },
            errors: {},
            formError: undefined,
            touched: {},
            dirty: {},
            validating: {},
            validatingForm: false,
            isSubmitting: false,
            submitCount: 0,
            submitError: undefined,
          } as Partial<S>;
        }),

        pushField: on<PushFieldPayload<T>>((s, payload) => {
          const key = payload.name as ArrayFieldKey<T>;
          const prev = (s.values[key] as ReadonlyArray<unknown>) ?? [];
          const nextArr = [...prev, payload.value] as T[FieldKey<T>];
          return applyFieldUpdate(s, validators, key, nextArr) as Partial<S>;
        }),

        removeField: on<RemoveFieldPayload<T>>((s, { name: key, index }) => {
          const prev = (s.values[key] as ReadonlyArray<unknown>) ?? [];
          if (index < 0 || index >= prev.length) return {};
          const nextArr = [
            ...prev.slice(0, index),
            ...prev.slice(index + 1),
          ] as T[FieldKey<T>];
          return applyFieldUpdate(s, validators, key, nextArr) as Partial<S>;
        }),

        insertField: on<InsertFieldPayload<T>>((s, payload) => {
          const key = payload.name as ArrayFieldKey<T>;
          const prev = (s.values[key] as ReadonlyArray<unknown>) ?? [];
          const clamped = Math.max(0, Math.min(payload.index, prev.length));
          const nextArr = [
            ...prev.slice(0, clamped),
            payload.value,
            ...prev.slice(clamped),
          ] as T[FieldKey<T>];
          return applyFieldUpdate(s, validators, key, nextArr) as Partial<S>;
        }),

        moveField: on<MoveFieldPayload<T>>((s, { name: key, from, to }) => {
          const prev = (s.values[key] as ReadonlyArray<unknown>) ?? [];
          if (
            from === to ||
            from < 0 ||
            from >= prev.length ||
            to < 0 ||
            to >= prev.length
          ) {
            return {};
          }
          const copy = [...prev];
          const [item] = copy.splice(from, 1);
          copy.splice(to, 0, item);
          return applyFieldUpdate(
            s,
            validators,
            key,
            copy as T[FieldKey<T>],
          ) as Partial<S>;
        }),

        replaceField: on<ReplaceFieldPayload<T>>((s, payload) => {
          const key = payload.name as ArrayFieldKey<T>;
          const prev = (s.values[key] as ReadonlyArray<unknown>) ?? [];
          if (payload.index < 0 || payload.index >= prev.length) return {};
          const copy = [...prev];
          copy[payload.index] = payload.value as ArrayElement<T[typeof key]>;
          return applyFieldUpdate(
            s,
            validators,
            key,
            copy as T[FieldKey<T>],
          ) as Partial<S>;
        }),
      };

      const extraActions = config.actions ? config.actions(on) : ({} as ExtraR);
      return { ...baseActions, ...extraActions } as R;
    },

    derive: ($) => {
      const baseDerived: FormDerived = {
        isDirty: () => Object.values($.dirty.value).some(Boolean),
        isTouched: () => Object.values($.touched.value).some(Boolean),
        isValidating: () =>
          $.validatingForm.value ||
          Object.values($.validating.value).some(Boolean),
        isValid: () =>
          $.formError.value === undefined &&
          Object.values($.errors.value).every((e) => e === undefined),
        canSubmit: () =>
          !$.isSubmitting.value &&
          !$.validatingForm.value &&
          !Object.values($.validating.value).some(Boolean) &&
          $.formError.value === undefined &&
          Object.values($.errors.value).every((e) => e === undefined),
      };
      const extraDerived = config.derive ? config.derive($) : ({} as ExtraD);
      return { ...baseDerived, ...extraDerived } as D;
    },

    effects: (fx) => {
      // Per-store counters prevent stale async validations or submits from
      // writing back after `reset()` or subsequent value mutations.
      let generation = 0;
      let valuesVersion = 0;
      const fieldVersions = new Map<FieldKey<T>, number>();
      const fieldTaskTokens = new Map<FieldKey<T>, number>();
      const formTaskTokens = new Map<string, number>();
      const activeFormTasks = new Set<string>();
      const formAsyncOwnedFields = new Map<string, Set<FieldKey<T>>>();
      let nextToken = 0;

      const formActionsOf = (actions: Actions<R>) =>
        actions as unknown as Actions<FormActions<T, S>>;

      const bumpFields = (fields: ReadonlyArray<FieldKey<T>>) => {
        valuesVersion += 1;
        for (const f of fields) {
          fieldVersions.set(f, (fieldVersions.get(f) ?? 0) + 1);
        }
      };

      const scheduleFieldAsync = (
        fieldName: FieldKey<T>,
        phase: "onChange" | "onBlur",
        ctx: {
          get<K extends keyof S>(key: K): S[K];
          readonly actions: Actions<R>;
        },
      ): FormIntent | undefined => {
        const fieldCfg = validators?.fields?.[fieldName];
        const validator =
          phase === "onChange"
            ? fieldCfg?.onChangeAsync
            : fieldCfg?.onBlurAsync;
        if (!validator) return undefined;

        const debounceMs =
          phase === "onChange"
            ? fieldCfg?.onChangeAsyncDebounceMs
            : fieldCfg?.onBlurAsyncDebounceMs;
        const base = formActionsOf(ctx.actions);
        const gen = generation;
        const snapFieldVer = fieldVersions.get(fieldName) ?? 0;
        const token = ++nextToken;
        fieldTaskTokens.set(fieldName, token);

        // Register pending immediately on schedule (even before debounce fires)
        base.setFieldValidating({ name: fieldName, validating: true });

        const clearIfCurrent = () => {
          if (gen === generation && fieldTaskTokens.get(fieldName) === token) {
            base.setFieldValidating({ name: fieldName, validating: false });
          }
        };

        return formValidateAsync({
          key: `field:${fieldName}`,
          debounceMs,
          onCancel: clearIfCurrent,
          run: async (signal) => {
            const isStale = () =>
              signal.aborted ||
              gen !== generation ||
              (fieldVersions.get(fieldName) ?? 0) !== snapFieldVer;
            if (isStale()) return;

            try {
              const values = ctx.get("values");
              const asyncErr = await runAsyncFieldValidator(
                validator,
                values[fieldName],
                values,
                signal,
              );
              if (isStale()) return;
              // Preserve any active synchronous error if async passes
              const finalErr =
                asyncErr ??
                getSyncFieldError(
                  validators,
                  phase,
                  fieldName,
                  ctx.get("values"),
                );
              base.setFieldError({ name: fieldName, error: finalErr });
            } catch (err) {
              if (isStale() || isAbortError(err)) return;
              base.setFieldError({
                name: fieldName,
                error: errorMessage(err),
              });
            } finally {
              clearIfCurrent();
            }
          },
        });
      };

      const scheduleFormAsync = (
        phase: "onChange" | "onBlur",
        ctx: {
          get<K extends keyof S>(key: K): S[K];
          readonly actions: Actions<R>;
        },
      ): FormIntent | undefined => {
        const validator =
          phase === "onChange"
            ? validators?.onChangeAsync
            : validators?.onBlurAsync;
        if (!validator) return undefined;

        const debounceMs =
          phase === "onChange"
            ? validators?.onChangeAsyncDebounceMs
            : validators?.onBlurAsyncDebounceMs;
        const taskKey = `form:${phase}`;
        const base = formActionsOf(ctx.actions);
        const gen = generation;
        const snapValuesVer = valuesVersion;
        const token = ++nextToken;
        formTaskTokens.set(taskKey, token);
        activeFormTasks.add(taskKey);
        base._setFormValidating(true);

        const clearIfCurrent = () => {
          if (gen === generation && formTaskTokens.get(taskKey) === token) {
            activeFormTasks.delete(taskKey);
            if (activeFormTasks.size === 0) {
              base._setFormValidating(false);
            }
          }
        };

        return formValidateAsync({
          key: taskKey,
          debounceMs,
          onCancel: clearIfCurrent,
          run: async (signal) => {
            const isStale = () =>
              signal.aborted ||
              gen !== generation ||
              valuesVersion !== snapValuesVer;
            if (isStale()) return;

            try {
              const res = await runAsyncFormValidator(
                validator,
                ctx.get("values"),
                signal,
              );
              if (isStale()) return;

              // Replace only this form-level async validator's own error
              // contribution, preserving unrelated field-level errors.
              const prevOwned = formAsyncOwnedFields.get(taskKey) ?? new Set();
              const nextErrors: FieldErrors<T> = { ...ctx.get("errors") };
              for (const k of prevOwned) {
                if (!Object.hasOwn(res.fieldErrors, k)) {
                  const syncErr = getSyncFieldError(
                    validators,
                    phase,
                    k,
                    ctx.get("values"),
                  );
                  if (syncErr !== undefined) {
                    nextErrors[k] = syncErr;
                  } else {
                    delete nextErrors[k];
                  }
                }
              }
              const nextOwned = new Set<FieldKey<T>>();
              for (const k of Object.keys(res.fieldErrors) as Array<
                FieldKey<T>
              >) {
                const msg = res.fieldErrors[k];
                if (msg !== undefined) {
                  nextErrors[k] = msg;
                  nextOwned.add(k);
                }
              }
              formAsyncOwnedFields.set(taskKey, nextOwned);

              base.setErrors({
                errors: nextErrors,
                formError: res.formError,
              });
            } catch (err) {
              if (isStale() || isAbortError(err)) return;
              base.setFormError(errorMessage(err));
            } finally {
              clearIfCurrent();
            }
          },
        });
      };

      const onValuesChanged = (
        changedFields: ReadonlyArray<FieldKey<T>>,
        ctx: {
          get<K extends keyof S>(key: K): S[K];
          readonly actions: Actions<R>;
        },
      ): FormIntent[] | undefined => {
        bumpFields(changedFields);
        const intents: FormIntent[] = [];
        for (const f of changedFields) {
          const fi = scheduleFieldAsync(f, "onChange", ctx);
          if (fi) intents.push(fi);
        }
        const formIntent = scheduleFormAsync("onChange", ctx);
        if (formIntent) intents.push(formIntent);
        return intents.length > 0 ? intents : undefined;
      };

      const baseReactions: Array<Reaction<S, Actions<R>, FormIntent>> = [
        fx.onAction<FormIntent>("reset", () => {
          generation += 1;
          valuesVersion += 1;
          fieldVersions.clear();
          fieldTaskTokens.clear();
          formTaskTokens.clear();
          activeFormTasks.clear();
          formAsyncOwnedFields.clear();
        }),

        fx.onAction<FormIntent>("setField", (rawPayload, ctx) => {
          const payload = rawPayload as SetFieldPayload<T>;
          return onValuesChanged([payload.name], ctx);
        }),

        fx.onAction<FormIntent>("setValues", (rawPartial, ctx) => {
          const partial = rawPartial as Partial<T>;
          const keys = Object.keys(partial) as Array<FieldKey<T>>;
          return onValuesChanged(keys, ctx);
        }),

        fx.onAction<FormIntent>("pushField", (rawPayload, ctx) => {
          const payload = rawPayload as PushFieldPayload<T>;
          return onValuesChanged([payload.name], ctx);
        }),

        fx.onAction<FormIntent>("removeField", (rawPayload, ctx) => {
          const payload = rawPayload as RemoveFieldPayload<T>;
          return onValuesChanged([payload.name], ctx);
        }),

        fx.onAction<FormIntent>("insertField", (rawPayload, ctx) => {
          const payload = rawPayload as InsertFieldPayload<T>;
          return onValuesChanged([payload.name], ctx);
        }),

        fx.onAction<FormIntent>("moveField", (rawPayload, ctx) => {
          const payload = rawPayload as MoveFieldPayload<T>;
          return onValuesChanged([payload.name], ctx);
        }),

        fx.onAction<FormIntent>("replaceField", (rawPayload, ctx) => {
          const payload = rawPayload as ReplaceFieldPayload<T>;
          return onValuesChanged([payload.name], ctx);
        }),

        fx.onAction<FormIntent>("blurField", (rawName, ctx) => {
          const fieldName = rawName as FieldKey<T>;
          const intents: FormIntent[] = [];
          const fi = scheduleFieldAsync(fieldName, "onBlur", ctx);
          if (fi) intents.push(fi);
          const formIntent = scheduleFormAsync("onBlur", ctx);
          if (formIntent) intents.push(formIntent);
          if (intents.length > 0) return intents;
          return;
        }),

        fx.onAction<FormIntent>("submit", (_payload, ctx) => {
          if (!ctx.get("isSubmitting")) return;
          const gen = generation;
          const base = formActionsOf(ctx.actions);
          return formSubmit(async (signal) => {
            try {
              const values = ctx.get("values");
              if (validators?.onSubmitAsync) {
                const res = await runAsyncFormValidator(
                  validators.onSubmitAsync,
                  values,
                  signal,
                );
                if (signal.aborted || gen !== generation) return;
                if (hasAnyErrors(res.fieldErrors, res.formError)) {
                  base.setErrors({
                    errors: res.fieldErrors,
                    formError: res.formError,
                  });
                  base._submitSuccess();
                  return;
                }
              }
              if (onSubmit) {
                await onSubmit(values, { signal, actions: ctx.actions });
              }
              if (signal.aborted || gen !== generation) return;
              base._submitSuccess();
            } catch (err) {
              if (signal.aborted || gen !== generation) return;
              base._submitFailure({ error: err });
            }
          });
        }),
      ];

      const extraReactions = config.effects ? config.effects(fx) : [];
      return [...baseReactions, ...extraReactions] as ReadonlyArray<
        Reaction<S, Actions<R>, I>
      >;
    },
  }) as unknown as ContainerDef<S, R, D, I> & { name: string };
}

export type ExtraInterpreters<I extends { kind: string }, A> = [
  Exclude<I, FormIntent>,
] extends [never]
  ? Partial<Interpreters<FormIntent, A>>
  : Interpreters<Exclude<I, FormIntent>, A> &
      Partial<Interpreters<FormIntent, A>>;

export interface CreateFormStoreOptions<S, R, I extends { kind: string }> {
  interpreters?: ExtraInterpreters<I, Actions<R>>;
  init?: Partial<S>;
}

/**
 * Convenience wrapper around `createContainer` that auto-wires
 * `createFormInterpreters()` (while still allowing overrides and extra
 * interpreters for extended form containers).
 */
export function createFormStore<
  S extends Record<string, unknown>,
  R extends Record<string, ActionSpec<S, unknown>>,
  D extends Record<string, () => unknown>,
  I extends { kind: string },
>(
  def: ContainerDef<S, R, D, I>,
  opts?: CreateFormStoreOptions<S, R, I>,
): Store<S, R, D> {
  const mergedInterpreters = {
    ...createFormInterpreters<Actions<R>>(),
    ...(opts?.interpreters ?? {}),
  } as unknown as Interpreters<I, Actions<R>>;

  return createContainer(def, {
    ...opts,
    interpreters: mergedInterpreters,
  });
}
