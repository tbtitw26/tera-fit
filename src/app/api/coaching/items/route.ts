import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/backend/middlewares/auth.middleware";
import { coachingService } from "@/backend/services/coaching.service";
import type { CoachingItemKind } from "@/backend/models/coachingItem.model";

const KINDS: CoachingItemKind[] = ["checkin", "message", "call", "video"];

export async function GET(req: NextRequest) {
    let sub: string;
    try {
        sub = (await requireAuth(req)).sub;
    } catch {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    try {
        const { searchParams } = new URL(req.url);
        const kind = searchParams.get("kind") as CoachingItemKind | null;
        const items = await coachingService.getItems(
            sub,
            searchParams.get("enrollmentId") || "",
            kind && KINDS.includes(kind) ? kind : undefined
        );
        return NextResponse.json({ items });
    } catch (err: unknown) {
        return NextResponse.json({ message: err instanceof Error ? err.message : "Error" }, { status: 400 });
    }
}

/** { enrollmentId, kind, ...payload } */
export async function POST(req: NextRequest) {
    let sub: string;
    try {
        sub = (await requireAuth(req)).sub;
    } catch {
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    try {
        const body = await req.json();
        if (!KINDS.includes(body.kind)) return NextResponse.json({ message: "Unknown type" }, { status: 400 });
        const item = await coachingService.createItem(sub, body.enrollmentId, body.kind, body);
        return NextResponse.json({ item });
    } catch (err: unknown) {
        return NextResponse.json({ message: err instanceof Error ? err.message : "Error" }, { status: 400 });
    }
}
