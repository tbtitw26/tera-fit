import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * Quiz answers and abandoned-checkout leads. Drives the 3-email follow-up over 7 days
 * for people who leave without paying (source "quiz" or "checkout").
 */
export interface QuizResultDocument extends Document {
    source: "quiz" | "checkout";
    email: string;
    answers: Record<string, any>;
    recommendedPackage?: string;
    trainerIds: string[];
    /** Checkout leads: what they were about to buy. */
    packageId?: string;
    trainerId?: string;
    purchased: boolean;
    purchasedAt?: Date;
    userId?: mongoose.Types.ObjectId;
    /** Follow-up emails sent so far (0–3) and when the next one is due. */
    emailStage: number;
    nextEmailAt?: Date;
    unsubscribed: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const QuizResultSchema = new Schema<QuizResultDocument>(
    {
        source: { type: String, enum: ["quiz", "checkout"], default: "quiz" },
        email: { type: String, required: true, lowercase: true, trim: true, index: true },
        answers: { type: Schema.Types.Mixed, default: {} },
        recommendedPackage: String,
        trainerIds: [String],
        packageId: String,
        trainerId: String,
        purchased: { type: Boolean, default: false, index: true },
        purchasedAt: Date,
        userId: { type: Schema.Types.ObjectId, ref: "User" },
        emailStage: { type: Number, default: 0 },
        nextEmailAt: { type: Date, index: true },
        unsubscribed: { type: Boolean, default: false },
    },
    { timestamps: true }
);

export const QuizResult: Model<QuizResultDocument> =
    (mongoose.models.QuizResult as Model<QuizResultDocument>) ||
    mongoose.model<QuizResultDocument>("QuizResult", QuizResultSchema);
