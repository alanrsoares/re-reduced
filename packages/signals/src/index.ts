/**
 * @re-reduced/signals — zero-dependency push-pull signal engine (ADR-0012).
 *
 * - Versioned push-pull graph with O(1) epoch fast path for cached reads.
 * - Glitch-free diamond updates via `batch` + lazy `computed` verification.
 * - Dynamic dependency tracking with automatic hot/cold GC detachment.
 * - Change-only `subscribe(cb)` semantics (never fires synchronously on subscribe).
 */

export interface ReadSignal<T> {
  readonly value: T;
  peek(): T;
  subscribe(run: (value: T) => void): () => void;
}

export interface WriteSignal<T> extends ReadSignal<T> {
  value: T;
}

interface DepLink {
  source: SourceNode;
  version: number;
}

interface SourceNode {
  _version: number;
  _refresh?(): void;
  _addSub(sub: SubscriberNode): void;
  _removeSub(sub: SubscriberNode): void;
}

interface SubscriberNode {
  _notify(): void;
  _track(source: SourceNode): void;
}

const CLEAN = 0;
const DIRTY = 1;
const COMPUTING = 2;
const HAS_VALUE = 4;

const MAX_FLUSH_PASSES = 100;

// The loops below index arrays, and `as` drops the `undefined` that
// noUncheckedIndexedAccess adds: each index is in bounds. Do not change them to
// for...of. That captures the array, and `_deps` can be replaced during a loop.

let globalVersion = 0;
let activeSub: SubscriberNode | undefined;
let batchDepth = 0;
let pendingEffects: EffectNode[] = [];

const flushIfTopLevel = (): void => {
  batchDepth -= 1;
  if (batchDepth > 0 || pendingEffects.length === 0) return;

  let passes = 0;
  while (pendingEffects.length > 0) {
    if (++passes > MAX_FLUSH_PASSES) {
      pendingEffects = [];
      throw new Error("Infinite effect loop detected in @re-reduced/signals");
    }
    const queue = pendingEffects;
    pendingEffects = [];
    for (let i = 0; i < queue.length; i++) {
      const eff = queue[i] as EffectNode;
      eff._queued = false;
      eff._run();
    }
  }
};

class SignalNode<T> implements WriteSignal<T>, SourceNode {
  _value: T;
  _version = 0;
  _subs: Set<SubscriberNode> | undefined;

  constructor(value: T) {
    this._value = value;
  }

  get value(): T {
    if (activeSub !== undefined) activeSub._track(this);
    return this._value;
  }

  set value(next: T) {
    if (Object.is(this._value, next)) return;
    this._value = next;
    this._version += 1;
    globalVersion += 1;
    const subs = this._subs;
    if (subs !== undefined && subs.size > 0) {
      batchDepth += 1;
      try {
        for (const sub of subs) sub._notify();
      } finally {
        flushIfTopLevel();
      }
    }
  }

  peek(): T {
    return this._value;
  }

  subscribe(run: (value: T) => void): () => void {
    return subscribeSignal(this, run);
  }

  _addSub(sub: SubscriberNode): void {
    if (this._subs === undefined) this._subs = new Set();
    this._subs.add(sub);
  }

  _removeSub(sub: SubscriberNode): void {
    this._subs?.delete(sub);
  }
}

class ComputedNode<T> implements ReadSignal<T>, SourceNode, SubscriberNode {
  _fn: () => T;
  _value: T = undefined as T;
  _version = 0;
  _globalVersion = -1;
  _flags = DIRTY;
  _deps: DepLink[] = [];
  _depSeen: Set<SourceNode> | undefined;
  _subs: Set<SubscriberNode> | undefined;

  constructor(fn: () => T) {
    this._fn = fn;
  }

  get value(): T {
    this._refresh();
    if (activeSub !== undefined) activeSub._track(this);
    return this._value;
  }

  peek(): T {
    this._refresh();
    return this._value;
  }

  subscribe(run: (value: T) => void): () => void {
    return subscribeSignal(this, run);
  }

  _isHot(): boolean {
    return this._subs !== undefined && this._subs.size > 0;
  }

  _addSub(sub: SubscriberNode): void {
    if (this._subs === undefined) this._subs = new Set();
    const wasCold = this._subs.size === 0;
    this._subs.add(sub);
    if (wasCold) {
      this._refresh();
      for (let i = 0; i < this._deps.length; i++) {
        (this._deps[i] as DepLink).source._addSub(this);
      }
    }
  }

  _removeSub(sub: SubscriberNode): void {
    if (this._subs === undefined) return;
    this._subs.delete(sub);
    if (this._subs.size === 0) {
      for (let i = 0; i < this._deps.length; i++) {
        (this._deps[i] as DepLink).source._removeSub(this);
      }
    }
  }

  _notify(): void {
    if ((this._flags & DIRTY) !== 0) return;
    this._flags |= DIRTY;
    const subs = this._subs;
    if (subs !== undefined) {
      for (const sub of subs) sub._notify();
    }
  }

  _track(source: SourceNode): void {
    if (this._depSeen === undefined) this._depSeen = new Set();
    if (this._depSeen.has(source)) return;
    this._depSeen.add(source);
    this._deps.push({ source, version: source._version });
  }

