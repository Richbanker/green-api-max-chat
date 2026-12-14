import assert from "node:assert/strict";
import { test } from "node:test";
import { ApiError } from "../src/api.ts";
import { parseIncoming } from "../src/chat.ts";

const notification = {
  typeWebhook: "incomingMessageReceived",
  idMessage: "timestamp-test",
  senderData: { chatId: "10000000", chatType: "user" },
  messageData: {
    typeMessage: "textMessage",
    textMessageData: { textMessage: "Test" },
  },
};

test("incoming timestamps are converted from seconds to milliseconds", () => {
  for (const timestamp of [0, 1763115112, 8640000000000]) {
    const incoming = parseIncoming({ ...notification, timestamp });
    assert.equal(incoming.message.timestamp, timestamp * 1000);
    assert.ok(Number.isFinite(new Date(incoming.message.timestamp).getTime()));
  }
});

test("invalid or unrepresentable incoming timestamps are rejected", () => {
  for (const timestamp of [
    undefined,
    null,
    "1763115112",
    NaN,
    Infinity,
    -Infinity,
    8640000000001,
    -8640000000001,
  ]) {
    assert.throws(() => parseIncoming({ ...notification, timestamp }), ApiError);
  }
});
