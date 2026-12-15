import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/backend/middlewares/auth.middleware";
import { coachingService } from "@/backend/services/coaching.service";

/** Already-booked slots of the client's coach, so the picker can hide them. */
export async function GET(req: NextRequest) {
    let sub: string;
    try {
        sub = (await requireAuth(req)).sub;
    } catch {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    try {
        const enrollmentId = new URL(req.url).searchParams.get("enrollmentId") || "";
        const busy = await coachingService.getBusySlots(sub, enrollmentId);
        return NextResponse.json({ busy });
    } catch (err: unknown) {
        return NextResponse.json({ message: err instanceof Error ? err.message : "Error" }, { status: 400 });
    }
}
