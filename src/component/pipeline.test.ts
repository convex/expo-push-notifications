import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "./_generated/api.js";
import type { Id } from "./_generated/dataModel.js";
import { FINALIZED_EPOCH } from "./schema.js";
import { setupTest, type Tester } from "./setup.test.js";
import {
  BASE_BATCH_DELAY,
  DEFAULT_RUNTIME_CONFIG,
  getFutureSegment,
} from "./shared.js";

// Captured before the fake clock is installed.
const realSetTimeout = setTimeout;

// These tests drive the whole pipeline through the public API: send -> batching
// loop -> workpool -> (mocked) Expo -> recorded result. They deliberately don't
// look at how batches get scheduled, so they should hold for any scheduler.

type ExpoMessage = { to: string; title?: string };
type ExpoTicket =
  | { status: "ok"; id: string }
  | { status: "error"; message: string; details?: { error: string } };

/**
 * Mock Expo's API, recording each request and when it arrived. Replies take
 * `replyDelayMs`.
 */
function mockExpo(
  respond: (message: ExpoMessage, call: number) => ExpoTicket,
  replyDelayMs = 0,
) {
  const requests: { at: number; messages: ExpoMessage[] }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      const messages = JSON.parse(init.body as string) as ExpoMessage[];
      const call = requests.length;
      requests.push({ at: Date.now(), messages });
      if (replyDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, replyDelayMs));
      }
      return new Response(
        JSON.stringify({ data: messages.map((m) => respond(m, call)) }),
        { status: 200 },
      );
    }),
  );
  return requests;
}

