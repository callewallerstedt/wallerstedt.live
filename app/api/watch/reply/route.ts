import { secretEqual } from "@/lib/accounting/auth";
import { AccountingError } from "@/lib/accounting/errors";
import { privateJson, route } from "@/lib/accounting/http";
import { voiceInput } from "@/lib/os/voice-server";
import { addWatchReply, watchReplySchema } from "@/lib/os/watch";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return route(async () => {
    const token = process.env.BOSS_VOICE_INBOX_TOKEN || process.env.BOSS_VOICE_WEBHOOK_TOKEN;
    if (!token || !secretEqual(request.headers.get("authorization") ?? "", `Bearer ${token}`)) throw new AccountingError("Unauthorized.", 401, "unauthorized");
    const { id, text } = await voiceInput(request, watchReplySchema);
    await addWatchReply(id, text);
    return privateJson({ ok: true }, 201);
  });
}
