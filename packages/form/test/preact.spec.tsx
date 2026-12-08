/** @jsxImportSource preact */
import { afterEach, describe, expect, it } from "bun:test";
import { cleanup, fireEvent, render } from "@testing-library/preact";
import { defineFormContainer, useField, useFormContainer } from "../src/preact";

afterEach(cleanup);

describe("@re-reduced/form/preact", () => {
  it("renders fields and isolates sibling updates in Preact", () => {
    const def = defineFormContainer("preact-login", {
      defaultValues: { email: "", password: "" },
    });

    const renders = { email: 0, password: 0 };

    function Form() {
      const store = useFormContainer(def);

      function Email() {
        renders.email += 1;
        const field = useField(store, "email");
        return (
          <input
            aria-label="email"
            value={field.value}
            onInput={(e) =>
              field.onChange((e.target as HTMLInputElement).value)
            }
          />
        );
      }

      function Password() {
        renders.password += 1;
        const field = useField(store, "password");
        return (
          <input
            aria-label="password"
            value={field.value}
            onInput={(e) =>
              field.onChange((e.target as HTMLInputElement).value)
            }
          />
        );
      }

      return (
        <div>
          <Email />
          <Password />
        </div>
      );
    }

    const { getByLabelText } = render(<Form />);
    expect(renders).toEqual({ email: 1, password: 1 });

    fireEvent.input(getByLabelText("email"), {
      target: { value: "ada@preact.dev" },
    });
    expect((getByLabelText("email") as HTMLInputElement).value).toBe(
      "ada@preact.dev",
    );
    expect(renders.email).toBe(2);
    expect(renders.password).toBe(1);
  });
});
