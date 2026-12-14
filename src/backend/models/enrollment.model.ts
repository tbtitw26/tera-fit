import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * A client's purchased package (Subscription / Enrollment in the brief).
 * One-time plans (Starter, Program 12) are stored too, so they can be credited
 * towards Coaching 3 within 14 days and shown in the profile.
 */
export type EnrollmentStatus = "active" | "paused" | "completed" | "cancelled";

export interface EnrollmentDocument extends Document {
    userId: mongoose.Types.ObjectId;
    email: string;
    firstName?: string;

    packageId: string;
    packageTitle: string;
    packageType: "one_time" | "coaching";

    trainerId: string;
    trainerName: string;
    trainerLevel: "standard" | "senior" | "elite";

    startDate: Date;
    endDate: Date;
    status: EnrollmentStatus;

    callsRemaining: number;
    extraCallsRemaining: number;
    videoReviewsRemaining: number;
    pauses: Array<{ from: Date; to?: Date; reason?: string }>;

    nextRevisionAt?: Date;
    nextCallAt?: Date;
    lastCheckinReminderAt?: Date;
    renewalOfferSentAt?: Date;

    upsells: Array<{ id: string; title: string; price: number }>;
    partner?: { name?: string; email?: string };
    intake: Record<string, any>;

    pricing: {
        currency: string;
        packagePrice: number;
        renewalDiscount: number;
        upgradeCredit: number;
        total: number;
        paidFromBalance: number;
        paidByCard: number;
        installments: boolean;
    };

    renewedFromId?: mongoose.Types.ObjectId;
    upgradedFromId?: mongoose.Types.ObjectId;
    upgradedToId?: mongoose.Types.ObjectId;
    planOrderIds: mongoose.Types.ObjectId[];
    quizId?: mongoose.Types.ObjectId;
    consents: Record<string, any>;

    createdAt: Date;
    updatedAt: Date;
}

const EnrollmentSchema = new Schema<EnrollmentDocument>(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        email: { type: String, required: true },
        firstName: String,

        packageId: { type: String, required: true },
        packageTitle: { type: String, required: true },
        packageType: { type: String, enum: ["one_time", "coaching"], required: true },

        trainerId: { type: String, required: true },
        trainerName: { type: String, required: true },
        trainerLevel: { type: String, enum: ["standard", "senior", "elite"], required: true },

        startDate: { type: Date, required: true },
        endDate: { type: Date, required: true, index: true },
        status: {
            type: String,
            enum: ["active", "paused", "completed", "cancelled"],
            default: "active",
            index: true,
        },

        callsRemaining: { type: Number, default: 0 },
        extraCallsRemaining: { type: Number, default: 0 },
        videoReviewsRemaining: { type: Number, default: 0 },
        pauses: [{ from: Date, to: Date, reason: String }],

        nextRevisionAt: Date,
        nextCallAt: Date,
        lastCheckinReminderAt: Date,
        renewalOfferSentAt: Date,

        upsells: [{ id: String, title: String, price: Number }],
        partner: { name: String, email: String },
        intake: { type: Schema.Types.Mixed, default: {} },

        pricing: {
            currency: { type: String, default: "EUR" },
            packagePrice: Number,
            renewalDiscount: { type: Number, default: 0 },
            upgradeCredit: { type: Number, default: 0 },
            total: Number,
            paidFromBalance: { type: Number, default: 0 },
            paidByCard: { type: Number, default: 0 },
            installments: { type: Boolean, default: false },
        },

        renewedFromId: { type: Schema.Types.ObjectId, ref: "Enrollment" },
        upgradedFromId: { type: Schema.Types.ObjectId, ref: "Enrollment" },
        upgradedToId: { type: Schema.Types.ObjectId, ref: "Enrollment" },
        planOrderIds: [{ type: Schema.Types.ObjectId, ref: "UniversalOrder" }],
        quizId: { type: Schema.Types.ObjectId, ref: "QuizResult" },
        consents: { type: Schema.Types.Mixed, default: {} },
    },
    { timestamps: true }
);

export const Enrollment: Model<EnrollmentDocument> =
    (mongoose.models.Enrollment as Model<EnrollmentDocument>) ||
    mongoose.model<EnrollmentDocument>("Enrollment", EnrollmentSchema);
