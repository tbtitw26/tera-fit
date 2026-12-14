import { NextRequest, NextResponse } from "next/server";
import { coachingService } from "@/backend/services/coaching.service";

export const maxDuration = 300;

/**
 * Hourly job (vercel.json "schedules"): follow-up emails for abandoned quiz/checkout,
 * weekly check-in reminders, installment reminders, renewal offers, plan revisions,
 * plan-ready notifications. Protected by CRON_SECRET.
 */
async function run(req: NextRequest) {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
        return new NextResponse("Unauthorized", { status: 401 });
    }
    const report = await coachingService.runScheduledJobs();
    return NextResponse.json({ ok: true, report });
}

export const GET = run;
export const POST = run;
