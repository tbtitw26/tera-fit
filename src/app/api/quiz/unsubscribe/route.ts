import { NextRequest } from "next/server";
import { coachingService } from "@/backend/services/coaching.service";

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    let message = "You've been unsubscribed. You won't get any more follow-up emails from us.";
    try {
        await coachingService.unsubscribe(searchParams.get("id") || "", searchParams.get("t") || "");
    } catch {
        message = "This unsubscribe link is invalid or has expired. Please contact support.";
    }
    return new Response(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Unsubscribe</title></head>
<body style="font-family:Arial,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#f4faff;margin:0">
<div style="background:#fff;padding:32px;border-radius:12px;max-width:440px;text-align:center"><p>${message}</p><a href="/" style="color:#2563EB">Back to the site</a></div></body></html>`,
        { headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
}
