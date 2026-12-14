---
"@convex-dev/expo-push-notifications": patch
---

Return `expoTicketId` and `errorMessage` from `getNotification` and
`getNotificationsForUser`, so apps can look up Expo push receipts and see why a
notification failed.
