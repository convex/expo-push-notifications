# Changelog

## 0.4.4

### Patch Changes

- Return `expoTicketId` and `errorMessage` from `getNotification` and
  `getNotificationsForUser`, so apps can look up Expo push receipts and see why
  a notification failed.

- Update the internal Workpool dependency to 0.5.x. This requires Convex 1.47 or
  later.

## 0.4.3

### Patch Changes

- Return the registered component API from the test registration helper.
  ([#118](https://github.com/convex/expo-push-notifications/issues/118))

## 0.4.2

- Include `src/test.ts` in the release

## 0.4.1

- Switch to workpool + rate limiter instead of custom runner.
- Exclude test files from build.
- Fix test fixture to register nested Workpool
- Improves the `ctx` arg types to be more compatible with convex 1.41+
- add EXPO_ACCESS_TOKEN component env (#89)
- add LOG_LEVEL component env var and deprecate config field (#100)- Add
  collapseId and tag pass-through to notification fields (#99)
- Updates the /test entrypoint for compatibility with convex-test's new
  `defineTestApp` capability.

## 0.3.1

- Fixes handling of non-ok expo response (credit: sanches89)

## 0.3.0

- Adds a batch endpoint for sending push notifications
- Adds /test and /\_generated/component.js entrypoints
- Drops commonjs support
- Improves source mapping for generated files
- Changes to a statically generated component API
