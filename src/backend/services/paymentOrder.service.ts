import crypto from "crypto";
import { connectDB } from "@/backend/config/db";
import { ENV } from "@/backend/config/env";
import {
    PaymentOrder,
    PaymentOrderDocument,
    PspyPaymentState,
} from "@/backend/models/paymentOrder.model";
import { userService } from "@/backend/services/user.service";
import { userController } from "@/backend/controllers/user.controller";
import { coachingService, type CheckoutBody } from "@/backend/services/coaching.service";
import { pspyService, PspyPaymentResult } from "@/backend/services/pspy.service";
import { getAllowedCountryByValue } from "@/utils/countries";

const TOKENS_PER_EUR = 100;
const RATES_FROM_EUR: Record<string, number> = {
    EUR: 1,
    GBP: 0.84,
    USD: 1.09,
};

const TERMINAL_STATES = new Set<PspyPaymentState>([
    "COMPLETED",
    "DECLINED",
    "CANCELLED",
    "AUTHORIZED",
]);

export interface CreateRedirectPaymentInput {
    userId: string;
    currency: string;
    amount: number;
    planTitle?: string;
    digitalServiceImmediateConsent: boolean;
    billingAddress: {
        address: string;
        city: string;
        postalCode: string;
        country: string;
    };
    appBaseUrl?: string;
}

export interface CreateCoachingRedirectPaymentInput {
    userId: string;
    currency: string;
    amount: number;
    tokensEquivalent: number;
    planTitle: string;
    coachingPayload: CheckoutBody;
    billingAddress: {
        address: string;
        city: string;
        postalCode: string;
        country: string;
    };
    appBaseUrl?: string;
}

function formatDateOfBirth(date?: Date): string | undefined {
    if (!date) return undefined;
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return undefined;
    return d.toISOString().slice(0, 10);
}

function formatPhone(phone?: string): string | undefined {
    if (!phone) return undefined;
    const cleaned = phone.replace(/^\+/, "").replace(/\s+/g, " ").trim();
    if (!cleaned || cleaned.length > 18) return undefined;
    if (!/^\d{1,4} \d{4,14}$/.test(cleaned)) return undefined;
    return cleaned;
}

