import crypto from "crypto";
import { ENV } from "@/backend/config/env";
import { PspyPaymentState } from "@/backend/models/paymentOrder.model";

export interface PspyCustomerPayload {
    referenceId?: string;
    citizenshipCountryCode?: string;
    firstName?: string;
    lastName?: string;
    dateOfBirth?: string;
    email?: string;
    phone?: string;
    locale?: string;
}

export interface PspyBillingAddressPayload {
    addressLine1?: string;
    addressLine2?: string;
    city?: string;
    countryCode?: string;
    postalCode?: string;
    state?: string;
}

export interface PspyCreatePaymentRequest {
    referenceId: string;
    paymentType: "DEPOSIT";
    amount: number;
    currency: string;
    description?: string;
    customer?: PspyCustomerPayload;
    billingAddress?: PspyBillingAddressPayload;
    returnUrl?: string;
    webhookUrl?: string;
}

export interface PspyPaymentResult {
    id: string;
    referenceId?: string;
    created?: string;
    paymentType: "DEPOSIT" | "WITHDRAWAL" | "REFUND";
    state: PspyPaymentState;
    description?: string;
    paymentMethod?: string;
    amount?: number;
    currency?: string;
    customerAmount?: number;
    customerCurrency?: string;
    redirectUrl?: string;
    errorCode?: string;
    errorMessage?: string;
    externalId?: string;
    externalResultCode?: string;
}

export interface PspyApiResponse<T> {
    timestamp?: string;
    status: number;
    result: T;
    message?: string;
    errors?: unknown;
}

function getBaseUrl(): string {
    return ENV.PSPY_API_URL.replace(/\/+$/, "");
}

function getApiKey(): string {
    if (!ENV.PSPY_API_KEY) {
        throw new Error("PSPY_API_KEY is not configured.");
    }
    return ENV.PSPY_API_KEY;
}

async function pspyRequest<T>(path: string, init?: RequestInit): Promise<T> {
    const apiKey = getApiKey();
    const url = `${getBaseUrl()}${path}`;

    const response = await fetch(url, {
        ...init,
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            ...(init?.headers ?? {}),
        },
        cache: "no-store",
    });

    const text = await response.text();
    let parsed: PspyApiResponse<T> | Record<string, unknown> | null = null;
    try {
        parsed = text ? (JSON.parse(text) as PspyApiResponse<T>) : null;
    } catch {
        parsed = null;
    }

    if (!response.ok) {
        const errorDetails =
            parsed && "errors" in parsed && Array.isArray(parsed.errors)
                ? parsed.errors
                      .map((item: unknown) => {
                          if (item && typeof item === "object") {
                              const field = "field" in item ? String(item.field) : "";
                              const msg =
                                  "defaultMessage" in item ? String(item.defaultMessage) : "";
                              return field && msg ? `${field}: ${msg}` : msg || field;
                          }
                          return "";
                      })
                      .filter(Boolean)
                      .join("; ")
                : "";

        const baseMessage =
            (parsed && "message" in parsed && typeof parsed.message === "string" && parsed.message) ||
            (parsed && "error" in parsed && typeof parsed.error === "string" && parsed.error) ||
            `pspy API error (${response.status})`;

        const fullMessage = errorDetails ? `${baseMessage} (${errorDetails})` : baseMessage;
        console.error("❌ pspy API error:", response.status, fullMessage, parsed);
        throw new Error(fullMessage);
    }

    if (!parsed || !("result" in parsed)) {
        throw new Error("Invalid response from pspy API");
    }

    return (parsed as PspyApiResponse<T>).result;
}

export const pspyService = {
    async createDepositPayment(payload: PspyCreatePaymentRequest): Promise<PspyPaymentResult> {
        return pspyRequest<PspyPaymentResult>("/api/v1/payments", {
            method: "POST",
            body: JSON.stringify(payload),
        });
    },

    async getPaymentById(paymentId: string): Promise<PspyPaymentResult> {
        return pspyRequest<PspyPaymentResult>(`/api/v1/payments/${encodeURIComponent(paymentId)}`, {
            method: "GET",
        });
    },

    verifyWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
        if (!ENV.PSPY_SIGNING_KEY) {
            throw new Error("PSPY_SIGNING_KEY is not configured.");
        }
        if (!signatureHeader) {
            return false;
        }

        const expectedHex = crypto
            .createHmac("sha256", ENV.PSPY_SIGNING_KEY)
            .update(rawBody, "utf8")
            .digest("hex");

        const normalizedReceived = signatureHeader.trim().toLowerCase();
        const expectedBuffer = Buffer.from(expectedHex, "utf8");
        const receivedBuffer = Buffer.from(normalizedReceived, "utf8");

        if (expectedBuffer.length !== receivedBuffer.length) {
            return false;
        }

        return crypto.timingSafeEqual(expectedBuffer, receivedBuffer);
    },
};
