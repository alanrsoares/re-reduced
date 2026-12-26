import { afterEach, describe, expect, it } from "bun:test";
import { useSelect } from "@re-reduced/react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import {
  defineFormContainer,
  type FormStoreOf,
  type StandardSchemaV1,
  useArrayField,
  useField,
  useFormContainer,
} from "../src/react";

afterEach(cleanup);

const emailSchema: StandardSchemaV1<string, string> = {
  "~standard": {
    version: 1,
    vendor: "zod",
    validate: (v) =>
      typeof v === "string" && v.includes("@")
        ? { value: v }
        : { issues: [{ message: "Invalid email" }] },
  },
};

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: a suite of small cases
describe("@re-reduced/form/react", () => {
  // biome-ignore lint/complexity/noExcessiveLinesPerFunction: one component tree and its render counts
  it("isolates sibling field re-renders with useField", () => {
    const def = defineFormContainer("login", {
      defaultValues: { email: "", password: "" },
      validators: {
        fields: {
          email: { onChange: emailSchema },
        },
      },
    });

    type LoginStore = FormStoreOf<typeof def>;
    const renders = { email: 0, password: 0 };

    function EmailInput({ store }: { store: LoginStore }) {
      renders.email += 1;
      const field = useField(store, "email");
      return (
        <div>
          <input
            aria-label="email"
            value={field.value}
            onChange={(e) => field.onChange(e.target.value)}
            onBlur={field.onBlur}
          />
          {field.error && <span role="alert">{field.error}</span>}
        </div>
      );
    }

    function PasswordInput({ store }: { store: LoginStore }) {
      renders.password += 1;
      const field = useField(store, "password");
      return (
        <input
          aria-label="password"
          value={field.value}
          onChange={(e) => field.onChange(e.target.value)}
        />
      );
    }

    function Form() {
      const store = useFormContainer(def);
      return (
        <form>
          <EmailInput store={store} />
          <PasswordInput store={store} />
        </form>
      );
    }

    const { getByLabelText, getByRole, queryByRole } = render(<Form />);
    expect(renders).toEqual({ email: 1, password: 1 });

    // Typing in email re-renders ONLY EmailInput, not PasswordInput
    fireEvent.change(getByLabelText("email"), { target: { value: "bad" } });
    expect(renders.email).toBe(2);
    expect(renders.password).toBe(1);
    expect(getByRole("alert").textContent).toBe("Invalid email");

    fireEvent.change(getByLabelText("email"), {
      target: { value: "ada@example.com" },
    });
    expect(renders.email).toBe(3);
    expect(renders.password).toBe(1);
    expect(queryByRole("alert")).toBeNull();
  });

  it("supports useArrayField and form submission in React", async () => {
    const submitted: string[][] = [];
    const def = defineFormContainer("tags-form", {
      defaultValues: { tags: ["react"] as string[] },
      onSubmit: (values) => {
        submitted.push([...values.tags]);
      },
    });

    function TagsForm() {
      const store = useFormContainer(def);
      const tags = useArrayField(store, "tags");
      const submitCount = useSelect(store, (s) => s.submitCount.value);

      return (
        <div>
          <ul data-testid="list">
            {tags.items.map((tag) => (
              <li key={tag}>{tag}</li>
            ))}
          </ul>
          <button type="button" onClick={() => tags.push("signals")}>
            add
          </button>
          <button type="button" onClick={() => tags.remove(0)}>
            remove-first
          </button>
          <button type="button" onClick={() => store.actions.submit()}>
            submit ({submitCount})
          </button>
        </div>
      );
    }

    const { getByText, getByTestId } = render(<TagsForm />);
    expect(getByTestId("list").textContent).toBe("react");

    fireEvent.click(getByText("add"));
    expect(getByTestId("list").textContent).toBe("reactsignals");

    fireEvent.click(getByText("remove-first"));
    expect(getByTestId("list").textContent).toBe("signals");

    fireEvent.click(getByText(/submit/));
    await new Promise((r) => setTimeout(r, 10));
    expect(submitted).toEqual([["signals"]]);
  });

  it("refreshes useField when the name prop changes without a store update", () => {
    const def = defineFormContainer("switch-field", {
      defaultValues: { first: "Ada", second: "Grace" },
    });

    function FieldView({
      store,
      name,
    }: {
      store: FormStoreOf<typeof def>;
      name: "first" | "second";
    }) {
      const field = useField(store, name);
      return <span data-testid="val">{field.value}</span>;
    }

    function Wrapper({ active }: { active: "first" | "second" }) {
      const store = useFormContainer(def);
      return <FieldView store={store} name={active} />;
    }

    const { getByTestId, rerender } = render(<Wrapper active="first" />);
    expect(getByTestId("val").textContent).toBe("Ada");

    rerender(<Wrapper active="second" />);
    expect(getByTestId("val").textContent).toBe("Grace");
  });
});
