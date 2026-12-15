import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/backend/middlewares/auth.middleware";
import { paymentOrderService } from "@/backend/services/paymentOrder.service";
import { getPublicOrigin } from "@/backend/utils/publicOrigin";

export async function POST(req: NextRequest) {
    try {
        const payload = await requireAuth(req);
        const body = await req.json();

        const {
            currency,
            amount,
            planTitle,
            digitalServiceImmediateConsent,
            billingAddress,
        } = body ?? {};

        if (!currency || !amount) {
            return NextResponse.json(
                { message: "Currency and amount are required" },
                { status: 400 }
            );
        }

        if (
            !billingAddress ||
            !billingAddress.address?.trim() ||
            !billingAddress.city?.trim() ||
            !billingAddress.postalCode?.trim() ||
            !billingAddress.country?.trim()
        ) {
            return NextResponse.json(
                { message: "All billing address fields are required" },
                { status: 400 }
            );
        }

        const result = await paymentOrderService.createRedirectPayment({
            userId: payload.sub,
            currency,
            amount: Number(amount),
            planTitle,
            digitalServiceImmediateConsent: Boolean(digitalServiceImmediateConsent),
            billingAddress,
            appBaseUrl: getPublicOrigin(req),
        });

        return NextResponse.json(result);
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Failed to create payment";
        const status = message.toLowerCase().includes("unauthorized") ? 401 : 400;
        return NextResponse.json({ message }, { status });
    }
}
