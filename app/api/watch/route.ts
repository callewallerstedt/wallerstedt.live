import { randomUUID } from "node:crypto";
import { z } from "zod";
import { secretEqual } from "@/lib/accounting/auth";
import { AccountingError } from "@/lib/accounting/errors";
import { privateJson, route } from "@/lib/accounting/http";
import { voiceFetch, voiceInput } from "@/lib/os/voice-server";
import { readWatchReply, waitWatchReply, watchPayload, watchSchema, watchWebhook } from "@/lib/os/watch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorize(request: Request) {
  const token = process.env.WATCH_TOKEN;
  const given = request.headers.get("authorization") ?? `Bearer ${new URL(request.url).searchParams.get("key") ?? ""}`;
  if (!token || !secretEqual(given, `Bearer ${token}`)) throw new AccountingError("Unauthorized.", 401, "unauthorized");
}

export async function POST(request: Request) {
  return route(async () => {
    const started = Date.now();
    authorize(request);
    const { message, wait } = await voiceInput(request, watchSchema);
    const webhook = watchWebhook();
    if (!webhook) throw new AccountingError("Elon webhook is not configured.", 503, "voice_agent_unavailable");
    const id = randomUUID();
    const response = await voiceFetch(webhook.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${webhook.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(watchPayload(message, id)),
    });
    if (!response?.ok) throw new AccountingError("Elon did not accept the message.", 502, "voice_agent_delivery_failed");
    return privateJson({ ok: true, id, reply: await waitWatchReply(id, started + wait * 1000 - Date.now()) });
  });
}

export async function GET(request: Request) {
  return route(async () => {
    authorize(request);
    const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
    if (!id.success) throw new AccountingError("Invalid watch id.", 400, "voice_validation_error");
    return privateJson({ ok: true, id: id.data, reply: await readWatchReply(id.data) });
  });
}
