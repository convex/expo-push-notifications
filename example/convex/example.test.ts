import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api.js";
import { initConvexTest } from "./setup.test.js";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

// Covers the component's `/test` entrypoint: an app's own tests can only send if
// it registers every nested component.
test("an app can test sending through the component", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({ data: [{ status: "ok", id: "ticket-1" }] }),
    ),
  );
  const t = initConvexTest();
  await t.mutation(api.example.recordPushNotificationToken, {
    name: "alice",
    token: "ExponentPushToken[alice]",
  });
  const [alice] = await t.query(api.example.getUsers, {});
  const id = await t.mutation(api.example.sendPushNotification, {
    to: alice._id,
    title: "hello",
  });

  await t.finishAllScheduledFunctions(() => vi.advanceTimersByTime(50), 10_000);

  expect(await t.query(api.example.getNotificationStatus, { id: id! })).toBe(
    "delivered",
  );
});
