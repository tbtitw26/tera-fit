import mongoose, { Schema, Document } from "mongoose";

export interface TransactionDocument extends Document {
    userId: mongoose.Types.ObjectId;
    email: string;
    amount: number;
    type: "add" | "spend";
    balanceAfter: number;
    digitalServiceImmediateConsent?: boolean;
    /** "card" = paid by card directly (package checkout); balance is unchanged. */
    method?: "balance" | "card";
    description?: string;
    createdAt: Date;
}

const transactionSchema = new Schema<TransactionDocument>({
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    email: { type: String, required: true },
    amount: { type: Number, required: true },
    type: { type: String, enum: ["add", "spend"], required: true },
    balanceAfter: { type: Number, required: true },
    digitalServiceImmediateConsent: { type: Boolean, default: undefined },
    method: { type: String, enum: ["balance", "card"], default: undefined },
    description: { type: String, default: undefined },
    createdAt: { type: Date, default: Date.now },
});

export const Transaction =
    mongoose.models.Transaction ||
    mongoose.model<TransactionDocument>("Transaction", transactionSchema);
