import { describe, expect, it } from "bun:test";
import { err, errAsync, map, match, ok, okAsync, pipe, type Result } from "@onrails/result";
import { expectType } from "ts-expect";
import { createFormStore, defineFormContainer } from "../src";
import {
  type FormResultError,
  fromFormResultValidator,
  fromResultAsyncValidator,
  fromResultValidator,
  toFieldResult,
  toFormResult,
  withResultFields,
} from "../src/onrails";

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: a suite of small cases
describe("@re-reduced/form/onrails", () => {
  it("lifts field and array bindings into live @onrails/result Results", () => {
    const okField = toFieldResult({
      value: "ada@example.com",
      error: undefined,
    });
    expect(okField._tag).toBe("Ok");
    expect(
      okField
        .map((email) => email.toUpperCase())
        .match(
          (v) => `OK:${v}`,
          (e) => `ERR:${e}`,
        ),
    ).toBe("OK:ADA@EXAMPLE.COM");

    const errField = toFieldResult({ value: "bad", error: "Invalid email" });
    expect(errField._tag).toBe("Err");
    expect(
      pipe(
        errField,
        map((v) => v.toUpperCase()),
        match(
          (v) => `OK:${v}`,
          (e) => `ERR:${e}`,
        ),
      ),
    ).toBe("ERR:Invalid email");

    const arrOk = toFieldResult({ items: ["a", "b"], error: undefined });
    expect(arrOk.map((xs) => xs.length).unwrapOr(0)).toBe(2);
  });

  it("adapts @onrails/result sync & async validators and lifts form store state", async () => {
    const parseEmail = (raw: string) =>
      raw.includes("@") ? ok(raw.trim()) : err("Must include @");

    const checkAvailable = (raw: string) =>
      raw === "taken@example.com" ? errAsync("Email taken") : okAsync(raw);

    const def = defineFormContainer("signup", {
      defaultValues: { email: "", password: "" },
      validators: {
        onSubmit: fromFormResultValidator((v) =>
          v.password.length >= 8 ? ok(v) : err({ password: "Min 8 chars" }),
        ),
        fields: {
          email: {
            onChange: fromResultValidator(parseEmail),
            onChangeAsync: fromResultAsyncValidator(checkAvailable),
          },
        },
      },
    });

    const store = createFormStore(def);

    // Invalid field via fromResultValidator
    store.actions.setField({ name: "email", value: "nope" });
    const invalidForm = toFormResult(store);
    expect(invalidForm._tag).toBe("Err");
    expect(
      invalidForm.match(
        () => "ok",
        ({ fields }) => fields.email ?? "none",
      ),
    ).toBe("Must include @");

    // Async ResultAsync validator
    store.actions.setField({ name: "email", value: "taken@example.com" });
    await new Promise((r) => setTimeout(r, 15));
    expect(store.get("errors").email).toBe("Email taken");

    // Valid values -> toFormResult returns Ok(values)
    store.actions.setField({ name: "email", value: "ada@example.com" });
    store.actions.setField({ name: "password", value: "supersecret" });
    await new Promise((r) => setTimeout(r, 15));

    const validForm = toFormResult(store);
    expect(validForm._tag).toBe("Ok");
    expect(
      validForm.match(
        (v) => v.email,
        () => "err",
      ),
    ).toBe("ada@example.com");

    store.destroy();
  });

  // biome-ignore lint/complexity/noExcessiveLinesPerFunction: one container definition and its checks
  it("withResultFields decorates a form container with reference-stable per-field and form Result signals", () => {
    const def = withResultFields(
      defineFormContainer("decorated", {
        defaultValues: { email: "", password: "" },
        validators: {
          fields: {
            email: {
              onChange: fromResultValidator((raw) =>
                raw.includes("@") ? ok(raw) : err("Invalid email"),
              ),
            },
          },
        },
        state: { step: 0 },
        derive: ($) => ({
          isFirstStep: () => $.step.value === 0,
        }),
      }),
    );

    const store = createFormStore(def);

    expectType<Result<string, string>>(store.$derived.emailResult.value);
    expectType<Result<string, string>>(store.$derived.passwordResult.value);
    expectType<
      Result<
        { email: string; password: string },
        FormResultError<{ email: string; password: string }>
      >
    >(store.$derived.result.value);
    expectType<boolean>(store.$derived.isFirstStep.value);
    expectType<boolean>(store.$derived.isDirty.value);

    const initialEmailRes = store.$derived.emailResult.value;
    expect(initialEmailRes._tag).toBe("Ok");

    // Subscribe to emailResult — editing password must NOT notify or change reference
    let emailNotifies = 0;
    const unsub = store.$derived.emailResult.subscribe(() => {
      emailNotifies += 1;
    });
    const baselineNotifies = emailNotifies;

    store.actions.setField({ name: "password", value: "secret123" });
    expect(emailNotifies).toBe(baselineNotifies);
    expect(store.$derived.emailResult.value).toBe(initialEmailRes);
    expect(
      store.$derived.passwordResult.value.match(
        (v) => v,
        () => "err",
      ),
    ).toBe("secret123");

    // Editing email to an invalid value switches emailResult and result to Err
    store.actions.setField({ name: "email", value: "bad" });
    expect(emailNotifies).toBe(baselineNotifies + 1);
    expect(
      store.$derived.emailResult.value.match(
        () => "ok",
        (e) => e,
      ),
    ).toBe("Invalid email");
    expect(store.$derived.result.value._tag).toBe("Err");

    // Fixing email switches both back to Ok
    store.actions.setField({ name: "email", value: "ada@example.com" });
    expect(
      store.$derived.result.value.match(
        (v) => `${v.email}:${v.password}`,
        () => "err",
      ),
    ).toBe("ada@example.com:secret123");

    unsub();
    store.destroy();
  });

  it("supports explicit field keys in withResultFields and prefers value over items in toFieldResult", () => {
    const def = withResultFields(
      defineFormContainer("optional-keys", {
        defaultValues: { email: "a@b.com" } as {
          email: string;
          nickname?: string;
        },
      }),
      ["email", "nickname"],
    );

    const store = createFormStore(def);
    expect(store.$derived.nicknameResult.value._tag).toBe("Ok");
    store.actions.setField({ name: "nickname", value: "ada" });
    expect(store.$derived.nicknameResult.value.unwrapOr("")).toBe("ada");

    // Overload order: value takes precedence when both value and items exist
    const dual = toFieldResult({
      value: "primary",
      items: ["fallback"],
      error: undefined,
    } as { value: string; error: string | undefined });
    expect(dual.unwrapOr("")).toBe("primary");

    store.destroy();
  });
});
