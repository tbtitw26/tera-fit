import { NextRequest, NextResponse, after } from "next/server";
import { requireAuth } from "@/backend/middlewares/auth.middleware";
import { coachingService } from "@/backend/services/coaching.service";
import { paymentOrderService } from "@/backend/services/paymentOrder.service";
import { getPublicOrigin } from "@/backend/utils/publicOrigin";

export const maxDuration = 300;

/** Pays for a package (balance and/or pspy redirect) and creates the enrollment. */
export async function POST(req: NextRequest) {
    let userId: string;
    try {
        userId = (await requireAuth(req)).sub;
    } catch {
        return NextResponse.json({ message: "Please sign in to pay" }, { status: 401 });
    }

    try {
        const body = await req.json();
        const preview = await coachingService.previewCheckout(userId, body);

        if (preview.byCardInCurrency > 0) {
            const billing = body?.billingAddress;
            if (
                !billing ||
                !billing.street?.trim() ||
                !billing.city?.trim() ||
                !billing.postCode?.trim() ||
                !billing.country?.trim()
            ) {
                return NextResponse.json(
                    { message: "Please complete your billing address." },
                    { status: 400 }
                );
            }

            const coachingPayload = { ...body };
            delete coachingPayload.billingAddress;
            const redirectResult = await paymentOrderService.createCoachingRedirectPayment({
                userId,
                currency: preview.currency,
                amount: preview.byCardInCurrency,
                tokensEquivalent: Math.round(preview.byCardEur * 100),
                planTitle: preview.pkg.title,
                coachingPayload,
                billingAddress: {
                    address: billing.street,
                    city: billing.city,
                    postalCode: billing.postCode,
                    country: billing.country,
                },
                appBaseUrl: getPublicOrigin(req),
            });

            return NextResponse.json(redirectResult);
        }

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
