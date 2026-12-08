import { describe, expect, it } from "bun:test";
import { createContainer, timeout, timeoutInterpreter } from "@re-reduced/core";
import { expectType } from "ts-expect";
import {
  createFormStore,
  defineFormContainer,
  type StandardSchemaIssue,
  type StandardSchemaV1,
} from "../src";

/** Minimal Standard Schema v1 helper matching Zod v3.24+/v4's `~standard` protocol. */
function makeStandardSchema<T>(
  check: (value: T) => StandardSchemaIssue[],
): StandardSchemaV1<T, T> {
  return {
    "~standard": {
      version: 1,
      vendor: "zod",
      validate: (input: unknown) => {
        const issues = check(input as T);
        return issues.length > 0 ? { issues } : { value: input as T };
      },
    },
  };
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("@re-reduced/form core", () => {
  it("tracks values, dirty, touched, and reset", () => {
    const def = defineFormContainer("profile", {
      defaultValues: { name: "Ada", age: 30 },
    });
    const store = createFormStore(def);

    expect(store.get("values")).toEqual({ name: "Ada", age: 30 });
    expect(store.$derived.isDirty.value).toBe(false);
    expect(store.$derived.isTouched.value).toBe(false);
    expect(store.$derived.isValid.value).toBe(true);
    expect(store.$derived.canSubmit.value).toBe(true);

    store.actions.setField({ name: "name", value: "Grace" });
    expect(store.get("values").name).toBe("Grace");
    expect(store.get("dirty").name).toBe(true);
    expect(store.$derived.isDirty.value).toBe(true);

    // Reverting to initial value clears dirty
    store.actions.setField({ name: "name", value: "Ada" });
    expect(store.get("dirty").name).toBe(false);
    expect(store.$derived.isDirty.value).toBe(false);

    store.actions.blurField("age");
    expect(store.get("touched").age).toBe(true);
    expect(store.$derived.isTouched.value).toBe(true);

    store.actions.setField({ name: "age", value: 40 });
    store.actions.reset();
    expect(store.get("values")).toEqual({ name: "Ada", age: 30 });
    expect(store.$derived.isDirty.value).toBe(false);
    expect(store.$derived.isTouched.value).toBe(false);

    // Reset with new initial values
    store.actions.reset({ name: "Linus" });
    expect(store.get("values")).toEqual({ name: "Linus", age: 30 });
    expect(store.get("initialValues")).toEqual({ name: "Linus", age: 30 });
    expect(store.$derived.isDirty.value).toBe(false);

    store.destroy();
  });

  it("validates with Standard Schema (Zod-compatible) on blur and submit", async () => {
    const signupSchema = makeStandardSchema<{
      email: string;
      password: string;
      confirm: string;
    }>((v) => {
      const issues: StandardSchemaIssue[] = [];
      if (!v.email.includes("@")) {
        issues.push({ message: "Invalid email", path: ["email"] });
      }
      if (v.password.length < 8) {
        issues.push({
          message: "Min 8 chars",
          path: [{ key: "password" }],
        });
      }
      if (v.password !== v.confirm) {
        issues.push({ message: "Passwords must match" });
      }
      return issues;
    });

    const submitted: Array<{
      email: string;
      password: string;
      confirm: string;
    }> = [];

    const def = defineFormContainer("signup", {
      defaultValues: { email: "", password: "", confirm: "" },
      validators: {
        onBlur: signupSchema,
        onSubmit: signupSchema,
      },
      onSubmit: (values) => {
        submitted.push({ ...values });
      },
    });

    const store = createFormStore(def);

    // Submit while invalid
    store.actions.submit();
    expect(store.get("submitCount")).toBe(1);
    expect(store.get("isSubmitting")).toBe(false);
    expect(store.get("errors")).toEqual({
      email: "Invalid email",
      password: "Min 8 chars",
    });
    expect(store.get("touched")).toEqual({
      email: true,
      password: true,
      confirm: true,
    });
    expect(store.$derived.isValid.value).toBe(false);
    expect(store.$derived.canSubmit.value).toBe(false);
    expect(submitted).toHaveLength(0);

    // Editing a field without an onChange validator clears its stale submit error
    store.actions.setField({ name: "email", value: "ada@example.com" });
    expect(store.get("errors").email).toBeUndefined();

    // Form-level issue (no path) surfaces as formError
    store.actions.setValues({
      password: "secretpassword",
      confirm: "different",
    });
    store.actions.blurField("confirm");
    expect(store.get("formError")).toBe("Passwords must match");
    expect(store.$derived.isValid.value).toBe(false);

    // Fix confirm and submit
    store.actions.setField({ name: "confirm", value: "secretpassword" });
    expect(store.get("formError")).toBeUndefined();
    expect(store.$derived.canSubmit.value).toBe(true);

    store.actions.submit();
    await delay(10);
    expect(store.get("isSubmitting")).toBe(false);
    expect(store.get("submitError")).toBeUndefined();
    expect(submitted).toEqual([
      {
        email: "ada@example.com",
        password: "secretpassword",
        confirm: "secretpassword",
      },
    ]);

    store.destroy();
  });

  it("supports field-level Standard Schema and plain function validators", () => {
    const emailSchema = makeStandardSchema<string>((v) =>
      v.includes("@") ? [] : [{ message: "Must include @" }],
    );

    const def = defineFormContainer("contact", {
      defaultValues: { email: "", note: "" },
      validators: {
        fields: {
          email: { onChange: emailSchema },
          note: {
            onBlur: (v) =>
              v.trim().length === 0 ? "Note required" : undefined,
          },
        },
      },
    });

    const store = createFormStore(def);

    store.actions.setField({ name: "email", value: "bad" });
    expect(store.get("errors").email).toBe("Must include @");

    store.actions.setField({ name: "email", value: "ok@test.com" });
    expect(store.get("errors").email).toBeUndefined();

    store.actions.blurField("note");
    expect(store.get("errors").note).toBe("Note required");

    store.actions.setField({ name: "note", value: "hello" });
    store.actions.validateField("note");
    expect(store.get("errors").note).toBeUndefined();

    store.destroy();
  });

  it("supports typed array field helpers", () => {
    const def = defineFormContainer("tags", {
      defaultValues: { title: "Post", tags: ["a", "b"] as string[] },
    });
    const store = createFormStore(def);

    store.actions.pushField({ name: "tags", value: "c" });
    expect(store.get("values").tags).toEqual(["a", "b", "c"]);
    expect(store.get("dirty").tags).toBe(true);

    store.actions.insertField({ name: "tags", index: 1, value: "x" });
    expect(store.get("values").tags).toEqual(["a", "x", "b", "c"]);

    store.actions.moveField({ name: "tags", from: 0, to: 3 });
    expect(store.get("values").tags).toEqual(["x", "b", "c", "a"]);

    store.actions.replaceField({ name: "tags", index: 1, value: "B" });
    expect(store.get("values").tags).toEqual(["x", "B", "c", "a"]);

    store.actions.removeField({ name: "tags", index: 0 });
    expect(store.get("values").tags).toEqual(["B", "c", "a"]);

    store.destroy();
  });

  it("debounces and aborts stale async field validations", async () => {
    const seen: Array<{ value: string; aborted: boolean }> = [];

    const def = defineFormContainer("username", {
      defaultValues: { username: "" },
      validators: {
        fields: {
          username: {
            onChangeAsyncDebounceMs: 20,
            onChangeAsync: async (value, { signal }) => {
              const record = { value, aborted: false };
              seen.push(record);
              signal.addEventListener("abort", () => {
                record.aborted = true;
              });
              await delay(25);
              return value === "taken" ? "Already taken" : undefined;
            },
          },
        },
      },
    });

    const store = createFormStore(def);

    // Rapid keystrokes: first is debounced away before it even starts
    store.actions.setField({ name: "username", value: "t" });
    store.actions.setField({ name: "username", value: "taken" });
    await delay(25); // "taken" starts running (25ms)
    // Now type "free" while "taken" is still in flight -> aborts "taken"
    store.actions.setField({ name: "username", value: "free" });
    await delay(60);

    expect(seen.map((s) => s.value)).toEqual(["taken", "free"]);
    expect(seen[0].aborted).toBe(true);
    expect(seen[1].aborted).toBe(false);
    expect(store.get("errors").username).toBeUndefined();
    expect(store.$derived.isValidating.value).toBe(false);

    // Triggering "taken" and letting it finish sets the error
    store.actions.setField({ name: "username", value: "taken" });
    await delay(60);
    expect(store.get("errors").username).toBe("Already taken");

    // Reset while async validation is in flight prevents stale write-back
    store.actions.setField({ name: "username", value: "taken" });
    await delay(25);
    store.actions.reset();
    await delay(40);
    expect(store.get("errors").username).toBeUndefined();
    expect(store.$derived.isValidating.value).toBe(false);

    store.destroy();
  });

  it("handles onSubmitAsync errors and onSubmit rejections", async () => {
    const def = defineFormContainer("checkout", {
      defaultValues: { code: "BAD" },
      validators: {
        onSubmitAsync: async (v) =>
          v.code === "BAD" ? { code: "Expired promo" } : undefined,
      },
      onSubmit: async (v) => {
        if (v.code === "FAIL") throw new Error("Network down");
      },
    });

    const store = createFormStore(def);

    store.actions.submit();
    await delay(10);
    expect(store.get("isSubmitting")).toBe(false);
    expect(store.get("errors").code).toBe("Expired promo");

    store.actions.setField({ name: "code", value: "FAIL" });
    store.actions.submit();
    await delay(10);
    expect(store.get("isSubmitting")).toBe(false);
    expect(store.get("submitError")).toBeInstanceOf(Error);
    expect((store.get("submitError") as Error).message).toBe("Network down");

    store.destroy();
  });

  it("supports extension slots (state, actions, derive, effects) with full inference", async () => {
    const wizard = defineFormContainer("wizard", {
      defaultValues: { email: "", plan: "free" as "free" | "pro" },
      state: { step: 0, autoAdvanced: false },
      actions: (on) => ({
        nextStep: on((s) => ({ step: s.step + 1 })),
        markAutoAdvanced: on(() => ({ autoAdvanced: true })),
      }),
      derive: ($) => ({
        isLastStep: () => $.step.value >= 1,
      }),
      effects: (fx) => [
        fx.onAction("nextStep", (_payload, ctx) =>
          timeout(5, () => ctx.actions.markAutoAdvanced()),
        ),
      ],
    });

    const store = createFormStore(wizard, {
      interpreters: {
        timeout: timeoutInterpreter,
      },
    });

    expectType<number>(store.get("step"));
    expectType<boolean>(store.$derived.isLastStep.value);
    expectType<"free" | "pro">(store.get("values").plan);

    expect(store.get("step")).toBe(0);
    expect(store.$derived.isLastStep.value).toBe(false);

    store.actions.nextStep();
    expect(store.get("step")).toBe(1);
    expect(store.$derived.isLastStep.value).toBe(true);

    await delay(15);
    expect(store.get("autoAdvanced")).toBe(true);

    store.destroy();
  });

  it("works directly with core createContainer and custom mock interpreters", () => {
    const intents: string[] = [];
    const def = defineFormContainer("headless", {
      defaultValues: { name: "Ada" },
      onSubmit: () => {},
    });

    const store = createContainer(def, {
      interpreters: {
        formValidateAsync: (intent) => {
          intents.push(`validate:${intent.key}`);
        },
        formSubmit: () => {
          intents.push("submit");
        },
      },
    });

    store.actions.submit();
    expect(intents).toEqual(["submit"]);
    store.destroy();
  });
});
