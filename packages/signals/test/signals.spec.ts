import { describe, expect, it } from "bun:test";
import { batch, computed, effect, signal } from "../src";

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: a suite of small cases
describe("@re-reduced/signals", () => {
  it("reads, writes, peeks, and uses Object.is equality", () => {
    const s = signal(1);
    expect(s.value).toBe(1);
    expect(s.peek()).toBe(1);

    let runs = 0;
    const unsub = s.subscribe(() => {
      runs += 1;
    });
    // Change-only subscribe: never fires synchronously on subscribe
    expect(runs).toBe(0);

    s.value = 1;
    expect(runs).toBe(0);

    s.value = 2;
    expect(runs).toBe(1);
    expect(s.value).toBe(2);

    // NaN equality via Object.is
    const n = signal(Number.NaN);
    let nanRuns = 0;
    const unsubNan = n.subscribe(() => {
      nanRuns += 1;
    });
    n.value = Number.NaN;
    expect(nanRuns).toBe(0);

    unsub();
    s.value = 3;
    expect(runs).toBe(1);
    unsubNan();
  });

  it("evaluates computed lazily, caches reads, and bails out when equal", () => {
    const count = signal(1);
    const unrelated = signal("a");
    let computes = 0;
    const isPositive = computed(() => {
      computes += 1;
      return count.value > 0;
    });

    // Lazy: never ran yet
    expect(computes).toBe(0);
    expect(isPositive.value).toBe(true);
    expect(computes).toBe(1);

    // Cached read
    expect(isPositive.value).toBe(true);
    expect(computes).toBe(1);

    // Unrelated signal change does not recompute
    unrelated.value = "b";
    expect(isPositive.value).toBe(true);
    expect(computes).toBe(1);

    // Bail-out: count changes 1 -> 2, but isPositive stays true -> subscriber not notified
    let subCalls = 0;
    const unsub = isPositive.subscribe(() => {
      subCalls += 1;
    });
    count.value = 2;
    expect(isPositive.value).toBe(true);
    expect(computes).toBe(2);
    expect(subCalls).toBe(0);

    // Now flips to false -> subscriber notified once
    count.value = -1;
    expect(subCalls).toBe(1);
    expect(isPositive.value).toBe(false);
    unsub();
  });

  it("is glitch-free across diamond dependencies", () => {
    const a = signal(1);
    const b = computed(() => a.value * 2);
    const c = computed(() => a.value * 10);
    const seen: number[] = [];
    let dRuns = 0;
    const d = computed(() => {
      dRuns += 1;
      return b.value + c.value;
    });

    const dispose = effect(() => {
      seen.push(d.value);
    });

    expect(seen).toEqual([12]);
    expect(dRuns).toBe(1);

    a.value = 2;
    expect(seen).toEqual([12, 24]);
    expect(dRuns).toBe(2);

    dispose();
  });

  it("coalesces writes in nested batches and skips no-op round-trips", () => {
    const a = signal(1);
    const b = signal(2);
    const seen: number[] = [];

    const dispose = effect(() => {
      seen.push(a.value + b.value);
    });
    expect(seen).toEqual([3]);

    const ret = batch(() => {
      a.value = 10;
      batch(() => {
        b.value = 20;
      });
      // Still inside outer batch: effect has not run yet
      expect(seen).toEqual([3]);
      return "ok";
    });
    expect(ret).toBe("ok");
    expect(seen).toEqual([3, 30]);

    // Round-trip back to original value in batch -> no subscriber notification
    let subCalls = 0;
    const unsub = a.subscribe(() => {
      subCalls += 1;
    });
    batch(() => {
      a.value = 999;
      a.value = 10;
    });
    expect(subCalls).toBe(0);

    unsub();
    dispose();
  });

  it("cleans up dynamic branch dependencies and effect cleanups", () => {
    const cond = signal(true);
    const a = signal(1);
    const b = signal(100);
    let runs = 0;
    let cleanups = 0;
    const seen: number[] = [];

    const dispose = effect(() => {
      runs += 1;
      seen.push(cond.value ? a.value : b.value);
      return () => {
        cleanups += 1;
      };
    });

    expect(seen).toEqual([1]);
    expect(runs).toBe(1);
    expect(cleanups).toBe(0);

    // Changing inactive branch b does not trigger effect
    b.value = 200;
    expect(runs).toBe(1);

    // Flip to false -> runs cleanup, switches dep to b, drops a
    cond.value = false;
    expect(seen).toEqual([1, 200]);
    expect(runs).toBe(2);
    expect(cleanups).toBe(1);

    // Changing a no longer triggers effect
    a.value = 2;
    expect(runs).toBe(2);

    dispose();
    expect(cleanups).toBe(2);
    b.value = 300;
    expect(runs).toBe(2);
  });

  it("peek() reads without tracking and refreshes stale computeds", () => {
    const a = signal(1);
    const doubled = computed(() => a.value * 2);
    let effectRuns = 0;

    const dispose = effect(() => {
      effectRuns += 1;
      expect(doubled.peek()).toBe(2);
    });
    expect(effectRuns).toBe(1);

    a.value = 5;
    expect(effectRuns).toBe(1); // peek did not subscribe
    expect(doubled.peek()).toBe(10); // peek still returns fresh computed value
    dispose();
  });

  it("detects cycles and recovers from errors in computed", () => {
    const c: ReturnType<typeof computed<number>> = computed(() => c.value + 1);
    expect(() => c.value).toThrow("Cycle detected");

    const x = signal(0);
    const inv = computed(() => {
      if (x.value === 0) throw new Error("div0");
      return 10 / x.value;
    });

    expect(() => inv.value).toThrow("div0");
    x.value = 2;
    expect(inv.value).toBe(5);
  });
});
