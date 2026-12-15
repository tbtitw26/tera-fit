import { NextRequest, NextResponse } from "next/server";
import { coachingService } from "@/backend/services/coaching.service";
import { publicEndpointGuard } from "@/backend/utils/registrationGuard";

/**
 * Saves a quiz result ({ answers, recommendedPackage, trainerIds }) or a checkout lead
 * ({ source: "checkout", email, packageId, trainerId }). Public: no account needed.
 */
export async function POST(req: NextRequest) {
    const blocked = await publicEndpointGuard(req, "quiz", 10, 500);
    if (blocked) return blocked;
    try {
        const body = await req.json();
        const result = await coachingService.saveLead(body);
        return NextResponse.json(result);
    } catch (err: unknown) {
        return NextResponse.json({ message: err instanceof Error ? err.message : "Error" }, { status: 400 });
    }
}
