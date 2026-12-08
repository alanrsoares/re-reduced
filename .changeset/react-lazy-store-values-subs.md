---
"@re-reduced/react": patch
---

`useContainer()` / `useStoreValues` now subscribe only to the keys a component rendered, so unread derived values stay lazy, and reads in event handlers no longer cause a re-render.