describe("end-to-end push notification pipeline", () => {
  let t: Tester;

  beforeEach(() => {
    vi.useFakeTimers();
    // Must be a realistic date: Workpool reads timestamps before the year 2000 as
    // its legacy queue format. The 10ms offset keeps sends made back to back in
    // the same 125ms `segment`; on a boundary they'd split into two batches.
    vi.setSystemTime(new Date("2026-01-01T00:00:00.010Z"));
    t = setupTest();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  async function send(user: string) {
    await t.mutation(api.public.recordPushNotificationToken, {
      userId: user,
      pushToken: `ExponentPushToken[${user}]`,
    });
    const id = await t.mutation(api.public.sendPushNotification, {
      userId: user,
      notification: { title: `hello ${user}` },
    });
    expect(id).not.toBeNull();
    return id!;
  }

  const get = (id: Id<"notifications">) =>
    t.query(api.public.getNotification, { id });

  /**
   * Run everything that's due over the next `ms`, in small steps so that actions
   * sleeping on the rate limiter interleave with scheduled functions. Always
   * covers the full duration, so that extra Expo calls would be noticed.
   */
  async function runFor(ms: number) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      // Returns once nothing is running, which may be before a later retry.
      await t.finishAllScheduledFunctions(
        () => vi.advanceTimersByTime(50),
        Infinity,
      );
    }
  }

  it("delivers a notification with a single Expo call", async () => {
    const requests = mockExpo(() => ({ status: "ok", id: "ticket-1" }));

    const id = await send("alice");
    expect((await get(id))?.state).toBe("awaiting_delivery");
    expect(requests).toHaveLength(0);

    await runFor(10_000);

    expect(await get(id)).toMatchObject({
      state: "delivered",
      expoTicketId: "ticket-1",
      numPreviousFailures: 0,
    });
    expect(requests.map((r) => r.messages)).toEqual([
      [{ to: "ExponentPushToken[alice]", title: "hello alice" }],
    ]);
  });

  it("combines separate sends into one Expo call", async () => {
    const requests = mockExpo((message) => ({
      status: "ok",
      id: `ticket for ${message.to}`,
    }));

    const users = ["alice", "bob", "carol"];
    const ids: Id<"notifications">[] = [];
    for (const user of users) {
      ids.push(await send(user));
    }

    await runFor(10_000);

    expect(requests).toHaveLength(1);
    expect(requests[0].messages.map((m) => m.to).sort()).toEqual(
      users.map((user) => `ExponentPushToken[${user}]`),
    );
    // Each notification gets its own ticket, not a neighbor's.
    for (const [i, id] of ids.entries()) {
      expect(await get(id)).toMatchObject({
        state: "delivered",
        expoTicketId: `ticket for ExponentPushToken[${users[i]}]`,
      });
    }
  });

  it("retries only the rate-limited notification, after its backoff", async () => {
    const requests = mockExpo((message, call) =>
      call === 0 && message.to === "ExponentPushToken[bob]"
        ? {
            status: "error",
            message: "rate exceeded",
            details: { error: "MessageRateExceeded" },
          }
        : { status: "ok", id: `ticket-${call}` },
    );

    const alice = await send("alice");
    const bob = await send("bob");

    await runFor(20_000);

    expect(requests).toHaveLength(2);
    expect(requests[0].messages).toHaveLength(2);
    expect(requests[1].messages.map((m) => m.to)).toEqual([
      "ExponentPushToken[bob]",
    ]);
    expect(requests[1].at - requests[0].at).toBeGreaterThanOrEqual(
      DEFAULT_RUNTIME_CONFIG.initialBackoffMs,
    );
    expect(await get(alice)).toMatchObject({
      state: "delivered",
      expoTicketId: "ticket-0",
      numPreviousFailures: 0,
    });
    expect(await get(bob)).toMatchObject({
      state: "delivered",
      expoTicketId: "ticket-1",
      numPreviousFailures: 1,
    });
  });

  /** Send 80 notifications a second for 5 seconds, then let everything finish. */
  async function sendSteadyStream() {
    const requests = mockExpo((message) => ({
      status: "ok",
      id: `ticket for ${message.title}`,
    }));
    // Send one first so that loading modules, which takes real time, doesn't
    // distort the stream.
    await send("alice");
    await runFor(10_000);
    requests.length = 0;

    const titles = Array.from({ length: 400 }, (_, i) => `message ${i}`);
    const intervalMs = 12.5;
    const start = Date.now();
    for (const [i, title] of titles.entries()) {
      await t.mutation(api.public.sendPushNotification, {
        userId: "alice",
        notification: { title },
      });
      const next = start + Math.round((i + 1) * intervalMs);
      await vi.advanceTimersByTimeAsync(next - Date.now());
      // Let the functions that just came due run before time moves on.
      await new Promise((resolve) => realSetTimeout(resolve, 0));
    }
    await runFor(20_000);
    return { requests, titles };
  }

  it("retries even if Expo replies after the loop has gone idle", async () => {
    // The loop stops looking for work a couple of seconds after the last batch,
    // so a retry recorded later than that has to wake it up again.
    const requests = mockExpo(
      (_message, call) =>
        call === 0
          ? {
              status: "error",
              message: "rate exceeded",
              details: { error: "MessageRateExceeded" },
            }
          : { status: "ok", id: `ticket-${call}` },
      5_000,
    );

    const id = await send("alice");
    await runFor(60_000);

    expect(requests).toHaveLength(2);
    expect(await get(id)).toMatchObject({
      state: "delivered",
      expoTicketId: "ticket-1",
      numPreviousFailures: 1,
    });
  });

  it("sends each notification exactly once under steady traffic", async () => {
    const { requests, titles } = await sendSteadyStream();
    const sent = requests.flatMap((r) => r.messages.map((m) => m.title!));
    expect(sent.sort()).toEqual([...titles].sort());
  }, 30_000);

  // Older versions scheduled `makeBatch` by name to wake their own loop. If it's
  // the only thing due after an upgrade, it has to start the new one.
  it("drains the queue when an older version's scheduled run fires", async () => {
    const requests = mockExpo(() => ({ status: "ok", id: "ticket-1" }));
    const id = await t.run(async (ctx) => {
      const segment = getFutureSegment(Date.now(), BASE_BATCH_DELAY);
      await ctx.scheduler.runAfter(BASE_BATCH_DELAY, internal.batch.makeBatch, {
        reloop: false,
        segment,
        logLevel: "ERROR",
      });
      return await ctx.db.insert("notifications", {
        token: "ExponentPushToken[alice]",
        metadata: { title: "queued before the upgrade" },
        state: "awaiting_delivery",
        numPreviousFailures: 0,
        segment,
        finalizedAt: FINALIZED_EPOCH,
      });
    });

    await runFor(10_000);

    expect((await get(id))?.state).toBe("delivered");
    expect(requests).toHaveLength(1);
  });
});
