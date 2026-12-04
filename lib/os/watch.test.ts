import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { POST } from "../../app/api/watch/route";
import { watchOwnerHash, watchPayload, watchReplySchema, watchSchema, watchWebhook } from "./watch";

const id = "0b9c3f5e-8d2a-4c61-9f3e-2a7b1c4d5e6f";

function withEnv(t: test.TestContext, values: Record<string, string | undefined>) {
  const original = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  const apply = (next: Record<string, string | undefined>) => Object.entries(next).forEach(([key, value]) => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  });
  t.after(() => apply(original));
  apply(values);
}

test("watch owner hash is stable and never equals a Live inbox hash", () => {
  assert.equal(watchOwnerHash(id), watchOwnerHash(id));
  assert.match(watchOwnerHash(id), /^[0-9a-f]{64}$/);
  assert.notEqual(watchOwnerHash(id), createHash("sha256").update(id).digest("hex"));
  assert.notEqual(watchOwnerHash(id), watchOwnerHash("1b9c3f5e-8d2a-4c61-9f3e-2a7b1c4d5e6f"));
});

test("watch webhook prefers WATCH_* over Elon and is undefined when neither is set", (t) => {
  withEnv(t, {
    WATCH_WEBHOOK_URL: "https://watch.example.com/hook",
    WATCH_WEBHOOK_TOKEN: "watch-token",
    VOICE_AGENT_WEBHOOKS: JSON.stringify({ elon: { url: "https://elon.example.com/voice", token: "elon-token" } }),
    BOSS_VOICE_WEBHOOK_URL: undefined,
    BOSS_VOICE_WEBHOOK_TOKEN: undefined,
  });
  assert.deepEqual(watchWebhook(), { url: "https://watch.example.com/hook", token: "watch-token" });
  delete process.env.WATCH_WEBHOOK_TOKEN;
  assert.deepEqual(watchWebhook(), { url: "https://elon.example.com/voice", token: "elon-token" });
  process.env.VOICE_AGENT_WEBHOOKS = "{}";
  assert.equal(watchWebhook(), undefined);
});

test("watch payload targets Elon with reply instructions and no secrets", (t) => {
  withEnv(t, { WATCH_WEBHOOK_TOKEN: "watch-secret", BOSS_VOICE_WEBHOOK_TOKEN: "boss-secret", WATCH_TOKEN: "wrist-secret" });
  const payload = watchPayload("Status?", id, new Date("2026-12-04T10:00:00Z"));
  assert.equal(payload.message, "[Apple Watch] Status?");
  assert.equal(payload.source, "apple-watch");
  assert.equal(payload.agent, "elon");
  assert.equal(payload.timestamp, "2026-12-04T10:00:00.000Z");
  assert.equal(payload.watch.id, id);
  assert.equal(payload.watch.reply.url, "https://www.wallerstedt.live/api/watch/reply");
  assert.equal(payload.watch.reply.body.id, id);
  const json = JSON.stringify(payload);
  for (const secret of ["watch-secret", "boss-secret", "wrist-secret"]) assert.ok(!json.includes(secret));
});

test("watch schemas bound message, wait and reply", () => {
  assert.deepEqual(watchSchema.parse({ message: " hi " }), { message: "hi", wait: 45 });
  assert.equal(watchSchema.parse({ message: "hi", wait: 0 }).wait, 0);
  for (const body of [{ message: " " }, { message: "x".repeat(1001) }, { message: "hi", wait: 51 }, { message: "hi", wait: -1 }, {}]) {
    assert.equal(watchSchema.safeParse(body).success, false);
  }
  assert.equal(watchReplySchema.safeParse({ id, text: "Done." }).success, true);
  for (const body of [{ id: "nope", text: "Done." }, { id, text: "" }, { id, text: "x".repeat(1001) }]) {
    assert.equal(watchReplySchema.safeParse(body).success, false);
  }
});

test("watch POST rejects bad tokens and bad bodies before any network or DB", async (t) => {
  withEnv(t, { WATCH_TOKEN: "wrist-token", WATCH_WEBHOOK_URL: undefined, WATCH_WEBHOOK_TOKEN: undefined, VOICE_AGENT_WEBHOOKS: "{}" });
  const post = (headers: Record<string, string>, body: unknown) => POST(new Request("https://www.wallerstedt.live/api/watch", {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
  }));
  assert.equal((await post({}, { message: "hi" })).status, 401);
  assert.equal((await post({ Authorization: "Bearer wrong" }, { message: "hi" })).status, 401);
  assert.equal((await post({ Authorization: "Bearer wrist-token" }, { message: "" })).status, 400);
  assert.equal((await post({ Authorization: "Bearer wrist-token" }, { message: "hi", wait: 99 })).status, 400);
  const keyed = (key: string) => POST(new Request(`https://www.wallerstedt.live/api/watch?key=${key}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: "" }),
  }));
  assert.equal((await keyed("wrist-token")).status, 400);
  assert.equal((await keyed("wrong")).status, 401);
  assert.equal((await keyed("")).status, 401);
  delete process.env.WATCH_TOKEN;
  assert.equal((await keyed("")).status, 401);
  assert.equal((await post({ Authorization: "Bearer " }, { message: "hi" })).status, 401);
});
