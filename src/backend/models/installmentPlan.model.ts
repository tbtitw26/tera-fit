import mongoose, { Schema, Document, Model } from "mongoose";

/** Payment schedule for "Pay in 3 installments" (only when NEXT_PUBLIC_INSTALLMENTS_ENABLED=true). */
export interface InstallmentPlanDocument extends Document {
    userId: mongoose.Types.ObjectId;
    enrollmentId: mongoose.Types.ObjectId;
    email: string;
    currency: string;
    total: number;
    /** Reference to the stored card at the payment provider. */
    cardToken?: string;
    charges: Array<{
        amount: number;
        dueAt: Date;
        status: "paid" | "scheduled" | "failed";
        paidAt?: Date;
        reminderSentAt?: Date;
    }>;
    createdAt: Date;
}

const InstallmentPlanSchema = new Schema<InstallmentPlanDocument>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        enrollmentId: { type: Schema.Types.ObjectId, ref: "Enrollment", required: true },
        email: { type: String, required: true },
        currency: { type: String, default: "EUR" },
        total: { type: Number, required: true },
        cardToken: String,
        charges: [
            {
                amount: Number,
                dueAt: Date,
                status: { type: String, enum: ["paid", "scheduled", "failed"], default: "scheduled" },
                paidAt: Date,
                reminderSentAt: Date,
            },
        ],
    },
    { timestamps: true }
);

export const InstallmentPlan: Model<InstallmentPlanDocument> =
    (mongoose.models.InstallmentPlan as Model<InstallmentPlanDocument>) ||
    mongoose.model<InstallmentPlanDocument>("InstallmentPlan", InstallmentPlanSchema);
