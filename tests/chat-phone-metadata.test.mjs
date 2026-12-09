import assert from "node:assert/strict";
import { test } from "node:test";
import { chatReducer } from "../src/chat.ts";

const incoming = {
  chatId: "chat-demo",
  name: "Контакт",
  message: { id: "first", text: "Первое", timestamp: 1000, direction: "incoming" },
};

test("a later notification can fill missing phone metadata", () => {
  const original = chatReducer([], { type: "incoming", incoming });
  const result = chatReducer(original, {
    type: "incoming",
    incoming: { ...incoming, phone: "79990000001", message: { ...incoming.message, id: "second" } },
  });
  assert.equal(result[0].phone, "79990000001");
  assert.equal(result[0].messages.length, 2);
  assert.equal(original[0].phone, undefined);
});

test("later notifications preserve an existing phone when missing or different", () => {
  const original = chatReducer([], { type: "open", id: incoming.chatId, phone: "79990000001" });
  const result = chatReducer(original, { type: "incoming", incoming });
  const next = chatReducer(result, {
    type: "incoming",
    incoming: { ...incoming, phone: "79990000002", message: { ...incoming.message, id: "second" } },
  });
  assert.equal(result[0].phone, "79990000001");
  assert.equal(next[0].phone, "79990000001");
});
