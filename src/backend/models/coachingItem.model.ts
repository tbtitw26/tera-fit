import mongoose, { Schema, Document, Model } from "mongoose";

/**
 * Check-ins, chat messages, calls and technique video reviews of an enrollment.
 * One collection with a `kind` field: they share author, content, coach reply and dates.
 */
export type CoachingItemKind = "checkin" | "message" | "call" | "video";

export interface CoachingItemDocument extends Document {
    enrollmentId: mongoose.Types.ObjectId;
    userId: mongoose.Types.ObjectId;
    kind: CoachingItemKind;
    author: "client" | "coach";

    /** Free text: chat message, check-in notes, video description. */
    text?: string;

    /** Weekly check-in data. */
    checkin?: {
        weight?: number;
        waist?: number;
        chest?: number;
        hips?: number;
        sleepHours?: number;
        stress?: number;
        workoutsDone?: number;
        workoutsPlanned?: number;
        mainLift?: string;
        mainLiftKg?: number;
        photoUrl?: string;
    };

    /** Call booking. */
    call?: {
        type: "onboarding" | "monthly" | "extra";
        scheduledAt: Date;
        durationMin: number;
        meetingUrl: string;
        trainerId: string;
        status: "booked" | "done" | "cancelled";
    };

    /** Technique video. */
    video?: { url: string; exercise?: string };

    coachReply?: string;
    coachReplyAt?: Date;
    replyDueAt?: Date;

    createdAt: Date;
    updatedAt: Date;
}

const CoachingItemSchema = new Schema<CoachingItemDocument>(
    {
        enrollmentId: { type: Schema.Types.ObjectId, ref: "Enrollment", required: true, index: true },
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        kind: { type: String, enum: ["checkin", "message", "call", "video"], required: true, index: true },
        author: { type: String, enum: ["client", "coach"], default: "client" },
        text: { type: String, maxlength: 4000 },
        checkin: {
            weight: Number,
            waist: Number,
            chest: Number,
            hips: Number,
            sleepHours: Number,
            stress: Number,
            workoutsDone: Number,
            workoutsPlanned: Number,
            mainLift: String,
            mainLiftKg: Number,
            photoUrl: String,
        },
        call: {
            type: { type: String, enum: ["onboarding", "monthly", "extra"] },
            scheduledAt: Date,
            durationMin: Number,
            meetingUrl: String,
            trainerId: String,
            status: { type: String, enum: ["booked", "done", "cancelled"] },
        },
        video: { url: String, exercise: String },
        coachReply: String,
        coachReplyAt: Date,
        replyDueAt: Date,
    },
    { timestamps: true }
);

export const CoachingItem: Model<CoachingItemDocument> =
    (mongoose.models.CoachingItem as Model<CoachingItemDocument>) ||
    mongoose.model<CoachingItemDocument>("CoachingItem", CoachingItemSchema);
