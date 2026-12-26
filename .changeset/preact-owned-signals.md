---
"@re-reduced/preact": patch
---

`useSelect` now subscribes through Preact hooks, and the `@preact/signals` peer dependency is gone (#112). Update to this version together with `@re-reduced/signals` 0.2.1: version 0.2.5 tracks reads through `@preact/signals`, so its components do not re-render with the owned signal engine.

A signal in JSX (`{store.$state.x}`) renders nothing now, and TypeScript does not report it. Read the value with `useSelect`.