  // biome-ignore lint/complexity/noExcessiveLinesPerFunction: hot path: verify, recompute and relink in one pass
  _refresh(): void {
    if ((this._flags & COMPUTING) !== 0) {
      throw new Error("Cycle detected in computed signal");
    }
    if ((this._flags & HAS_VALUE) !== 0 && this._globalVersion === globalVersion) {
      return;
    }

    // If we already have a cached value, verify whether any upstream dependency
    // actually changed version before re-running `_fn`.
    if ((this._flags & HAS_VALUE) !== 0) {
      let changed = false;
      const deps = this._deps;
      for (let i = 0; i < deps.length; i++) {
        const dep = deps[i] as DepLink;
        dep.source._refresh?.();
        if (dep.source._version !== dep.version) {
          changed = true;
          break;
        }
      }
      if (!changed) {
        this._flags &= ~DIRTY;
        this._globalVersion = globalVersion;
        return;
      }
    }

    const hot = this._isHot();
    const prevDeps = this._deps;
    this._deps = [];
    this._depSeen?.clear();

    const prevSub = activeSub;
    activeSub = this;
    this._flags |= COMPUTING;
    let next: T;
    try {
      next = this._fn();
    } catch (err) {
      // Restore previous deps on error so future reads can still recover.
      this._deps = prevDeps;
      this._flags = (this._flags & ~COMPUTING) | DIRTY;
      activeSub = prevSub;
      throw err;
    }
    this._flags &= ~COMPUTING;
    activeSub = prevSub;

    if (hot) {
      for (let i = 0; i < this._deps.length; i++) {
        (this._deps[i] as DepLink).source._addSub(this);
      }
      const nextSeen = this._depSeen;
      for (let i = 0; i < prevDeps.length; i++) {
        const src = (prevDeps[i] as DepLink).source;
        if (!nextSeen?.has(src)) src._removeSub(this);
      }
    }

    if ((this._flags & HAS_VALUE) === 0 || !Object.is(this._value, next)) {
      this._value = next;
      this._version += 1;
    }
    this._flags = HAS_VALUE | CLEAN;
    this._globalVersion = globalVersion;
  }
}

/** An effect body may return nothing or a cleanup, so `void` must stay in the union. */
// biome-ignore lint/suspicious/noConfusingVoidType: callbacks that return nothing must stay assignable
type EffectFn = () => void | (() => void);

class EffectNode implements SubscriberNode {
  _fn: EffectFn;
  _cleanup: (() => void) | undefined;
  _deps: DepLink[] = [];
  _depSeen: Set<SourceNode> | undefined;
  _disposed = false;
  _queued = false;
  _initialized = false;

  constructor(fn: EffectFn) {
    this._fn = fn;
  }

  _notify(): void {
    if (this._disposed || this._queued) return;
    this._queued = true;
    pendingEffects.push(this);
  }

  _track(source: SourceNode): void {
    if (this._depSeen === undefined) this._depSeen = new Set();
    if (this._depSeen.has(source)) return;
    this._depSeen.add(source);
    this._deps.push({ source, version: source._version });
  }

  _needsRun(): boolean {
    if (!this._initialized) return true;
    const deps = this._deps;
    for (let i = 0; i < deps.length; i++) {
      const dep = deps[i] as DepLink;
      dep.source._refresh?.();
      if (dep.source._version !== dep.version) return true;
    }
    return false;
  }

  _run(): void {
    if (this._disposed || !this._needsRun()) return;

    if (this._cleanup !== undefined) {
      const clean = this._cleanup;
      this._cleanup = undefined;
      clean();
    }

    const prevDeps = this._deps;
    this._deps = [];
    this._depSeen?.clear();

    const prevSub = activeSub;
    activeSub = this;
    let cleanup: ReturnType<EffectFn>;
    try {
      cleanup = this._fn();
    } finally {
      activeSub = prevSub;
      this._initialized = true;
      for (let i = 0; i < this._deps.length; i++) {
        (this._deps[i] as DepLink).source._addSub(this);
      }
      const nextSeen = this._depSeen;
      for (let i = 0; i < prevDeps.length; i++) {
        const src = (prevDeps[i] as DepLink).source;
        if (!nextSeen?.has(src)) src._removeSub(this);
      }
    }

    if (typeof cleanup === "function") {
      if (this._disposed) {
        cleanup();
      } else {
        this._cleanup = cleanup;
      }
    }
  }

  _dispose(): void {
    if (this._disposed) return;
    this._disposed = true;
    if (this._cleanup !== undefined) {
      const clean = this._cleanup;
      this._cleanup = undefined;
      clean();
    }
    for (let i = 0; i < this._deps.length; i++) {
      (this._deps[i] as DepLink).source._removeSub(this);
    }
    this._deps = [];
  }
}

const subscribeSignal = <T>(source: ReadSignal<T>, run: (value: T) => void): (() => void) => {
  let has = false;
  let last: T;
  const eff = new EffectNode(() => {
    const next = source.value;
    if (!has) {
      has = true;
      last = next;
      return;
    }
    if (!Object.is(next, last)) {
      last = next;
      run(next);
    }
  });
  eff._run();
  return () => eff._dispose();
};

export const signal = <T>(value: T): WriteSignal<T> => new SignalNode(value);

export const computed = <T>(fn: () => T): ReadSignal<T> => new ComputedNode(fn);

export const effect = (fn: EffectFn): (() => void) => {
  const eff = new EffectNode(fn);
  eff._run();
  return () => eff._dispose();
};

export const batch = <T>(fn: () => T): T => {
  batchDepth += 1;
  try {
    return fn();
  } finally {
    flushIfTopLevel();
  }
};
