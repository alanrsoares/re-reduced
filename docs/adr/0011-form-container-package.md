# Form container helpers in `@re-reduced/form`

`@re-reduced/form` ships `defineFormContainer` — a higher-order builder that
produces a standard `ContainerDef` with typed form state, Standard Schema
validation (Zod, Valibot, ArkType), array-field helpers, async validation and
submission via Effect Intents, and thin React/Preact hooks (`useFormContainer`,
`useField`, `useArrayField`).

## Context

Forms in component-scoped features rarely live alone: they sit inside multi-step
wizards, drawers, or unsaved-changes state machines. Pairing `re-reduced` with a
separate form library creates two competing state systems in the same feature.

At the same time, `@re-reduced/core` must stay minimal and dependency-free. Form
ergonomics belong in a dedicated package that builds strictly on top of
`defineContainer`, per-field signals, and Effect Intents.

## Decision

- **Separate package**: `@re-reduced/form` with `.`, `./react`, and `./preact`
  subpath exports. `@re-reduced/core` stays untouched.
- **Standard Schema v1**: Validators accept any Standard Schema v1 object
  (`~standard.validate`, natively implemented by Zod v3.24+/v4, Valibot,
  ArkType) as well as plain sync/async functions. Zero runtime dependency on any
  schema library.
- **Grouped form state + fine-grained field selectors**: State keys are grouped
  (`values`, `initialValues`, `errors`, `formError`, `touched`, `dirty`,
  `validating`, `isSubmitting`, `submitCount`, `submitError`). `useField`
  subscribes to a single field slice with `shallow` equality, so typing in one
  field never re-renders sibling fields.
- **Flat fields + typed array helpers (v1)**: `setField` uses a mapped union
  payload so each field name narrows its value type. Array-typed fields get
  `pushField`, `removeField`, `insertField`, `moveField`, and `replaceField`.
  Nested dot-paths can be added later without breaking the flat API.
- **Async validation and submission as Effect Intents**: `formValidateAsync`
  (with per-key debounce and stale-request abort) and `formSubmit` are emitted
  from the container's `effects` block. `createFormInterpreters()` ships the
  default interpreter; `createFormStore` and `useFormContainer` wire it
  automatically while still allowing custom interpreters or overrides in tests.
- **Extensible `defineFormContainer`**: Accepts optional `state`, `actions`,
  `derive`, and `effects` extensions so a form container can own surrounding
  feature state (e.g. wizard steps, draft status) in one `ContainerDef`.

## Consequences

- Forms are ordinary `ContainerDef`s: they work with `useContainer`,
  `createContainerContext`, React, Preact, and headless unit tests.
- Zero runtime dependency on Zod while remaining 100% compatible with Zod
  schemas at both the form and field level.
- Editing a field still re-evaluates sibling `useField` selector closures
  (because `values` is one top-level signal), though `computed` + `shallow`
  bail-out prevents sibling React/Preact re-renders.
