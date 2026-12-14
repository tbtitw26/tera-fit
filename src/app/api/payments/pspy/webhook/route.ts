import { NextRequest, NextResponse } from "next/server";
import { pspyService } from "@/backend/services/pspy.service";
import { paymentOrderService } from "@/backend/services/paymentOrder.service";

export async function POST(req: NextRequest) {
    try {
        const rawBody = await req.text();
        const signature = req.headers.get("signature");

        let isValid = false;
        try {
            isValid = pspyService.verifyWebhookSignature(rawBody, signature);
        } catch (err) {
            console.error("❌ pspy webhook configuration error:", err);
            return NextResponse.json(
                { message: "Webhook verification not configured" },
                { status: 500 }
            );
        }

        if (!isValid) {
            return NextResponse.json({ message: "Invalid signature" }, { status: 401 });
        }

        const payload = JSON.parse(rawBody) as Record<string, unknown>;
        const order = await paymentOrderService.handleWebhook(payload);

        if (!order) {
            console.warn("⚠️ pspy webhook received for unknown order:", payload.id);
        }

        return NextResponse.json({ received: true });
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Webhook processing failed";
        console.error("❌ pspy webhook error:", err);
        return NextResponse.json({ message }, { status: 400 });
    }
}
