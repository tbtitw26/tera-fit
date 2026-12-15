import mongoose, { Document, Schema } from "mongoose";

export type PspyPaymentState =
    | "CHECKOUT"
    | "PENDING"
    | "AUTHORIZED"
    | "CANCELLED"
    | "DECLINED"
    | "COMPLETED"
    | "AWAITING_APPROVAL";

export interface PaymentOrderDocument extends Document {
    userId: mongoose.Types.ObjectId;
    referenceId: string;
    pspyPaymentId?: string;
    pspyState: PspyPaymentState;
    paymentType: "DEPOSIT";
    orderKind: "topup" | "coaching";
    amount: number;
    currency: string;
    tokens: number;
    planTitle: string;
    digitalServiceImmediateConsent: boolean;
    redirectUrl?: string;
    billingAddress?: {
        addressLine1: string;
        city: string;
        countryCode: string;
        postalCode: string;
    };
    coachingPayload?: Record<string, unknown>;
    enrollmentId?: mongoose.Types.ObjectId;
    redirectAfterSuccess?: string;
    credited: boolean;
    creditedAt?: Date;
    errorCode?: string;
    errorMessage?: string;
    lastWebhookPayload?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
}

const paymentOrderSchema = new Schema<PaymentOrderDocument>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        referenceId: { type: String, required: true, unique: true, index: true },
        pspyPaymentId: { type: String, index: true, sparse: true },
        pspyState: {
            type: String,
            enum: [
                "CHECKOUT",
                "PENDING",
                "AUTHORIZED",
                "CANCELLED",
                "DECLINED",
                "COMPLETED",
                "AWAITING_APPROVAL",
            ],
            default: "CHECKOUT",
        },
        paymentType: { type: String, enum: ["DEPOSIT"], default: "DEPOSIT" },
        orderKind: { type: String, enum: ["topup", "coaching"], default: "topup" },
        amount: { type: Number, required: true },
        currency: { type: String, required: true },
        tokens: { type: Number, required: true },
        planTitle: { type: String, required: true },
        digitalServiceImmediateConsent: { type: Boolean, required: true },
        redirectUrl: { type: String },
        billingAddress: {
            addressLine1: { type: String },
            city: { type: String },
            countryCode: { type: String },
            postalCode: { type: String },
        },
        coachingPayload: { type: Schema.Types.Mixed },
        enrollmentId: { type: Schema.Types.ObjectId, ref: "Enrollment" },
        redirectAfterSuccess: { type: String },
        credited: { type: Boolean, default: false },
        creditedAt: { type: Date },
        errorCode: { type: String },
        errorMessage: { type: String },
        lastWebhookPayload: { type: Schema.Types.Mixed },
    },
    { timestamps: true }
);

export const PaymentOrder =
    mongoose.models.PaymentOrder ||
    mongoose.model<PaymentOrderDocument>("PaymentOrder", paymentOrderSchema);
