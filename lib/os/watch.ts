import { createHash } from "node:crypto";
import { z } from "zod";
import { getAccountingDb } from "@/lib/accounting/db";
import { resolveVoiceAgent } from "./voice-agents";

const ttl = 60 * 60 * 1000;

export const watchSchema = z.object({
  message: z.string().trim().min(1).max(1000),
  wait: z.number().min(0).max(50).default(45),
}).strict();

export const watchReplySchema = z.object({
  id: z.string().uuid(),
  text: z.string().trim().min(1).max(1000),
}).strict();

export const watchOwnerHash = (id: string) => createHash("sha256").update(`watch:${id}`).digest("hex");

export function watchWebhook(): { url: string; token: string } | undefined {
  const url = process.env.WATCH_WEBHOOK_URL;
  const token = process.env.WATCH_WEBHOOK_TOKEN;
  if (url && token) return { url, token };
  const elon = resolveVoiceAgent("elon");
  return elon && { url: elon.url, token: elon.token };
}

export function watchPayload(message: string, id: string, now = new Date()) {
  return {
    message: `[Apple Watch] ${message}`,
    source: "apple-watch",
    agent: "elon",
    timestamp: now.toISOString(),
    watch: {
      id,
      reply: {
        method: "POST",
        url: "https://www.wallerstedt.live/api/watch/reply",
        auth: "Bearer token read from /home/box/agent-data/shared/boss-voice-webhook-token (never print it)",
        body: { id, text: "<=300 chars, plain spoken sentence, no markdown" },
      },
    },
  };
}

export async function addWatchReply(id: string, text: string) {
  const db = getAccountingDb();
  await db.companyVoiceReply.create({ data: { ownerHash: watchOwnerHash(id), message: text, images: [], agent: "elon" } });
  await db.companyVoiceReply.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - ttl) } } }).catch(() => {});
}

export async function readWatchReply(id: string): Promise<string | null> {
  const rows = await getAccountingDb().companyVoiceReply.findMany({
    where: { ownerHash: watchOwnerHash(id) },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return rows.length ? rows.map((row) => row.message).join(" ") : null;
}

export async function waitWatchReply(id: string, ms: number, intervalMs = 1000): Promise<string | null> {
  const deadline = Date.now() + ms;
  for (;;) {
    const reply = await readWatchReply(id);
    const remaining = deadline - Date.now();
    if (reply !== null || remaining <= 0) return reply;
    await new Promise((resolve) => setTimeout(resolve, Math.min(intervalMs, remaining)));
  }
}
