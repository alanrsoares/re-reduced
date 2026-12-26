---
"@re-reduced/core": patch
"@re-reduced/adapter-kit": patch
"@re-reduced/react": patch
"@re-reduced/preact": patch
"@re-reduced/form": patch
---

Support projects that use `exactOptionalPropertyTypes`. These optional fields accept an explicit `undefined` in the types now, as they always did at run time:

- `init` of `createContainer` and `useContainer`
- `onError` of `QueryIntent`
- `onSuccess`, `onError` and `invalidates` of `MutationIntent`
- `debounceMs` and `onCancel` of `FormValidateAsyncIntent`, and `debounceMs` of `formValidateAsync`

Nothing changes in a project that does not use that option.

In a project that uses it, code that takes a whole intent must now allow for `undefined` in these fields. You can get a new type error in a type of your own, after `"onError" in intent`, or with `Required<QueryIntent>`. The old types did not show that the value can be `undefined`.
