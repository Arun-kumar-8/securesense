import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const submitEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ eventType: z.enum(["share", "clipboard", "queued_scan"]), source: z.string().max(100), content: z.string().min(1).max(5000) }).parse(d))
  .handler(async ({ data, context }) => {
    const { processEvent } = await import("./background.server");
    return processEvent(context, data);
  });

export const getPushConfig = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { vapidPublicKey } = await import("./push.server");
    return { publicKey: await vapidPublicKey() };
  });

export const savePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ endpoint: z.string().url().max(1000), p256dh: z.string().max(200), auth: z.string().max(100), userAgent: z.string().max(300).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("push_subscriptions").delete().eq("endpoint", data.endpoint);
    const { error } = await context.supabase.from("push_subscriptions").insert({ user_id: context.userId, endpoint: data.endpoint, p256dh: data.p256dh, auth: data.auth, user_agent: data.userAgent ?? null });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const removePushSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ endpoint: z.string().max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    await context.supabase.from("push_subscriptions").delete().eq("endpoint", data.endpoint);
    return { ok: true };
  });

export const sendTestPush = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: subs } = await context.supabase.from("push_subscriptions").select("id,endpoint");
    if (!subs?.length) throw new Error("No device is subscribed yet.");
    const { sendPush } = await import("./push.server");
    let ok = 0;
    for (const s of subs) { const r = await sendPush(s.endpoint); if (r.ok) ok++; else if (r.gone) await context.supabase.from("push_subscriptions").delete().eq("id", s.id); }
    return { sent: ok, total: subs.length };
  });
