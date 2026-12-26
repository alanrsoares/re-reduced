# @re-reduced/form

## 0.1.2

### Patch Changes

- 2b80a2f: Support projects that use `exactOptionalPropertyTypes`. These optional fields accept an explicit `undefined` in the types now, as they always did at run time:
  
  - `init` of `createContainer` and `useContainer`
  - `onError` of `QueryIntent`
  - `onSuccess`, `onError` and `invalidates` of `MutationIntent`
  - `debounceMs` and `onCancel` of `FormValidateAsyncIntent`, and `debounceMs` of `formValidateAsync`
  
  Nothing changes in a project that does not use that option.
  
  In a project that uses it, code that takes a whole intent must now allow for `undefined` in these fields. You can get a new type error in a type of your own, after `"onError" in intent`, or with `Required<QueryIntent>`. The old types did not show that the value can be `undefined`.
- 787b87c: Add the MIT `LICENSE` file to the package.
- Updated dependencies [2b80a2f]
- Updated dependencies [787b87c]
  - @re-reduced/core@0.4.2

## 0.1.1

### Patch Changes

- d2ef047: Bump `@onrails/result` to `^0.5.4`.
