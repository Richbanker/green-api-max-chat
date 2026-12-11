import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "../src/api.ts";
import { runInbox, wait } from "../src/inbox.ts";

test("retry delay is capped and resets after successful polling", async () => {
  const controller = new AbortController();
  const delays = [];
  const statuses = [];
  let attempt = 0;
  await runInbox(
    {
      async receiveNotification() {
        attempt += 1;
        if (attempt === 7) return null;
        throw new ApiError("Network unavailable", true);
      },
    },
    controller.signal,
    () => assert.fail("No incoming message expected"),
    (status) => statuses.push(status.state),
    async (ms) => {
      delays.push(ms);
      if (delays.length === 8) controller.abort();
    },
  );
  assert.deepEqual(delays, [2000, 4000, 8000, 16000, 30000, 30000, 500, 2000]);
  assert.deepEqual(statuses, [
    "retrying", "retrying", "retrying", "retrying",
    "retrying", "retrying", "connected", "retrying",
  ]);
});

test("malformed notification stops polling without acknowledging the receipt", async () => {
  const statuses = [];
  let acknowledged = false;
  let delivered = false;
  let retried = false;
  const controller = new AbortController();
  await runInbox(
    {
      async receiveNotification() {
        return { receiptId: 1, body: { typeWebhook: "incomingMessageReceived" } };
      },
      async deleteNotification() {
        acknowledged = true;
        controller.abort();
      },
    },
    controller.signal,
    () => { delivered = true; },
    (status) => statuses.push(status.state),
    async () => { retried = true; controller.abort(); },
  );
  assert.equal(acknowledged, false);
  assert.equal(delivered, false);
  assert.equal(retried, false);
  assert.deepEqual(statuses, ["stopped"]);
});

test("wait rejects a signal that was already aborted with its original reason", async () => {
  const controller = new AbortController();
  const reason = new Error("cancelled");
  controller.abort(reason);
  await assert.rejects(wait(100, controller.signal), (error) => error === reason);
});

test("inbox does not publish connected status or pause after cancellation during acknowledgement", async () => {
  const controller = new AbortController();
  const events = [];
  await runInbox(
    {
      async receiveNotification() {
        events.push("receive");
        return { receiptId: 1, body: { typeWebhook: "stateInstanceChanged" } };
      },
      async deleteNotification(receiptId) {
        events.push(["acknowledge", receiptId]);
        controller.abort();
      },
    },
    controller.signal,
    () => events.push("message"),
    (status) => events.push(status.state),
    async () => { events.push("pause"); },
  );
  assert.deepEqual(events, ["receive", ["acknowledge", 1]]);
});

test("inbox stops retrying when cancellation interrupts the backoff delay", async () => {
  const controller = new AbortController();
  const events = [];
  await runInbox(
    {
      async receiveNotification() {
        events.push("receive");
        throw new ApiError("Network unavailable", true);
      },
    },
    controller.signal,
    () => events.push("message"),
    (status) => events.push(status.state),
    async (ms, signal) => {
      events.push(["pause", ms]);
      controller.abort();
      await wait(ms, signal);
    },
  );
  assert.deepEqual(events, ["receive", "retrying", ["pause", 2000]]);
});
