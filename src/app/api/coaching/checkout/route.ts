import { NextRequest, NextResponse, after } from "next/server";
import { requireAuth } from "@/backend/middlewares/auth.middleware";
import { coachingService } from "@/backend/services/coaching.service";

export const maxDuration = 300;

/** Pays for a package (balance and/or card, one payment) and creates the enrollment. */
export async function POST(req: NextRequest) {
    let userId: string;
    try {
        userId = (await requireAuth(req)).sub;
    } catch {
        return NextResponse.json({ message: "Please sign in to pay" }, { status: 401 });
    }

    try {
        const body = await req.json();
        const { enrollment, quote, paid, generateFirstPlan } = await coachingService.checkout(userId, body);

        after(async () => {
            try {
                await generateFirstPlan();
            } catch (e) {
                console.error("❌ First plan generation failed:", enrollment._id, e);
            }
        });

        return NextResponse.json({ enrollment, quote, paid });
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Payment failed";
        return NextResponse.json({ message }, { status: 400 });
    }
}