export const paymentOrderService = {
    async createRedirectPayment(input: CreateRedirectPaymentInput) {
        await connectDB();

        const currency = input.currency.toUpperCase();
        const rate = RATES_FROM_EUR[currency];
        if (!rate) {
            throw new Error("Unsupported currency");
        }

        if (input.digitalServiceImmediateConsent !== true) {
            throw new Error("Immediate digital service consent is required");
        }

        const numericAmount = Number(input.amount);
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            throw new Error("Invalid payment amount");
        }

        const eurEquivalent = numericAmount / rate;
        if (eurEquivalent < 0.01) {
            throw new Error("Minimum amount is 0.01 EUR");
        }

        const countryOption = getAllowedCountryByValue(input.billingAddress.country);
        if (!countryOption) {
            throw new Error("Please enter a valid supported billing country");
        }

        const user = await userService.getUserById(input.userId);
        const tokens = Math.round(eurEquivalent * TOKENS_PER_EUR);
        const chargeAmount = Math.round(numericAmount * 100) / 100;
        const referenceId = `tf_${crypto.randomUUID().replace(/-/g, "")}`;
        const baseUrl = (input.appBaseUrl || ENV.APP_URL).replace(/\/+$/, "");

        const billingAddress = {
            addressLine1: input.billingAddress.address.trim().slice(0, 300),
            city: input.billingAddress.city.trim().slice(0, 50),
            countryCode: countryOption.alpha2.toUpperCase(),
            postalCode: input.billingAddress.postalCode.trim().slice(0, 12),
        };

        const order = await PaymentOrder.create({
            userId: user._id,
            referenceId,
            pspyState: "CHECKOUT",
            paymentType: "DEPOSIT",
            amount: chargeAmount,
            currency,
            tokens,
            planTitle: input.planTitle?.trim() || "Balance top-up",
            digitalServiceImmediateConsent: input.digitalServiceImmediateConsent,
            billingAddress,
        });

        try {
            const pspyResult = await pspyService.createDepositPayment({
                referenceId,
                paymentType: "DEPOSIT",
                amount: chargeAmount,
                currency,
                description: `Tera Fit - ${order.planTitle}`,
                returnUrl: `${baseUrl}/checkout/result?referenceId=${encodeURIComponent(referenceId)}`,
                webhookUrl: `${baseUrl}/api/payments/pspy/webhook`,
                customer: {
                    referenceId: user._id.toString(),
                    firstName: user.firstName,
                    lastName: user.lastName,
                    email: user.email,
                    phone: formatPhone(user.phoneNumber || user.phone),
                    dateOfBirth: formatDateOfBirth(user.dateOfBirth || user.birthDate),
                },
                billingAddress,
            });

            if (!pspyResult.redirectUrl) {
                throw new Error("Payment gateway did not return a redirectUrl");
            }

            order.pspyPaymentId = pspyResult.id;
            order.pspyState = pspyResult.state || "CHECKOUT";
            order.redirectUrl = pspyResult.redirectUrl;
            await order.save();

            return {
                referenceId: order.referenceId,
                paymentId: pspyResult.id,
                state: order.pspyState,
                redirectUrl: pspyResult.redirectUrl,
            };
        } catch (error) {
            order.pspyState = "DECLINED";
            order.errorMessage = error instanceof Error ? error.message : "Failed to initialize payment";
            await order.save();
            throw error;
        }
    },

    async createCoachingRedirectPayment(input: CreateCoachingRedirectPaymentInput) {
        await connectDB();

        const currency = input.currency.toUpperCase();
        const rate = RATES_FROM_EUR[currency];
        if (!rate) {
            throw new Error("Unsupported currency");
        }

        const numericAmount = Number(input.amount);
        if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
            throw new Error("Invalid payment amount");
        }

        const countryOption = getAllowedCountryByValue(input.billingAddress.country);
        if (!countryOption) {
            throw new Error("Please enter a valid supported billing country");
        }

        const user = await userService.getUserById(input.userId);
        const chargeAmount = Math.round(numericAmount * 100) / 100;
        const referenceId = `tf_${crypto.randomUUID().replace(/-/g, "")}`;
        const baseUrl = (input.appBaseUrl || ENV.APP_URL).replace(/\/+$/, "");

        const billingAddress = {
            addressLine1: input.billingAddress.address.trim().slice(0, 300),
            city: input.billingAddress.city.trim().slice(0, 50),
            countryCode: countryOption.alpha2.toUpperCase(),
            postalCode: input.billingAddress.postalCode.trim().slice(0, 12),
        };

        const order = await PaymentOrder.create({
            userId: user._id,
            referenceId,
            pspyState: "CHECKOUT",
            paymentType: "DEPOSIT",
            orderKind: "coaching",
            amount: chargeAmount,
            currency,
            tokens: Math.max(0, Math.round(input.tokensEquivalent)),
            planTitle: input.planTitle.trim() || "Coaching package",
            digitalServiceImmediateConsent: true,
            billingAddress,
            coachingPayload: input.coachingPayload as unknown as Record<string, unknown>,
        });

        try {
            const pspyResult = await pspyService.createDepositPayment({
                referenceId,
                paymentType: "DEPOSIT",
                amount: chargeAmount,
                currency,
                description: `Tera Fit - ${order.planTitle}`,
                returnUrl: `${baseUrl}/checkout/result?referenceId=${encodeURIComponent(referenceId)}`,
                webhookUrl: `${baseUrl}/api/payments/pspy/webhook`,
                customer: {
                    referenceId: user._id.toString(),
                    firstName: user.firstName,
                    lastName: user.lastName,
                    email: user.email,
                    phone: formatPhone(user.phoneNumber || user.phone),
                    dateOfBirth: formatDateOfBirth(user.dateOfBirth || user.birthDate),
                },
                billingAddress,
            });

            if (!pspyResult.redirectUrl) {
                throw new Error("Payment gateway did not return a redirectUrl");
            }

            order.pspyPaymentId = pspyResult.id;
            order.pspyState = pspyResult.state || "CHECKOUT";
            order.redirectUrl = pspyResult.redirectUrl;
            await order.save();

            return {
                referenceId: order.referenceId,
                paymentId: pspyResult.id,
                state: order.pspyState,
                redirectUrl: pspyResult.redirectUrl,
            };
        } catch (error) {
            order.pspyState = "DECLINED";
            order.errorMessage = error instanceof Error ? error.message : "Failed to initialize payment";
            await order.save();
            throw error;
        }
    },

    async applyPspyUpdate(
        order: PaymentOrderDocument,
        pspyResult: Partial<PspyPaymentResult> & { state?: PspyPaymentState },
        rawWebhookPayload?: Record<string, unknown>
    ) {
        const nextState = pspyResult.state || order.pspyState;

        if (nextState === "COMPLETED") {
            const updatedOrder = await PaymentOrder.findOneAndUpdate(
                { _id: order._id, credited: false },
                {
                    $set: {
                        pspyState: "COMPLETED",
                        credited: true,
                        creditedAt: new Date(),
                        errorCode: pspyResult.errorCode,
                        errorMessage: pspyResult.errorMessage,
                        ...(rawWebhookPayload ? { lastWebhookPayload: rawWebhookPayload } : {}),
                    },
                },
                { new: true }
            );

            if (updatedOrder) {
                try {
                    if (updatedOrder.orderKind === "coaching" && updatedOrder.coachingPayload) {
                        const checkoutResult = await coachingService.checkout(
                            updatedOrder.userId.toString(),
                            updatedOrder.coachingPayload as unknown as CheckoutBody
                        );
                        const redirectAfterSuccess =
                            checkoutResult.enrollment.packageType === "coaching"
                                ? "/my-program?welcome=1"
                                : "/profile?welcome=1";

                        updatedOrder.enrollmentId = checkoutResult.enrollment._id;
                        updatedOrder.redirectAfterSuccess = redirectAfterSuccess;
                        await updatedOrder.save();

                        void checkoutResult.generateFirstPlan().catch((e) => {
                            console.error(
                                "❌ First plan generation failed:",
                                checkoutResult.enrollment._id,
                                e
                            );
                        });
                    } else {
                        await userController.buyTokens(
                            updatedOrder.userId.toString(),
                            updatedOrder.tokens,
                            {
                                digitalServiceImmediateConsent:
                                    updatedOrder.digitalServiceImmediateConsent,
                            }
                        );
                    }
                } catch (err) {
                    // Roll back credited flag if crediting/enrollment failed so a retry can succeed
                    await PaymentOrder.findByIdAndUpdate(updatedOrder._id, {
                        $set: { credited: false, creditedAt: undefined },
                    });
                    throw err;
                }
                return updatedOrder;
            }

            return PaymentOrder.findById(order._id);
        }

        return PaymentOrder.findByIdAndUpdate(
            order._id,
            {
                $set: {
                    pspyState: nextState,
                    errorCode: pspyResult.errorCode,
                    errorMessage: pspyResult.errorMessage,
                    ...(rawWebhookPayload ? { lastWebhookPayload: rawWebhookPayload } : {}),
                },
            },
            { new: true }
        );
    },

    async handleWebhook(payload: Record<string, unknown>) {
        await connectDB();

        const pspyPaymentId = typeof payload.id === "string" ? payload.id : undefined;
        const referenceId = typeof payload.referenceId === "string" ? payload.referenceId : undefined;

        const order = await PaymentOrder.findOne(
            pspyPaymentId ? { pspyPaymentId } : { referenceId }
        );

        if (!order) {
            return null;
        }

        return this.applyPspyUpdate(
            order,
            {
                id: pspyPaymentId,
                state: payload.state as PspyPaymentState | undefined,
                errorCode: typeof payload.errorCode === "string" ? payload.errorCode : undefined,
                errorMessage:
                    typeof payload.errorMessage === "string" ? payload.errorMessage : undefined,
            },
            payload
        );
    },

    async getAndSyncStatus(referenceId: string, userId: string) {
        await connectDB();

        const order = await PaymentOrder.findOne({ referenceId, userId });
        if (!order) {
            throw new Error("Payment order not found");
        }

        if (!TERMINAL_STATES.has(order.pspyState) && order.pspyPaymentId) {
            const pspyResult = await pspyService.getPaymentById(order.pspyPaymentId);
            const updated = await this.applyPspyUpdate(order, pspyResult);
            if (updated) {
                return updated;
            }
        }

        return order;
    },
};
