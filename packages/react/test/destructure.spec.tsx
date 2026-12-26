import { afterEach, beforeEach, describe, expect, it } from "bun:test";
import { defineContainer } from "@re-reduced/core";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { createContainerContext } from "../src";

const todos = defineContainer("todos", {
  state: { draft: "", items: [] as string[] },
  actions: (on) => ({
    draftChanged: on<string>((s, draft) => ({ ...s, draft })),
    addItem: on<string>((s, item) => ({ ...s, items: [...s.items, item] })),
  }),
  derive: (s) => ({ count: () => s.items.value.length }),
});

const Ctx = createContainerContext(todos);

const counts = { draft: 0, list: 0, total: 0, controls: 0 };

function DraftInput() {
  const { draft, draftChanged } = Ctx.useContainer();
  counts.draft += 1;
  return <input data-testid="input" value={draft} onChange={(e) => draftChanged(e.target.value)} />;
}

function List() {
  const { items } = Ctx.useContainer();
  counts.list += 1;
  return (
    <ul data-testid="list">
      {items.map((it, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: test fixture
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}

function Total() {
  const { count } = Ctx.useContainer(); // derived slice
  counts.total += 1;
  return <span data-testid="total">{count}</span>;
}

function Controls() {
  const { addItem } = Ctx.useContainer();
  counts.controls += 1; // reads only an action → subscribes to nothing
  return (
    <button type="button" data-testid="add" onClick={() => addItem("x")}>
      add
    </button>
  );
}

const App = () => (
  <Ctx.Provider>
    <DraftInput />
    <List />
    <Total />
    <Controls />
  </Ctx.Provider>
);

describe("@re-reduced/react — destructured useContainer (real DOM)", () => {
  beforeEach(() => {
    counts.draft = 0;
    counts.list = 0;
    counts.total = 0;
    counts.controls = 0;
  });
  afterEach(cleanup);

  it("a draft keystroke re-renders only the input", () => {
    const { getByTestId } = render(<App />);
    const baseline = { ...counts };

    fireEvent.change(getByTestId("input"), { target: { value: "a" } });

    expect(counts.draft).toBe(baseline.draft + 1);
    expect(counts.list).toBe(baseline.list);
    expect(counts.total).toBe(baseline.total);
    expect(counts.controls).toBe(baseline.controls);
    expect((getByTestId("input") as HTMLInputElement).value).toBe("a");
  });

  it("adding an item re-renders the list and the derived total, not the input", () => {
    const { getByTestId } = render(<App />);
    const baseline = { ...counts };

    fireEvent.click(getByTestId("add"));

    expect(counts.list).toBe(baseline.list + 1);
    expect(counts.total).toBe(baseline.total + 1); // count derived from items
    expect(counts.draft).toBe(baseline.draft); // input did NOT
    expect(counts.controls).toBe(baseline.controls); // action-only did NOT
    expect(getByTestId("total").textContent).toBe("1");
    expect(getByTestId("list").querySelectorAll("li").length).toBe(1);
  });
});

describe("useContainer — reads outside render", () => {
  const pair = defineContainer("pair", {
    state: { a: 0, b: 0 },
    actions: (on) => ({
      bumpA: on((s) => ({ a: s.a + 1 })),
      bumpB: on((s) => ({ b: s.b + 1 })),
    }),
  });
  const PairCtx = createContainerContext(pair);

  it("a key read only in a handler never subscribes", () => {
    let renders = 0;
    let api!: ReturnType<typeof PairCtx.useContainer>;
    function Reader() {
      api = PairCtx.useContainer();
      const { a } = api;
      renders += 1;
      return <span>{a}</span>;
    }
    render(
      <PairCtx.Provider>
        <Reader />
      </PairCtx.Provider>,
    );

    act(() => api.bumpB());
    const baseline = renders;
    expect(api.b).toBe(1); // handler-style read: value is right, no subscription

    act(() => api.bumpB());
    expect(api.b).toBe(2);
    expect(renders).toBe(baseline);
  });
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: a suite of small cases
describe("useContainer — lazy subscriptions", () => {
  it("an unread derived value does not recompute", () => {
    let computes = 0;
    const lazy = defineContainer("lazy", {
      state: { a: 0, b: 0 },
      actions: (on) => ({
        bumpB: on((s) => ({ b: s.b + 1 })),
      }),
      derive: (s) => ({
        twiceB: () => {
          computes += 1;
          return s.b.value * 2;
        },
      }),
    });
    const LazyCtx = createContainerContext(lazy);
    let api!: ReturnType<typeof LazyCtx.useContainer>;

    function OnlyA() {
      api = LazyCtx.useContainer();
      return <span>{api.a}</span>;
    }
    function ReadsTwiceB() {
      const { twiceB } = LazyCtx.useContainer();
      return <em>{twiceB}</em>;
    }

    const first = render(
      <LazyCtx.Provider>
        <OnlyA />
      </LazyCtx.Provider>,
    );
    const baseline = computes;
    act(() => api.bumpB());
    act(() => api.bumpB());
    expect(computes).toBe(baseline);
    first.unmount();

    const second = render(
      <LazyCtx.Provider>
        <OnlyA />
        <ReadsTwiceB />
      </LazyCtx.Provider>,
    );
    const before = computes;
    act(() => api.bumpB());
    expect(computes).toBeGreaterThan(before); // a reader keeps it hot
    expect(second.container.querySelector("em")?.textContent).toBe("2");
  });

  it("subscriptions follow the keys read in each render", () => {
    const pair = defineContainer("pair-follow", {
      state: { a: 0, b: 0, showB: false },
      actions: (on) => ({
        bumpB: on((s) => ({ b: s.b + 1 })),
        toggleB: on((s) => ({ showB: !s.showB })),
      }),
    });
    const FollowCtx = createContainerContext(pair);
    let renders = 0;
    let api!: ReturnType<typeof FollowCtx.useContainer>;

    function Reader() {
      api = FollowCtx.useContainer();
      const { showB } = api;
      const b = showB ? api.b : "-";
      renders += 1;
      return <span data-testid="out">{b}</span>;
    }
    const { getByTestId } = render(
      <FollowCtx.Provider>
        <Reader />
      </FollowCtx.Provider>,
    );

    const off = renders;
    act(() => api.bumpB());
    expect(renders).toBe(off); // flag off: b not read, not subscribed

    act(() => api.toggleB());
    expect(renders).toBe(off + 1); // starting to read b costs no extra render
    expect(getByTestId("out").textContent).toBe("1");
    const on = renders;
    act(() => api.bumpB());
    expect(renders).toBe(on + 1); // flag on: b read, subscribed
    expect(getByTestId("out").textContent).toBe("2");

    act(() => api.toggleB());
    const off2 = renders;
    act(() => api.bumpB());
    expect(renders).toBe(off2); // flag off again: dropped
  });
});
