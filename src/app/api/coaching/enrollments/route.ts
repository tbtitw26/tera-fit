import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/backend/middlewares/auth.middleware";
import { coachingService } from "@/backend/services/coaching.service";

export async function GET(req: NextRequest) {
    try {
        const { sub } = await requireAuth(req);
        const enrollments = await coachingService.getEnrollments(sub);
        return NextResponse.json({ enrollments });
    } catch (err: unknown) {
        return NextResponse.json({ message: err instanceof Error ? err.message : "Error" }, { status: 401 });
    }
}

/** { action: "pause", id, weeks, reason? } | { action: "resume", id } */
export async function POST(req: NextRequest) {
    let sub: string;
    try {
        sub = (await requireAuth(req)).sub;
    } catch {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    try {
        const body = await req.json();
        const enrollment =
            body.action === "pause"
                ? await coachingService.pause(sub, body.id, body.weeks, body.reason)
                : body.action === "resume"
                    ? await coachingService.resume(sub, body.id)
                    : null;
        if (!enrollment) return NextResponse.json({ message: "Unknown action" }, { status: 400 });
        return NextResponse.json({ enrollment });
    } catch (err: unknown) {
        return NextResponse.json({ message: err instanceof Error ? err.message : "Error" }, { status: 400 });
    }
}
