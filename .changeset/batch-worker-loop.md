---
"@convex-dev/expo-push-notifications": minor
---

Run the batching loop on `@convex-dev/batch-worker`, which restarts itself if it
dies, in place of the component's own scheduler.

Notifications queued by an older version are still sent after upgrading, and
upgrading resumes sending if it was paused with `shutdown`.

The `/test` entrypoint now registers every nested component, so apps can test
sending notifications.
