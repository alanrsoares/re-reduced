---
"@re-reduced/core": patch
"@re-reduced/react": patch
---

`store.select` accepts an optional `equals` argument. While the next value is equal, the signal keeps its previous reference and does not notify. React's `useSelect` now uses it, so an equal object no longer wakes the component at all.
