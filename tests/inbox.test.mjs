import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "../src/api.ts";
import { runInbox } from "../src/inbox.ts";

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
  const controller = new AbortController();
  await runInbox(
    {
      async receiveNotification() {
        return { receiptId: 1, body: { typeWebhook: "incomingMessageReceived" } };
      },
      async deleteNotification() {
        assert.fail("Malformed notification must not be acknowledged");
      },
    },
    controller.signal,
    () => assert.fail("Malformed notification must not be delivered"),
    (status) => statuses.push(status.state),
    async () => assert.fail("Non-retryable parse failure must not retry"),
  );
  assert.deepEqual(statuses, ["stopped"]);
});
