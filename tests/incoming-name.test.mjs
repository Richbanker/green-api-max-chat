import assert from "node:assert/strict";
import { test } from "node:test";
import { parseIncoming } from "../src/chat.ts";

function incoming(sender) {
  return parseIncoming({
    typeWebhook: "incomingMessageReceived",
    idMessage: "test-message",
    timestamp: 1763115112,
    senderData: { chatId: "test-chat", chatType: "user", ...sender },
    messageData: {
      typeMessage: "textMessage",
      textMessageData: { textMessage: "Test" },
    },
  });
}

test("a blank contact name does not hide a valid sender name", () => {
  assert.equal(incoming({ senderContactName: "  ", senderName: "Anna" }).name, "Anna");
});

test("non-string names are skipped in favor of a valid chat name", () => {
  assert.equal(incoming({ senderContactName: {}, senderName: 123, chatName: "Alex" }).name, "Alex");
});

test("valid contact name takes priority and missing names use the existing fallback", () => {
  assert.equal(incoming({ senderContactName: "Contact", senderName: "Sender" }).name, "Contact");
  assert.equal(incoming({ senderName: " " }).name, "Чат test-chat");
});
