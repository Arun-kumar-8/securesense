import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const Input = z.object({
  type: z.enum(["link", "message", "screenshot", "apk", "email", "call"]),
  content: z.string().max(20000).default(""),
  image: z.string().max(7_000_000).optional(),
});

export const runScan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { performScan } = await import("./scan.server");
    return performScan(context, data);
  });

// APK upload: FormData { file, notes }. Static analysis only — the APK is never installed or executed.
export const runApkScan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error("Invalid upload.");
    const file = d.get("file");
    if (!(file instanceof File)) throw new Error("Please choose an APK file.");
    if (!/\.apk$/i.test(file.name)) throw new Error("Only .apk files are supported.");
    if (file.size === 0) throw new Error("The file is empty.");
    if (file.size > 30 * 1024 * 1024) throw new Error("APK must be under 30 MB.");
    const notes = String(d.get("notes") ?? "").slice(0, 5000);
    return { file, notes };
  })
  .handler(async ({ data, context }) => {
    const { analyzeApk, emptyReport } = await import("./apk/analyze.server");
    const { performScan } = await import("./scan.server");
    const buf = new Uint8Array(await data.file.arrayBuffer());
    const apk = await Promise.race([
      analyzeApk(data.file.name, buf),
      new Promise<Awaited<ReturnType<typeof analyzeApk>>>((res) => setTimeout(() => res(emptyReport(data.file.name, buf.length, "", "error", "Analysis timed out.")), 20000)),
    ]);
    if (apk.status === "unsupported") throw new Error(apk.error ?? "Unsupported file.");
    return performScan(context, { type: "apk", content: data.notes }, apk);
  });
