import type { InterpCtx, Interpreters } from "@re-reduced/core";

/**
 * Effect Intent emitted for debounced/abortable async validation
 * (field-level or form-level).
 */
export interface FormValidateAsyncIntent {
  readonly kind: "formValidateAsync";
  /** Deduplication & cancellation key (e.g. "field:email" or "form:onChange"). */
  readonly key: string;
  readonly debounceMs?: number | undefined;
  readonly run: (signal: AbortSignal) => Promise<void>;
  /** Optional hook called when this task is cancelled before completion. */
  readonly onCancel?: (() => void) | undefined;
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
  debounceMs?: number | undefined;
  run: (signal: AbortSignal) => Promise<void>;
  onCancel?: () => void;
}): FormValidateAsyncIntent => ({
  kind: "formValidateAsync",
  key: spec.key,
  debounceMs: spec.debounceMs,
  run: spec.run,
  onCancel: spec.onCancel,
});

export const formSubmit = (run: (signal: AbortSignal) => Promise<void>): FormSubmitIntent => ({
  kind: "formSubmit",
  run,
});

interface PendingTask {
  timer?: ReturnType<typeof setTimeout> | undefined;
  controller: AbortController;
  dispose: (cancelled: boolean) => void;
}

const isAbortError = (err: unknown): boolean => err instanceof Error && err.name === "AbortError";

export interface FormInterpretersOptions {
  /** Optional hook for unexpected non-abort rejections escaping an intent `run`. */
  readonly onError?: (error: unknown) => void;
}

/**
 * Default interpreter bundle for `FormIntent` (`formValidateAsync` + `formSubmit`).
 *
 * - Per-key debounce and stale-request cancellation for async validation.
 * - Single store-scoped abort listener (completed validations never retain
 *   cleanup closures in the container).
 * - Handles rejected promises so unexpected failures never become unhandled rejections.
 */
// biome-ignore lint/complexity/noExcessiveLinesPerFunction: two interpreters share the pending-task state
export function createFormInterpreters<A = Record<string, never>>(
  opts?: FormInterpretersOptions,
): Interpreters<FormIntent, A> {
  const pendingValidations = new Map<string, PendingTask>();
  let pendingSubmit: AbortController | undefined;
  const boundSignals = new WeakSet<AbortSignal>();

  const disposeAll = () => {
    for (const task of [...pendingValidations.values()]) {
      task.dispose(true);
    }
    pendingValidations.clear();
    pendingSubmit?.abort();
    pendingSubmit = undefined;
  };

  const bindParentSignal = (signal: AbortSignal) => {
    if (boundSignals.has(signal)) return;
    boundSignals.add(signal);
    if (signal.aborted) {
      disposeAll();
    } else {
      signal.addEventListener("abort", disposeAll, { once: true });
    }
  };

  return {
    formValidateAsync: (intent: FormValidateAsyncIntent, ctx: InterpCtx<A>): void => {
      bindParentSignal(ctx.signal);

      const prev = pendingValidations.get(intent.key);
      if (prev) prev.dispose(true);

      if (ctx.signal.aborted) {
        intent.onCancel?.();
        return;
      }

      const controller = new AbortController();
      let disposed = false;

      const task: PendingTask = {
        controller,
        dispose: (cancelled: boolean) => {
          if (disposed) return;
          disposed = true;
          if (task.timer !== undefined) {
            clearTimeout(task.timer);
            task.timer = undefined;
          }
          if (cancelled) {
            controller.abort();
            intent.onCancel?.();
          }
          if (pendingValidations.get(intent.key) === task) {
            pendingValidations.delete(intent.key);
          }
        },
      };

      pendingValidations.set(intent.key, task);

      const execute = () => {
        task.timer = undefined;
        if (disposed || controller.signal.aborted) return;
        void Promise.resolve()
          .then(() => intent.run(controller.signal))
          .catch((error) => {
            if (!controller.signal.aborted && !isAbortError(error)) {
              opts?.onError?.(error);
            }
          })
          .finally(() => {
            task.dispose(false);
          });
      };

      if (intent.debounceMs && intent.debounceMs > 0) {
        task.timer = setTimeout(execute, intent.debounceMs);
      } else {
        execute();
      }
    },

    formSubmit: (intent: FormSubmitIntent, ctx: InterpCtx<A>): void => {
      bindParentSignal(ctx.signal);

      pendingSubmit?.abort();
      if (ctx.signal.aborted) return;

      const controller = new AbortController();
      pendingSubmit = controller;

      void Promise.resolve()
        .then(() => intent.run(controller.signal))
        .catch((error) => {
          if (!controller.signal.aborted && !isAbortError(error)) {
            opts?.onError?.(error);
          }
        })
        .finally(() => {
          if (pendingSubmit === controller) {
            pendingSubmit = undefined;
          }
        });
    },
  };
}
