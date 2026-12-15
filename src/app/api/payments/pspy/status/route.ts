import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/backend/middlewares/auth.middleware";
import { paymentOrderService } from "@/backend/services/paymentOrder.service";

export async function GET(req: NextRequest) {
    try {
        const payload = await requireAuth(req);
        const referenceId = req.nextUrl.searchParams.get("referenceId");

        if (!referenceId) {
            return NextResponse.json(
                { message: "referenceId query parameter is required" },
                { status: 400 }
            );
        }

        const order = await paymentOrderService.getAndSyncStatus(referenceId, payload.sub);

        return NextResponse.json({
            referenceId: order.referenceId,
            paymentId: order.pspyPaymentId,
            orderKind: order.orderKind || "topup",
            state: order.pspyState,
            credited: order.credited,
            amount: order.amount,
            currency: order.currency,
            tokens: order.tokens,
            planTitle: order.planTitle,
            enrollmentId: order.enrollmentId,
            redirectAfterSuccess: order.redirectAfterSuccess,
            errorCode: order.errorCode,
            errorMessage: order.errorMessage,
        });
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Failed to fetch payment status";
        const status = message.toLowerCase().includes("not found") ? 404 : 400;
        return NextResponse.json({ message }, { status });
    }
}
