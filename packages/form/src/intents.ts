import type { InterpCtx, Interpreters } from "@re-reduced/core";

/**
 * Effect Intent emitted for debounced/abortable async validation
 * (field-level or form-level).
 */
export interface FormValidateAsyncIntent {
  readonly kind: "formValidateAsync";
  /** Deduplication & cancellation key (e.g. "field:email" or "form:onChange"). */
  readonly key: string;
  readonly debounceMs?: number;
  readonly run: (signal: AbortSignal) => Promise<void>;
}

/**
 * Effect Intent emitted when a valid form submits.
 */
export interface FormSubmitIntent {
  readonly kind: "formSubmit";
  readonly run: (signal: AbortSignal) => Promise<void>;
}

export type FormIntent = FormValidateAsyncIntent | FormSubmitIntent;

export const formValidateAsync = (spec: {
  key: string;
  debounceMs?: number;
  run: (signal: AbortSignal) => Promise<void>;
}): FormValidateAsyncIntent => ({
  kind: "formValidateAsync",
  key: spec.key,
  debounceMs: spec.debounceMs,
  run: spec.run,
});

export const formSubmit = (
  run: (signal: AbortSignal) => Promise<void>,
): FormSubmitIntent => ({
  kind: "formSubmit",
  run,
});

interface PendingTask {
  timer?: ReturnType<typeof setTimeout>;
  controller: AbortController;
}

/**
 * Default interpreter bundle for `FormIntent` (`formValidateAsync` + `formSubmit`).
 *
 * - Per-key debounce and stale-request cancellation for async validation.
 * - Automatic abort on store destroy (via `ctx.signal`).
 * - Can be spread alongside custom interpreters when calling `createContainer`
 *   or `useContainer`, or wired automatically via `createFormStore` / `useFormContainer`.
 */
export function createFormInterpreters<
  A = Record<string, never>,
>(): Interpreters<FormIntent, A> {
  const pendingValidations = new Map<string, PendingTask>();
  let pendingSubmit: AbortController | undefined;

  const cancelKey = (key: string) => {
    const prev = pendingValidations.get(key);
    if (!prev) return;
    if (prev.timer !== undefined) clearTimeout(prev.timer);
    prev.controller.abort();
    pendingValidations.delete(key);
  };

  return {
    formValidateAsync: (
      intent: FormValidateAsyncIntent,
      ctx: InterpCtx<A>,
    ): (() => void) => {
      cancelKey(intent.key);

      const controller = new AbortController();
      const onParentAbort = () => controller.abort();
      if (ctx.signal.aborted) {
        controller.abort();
      } else {
        ctx.signal.addEventListener("abort", onParentAbort, { once: true });
      }

      const task: PendingTask = { controller };
      pendingValidations.set(intent.key, task);

      const execute = () => {
        if (controller.signal.aborted) return;
        void intent.run(controller.signal).finally(() => {
          if (pendingValidations.get(intent.key) === task) {
            pendingValidations.delete(intent.key);
          }
          ctx.signal.removeEventListener("abort", onParentAbort);
        });
      };

      if (intent.debounceMs && intent.debounceMs > 0) {
        task.timer = setTimeout(execute, intent.debounceMs);
      } else {
        execute();
      }

      return () => {
        if (pendingValidations.get(intent.key) === task) {
          cancelKey(intent.key);
        }
        ctx.signal.removeEventListener("abort", onParentAbort);
      };
    },

    formSubmit: (intent: FormSubmitIntent, ctx: InterpCtx<A>): (() => void) => {
      pendingSubmit?.abort();

      const controller = new AbortController();
      const onParentAbort = () => controller.abort();
      if (ctx.signal.aborted) {
        controller.abort();
      } else {
        ctx.signal.addEventListener("abort", onParentAbort, { once: true });
      }

      pendingSubmit = controller;

      if (!controller.signal.aborted) {
        void intent.run(controller.signal).finally(() => {
          if (pendingSubmit === controller) {
            pendingSubmit = undefined;
          }
          ctx.signal.removeEventListener("abort", onParentAbort);
        });
      }

      return () => {
        controller.abort();
        if (pendingSubmit === controller) {
          pendingSubmit = undefined;
        }
        ctx.signal.removeEventListener("abort", onParentAbort);
      };
    },
  };
}
