import crypto from "crypto";
import mongoose from "mongoose";
import { connectDB } from "../config/db";
import { ENV } from "../config/env";
import { User } from "../models/user.model";
import { Enrollment, EnrollmentDocument } from "../models/enrollment.model";
import { CoachingItem, CoachingItemKind } from "../models/coachingItem.model";
import { QuizResult } from "../models/quizResult.model";
import { InstallmentPlan } from "../models/installmentPlan.model";
import { transactionService } from "./transaction.service";
import { emailService } from "./email.service";
import { universalService } from "./universal.service";
import { experts } from "@/data/experts";
import {
    getPackage,
    getTrainerLevel,
    installmentsAvailable,
    INSTALLMENTS_COUNT,
    packagePrice,
    quizForecast,
    quoteOrder,
    RENEWAL_DISCOUNT,
    RENEWAL_WINDOW_DAYS,
    spotsLeft,
    TRAINER_LEVELS,
    trainerFitsPackage,
    UPGRADE_WINDOW_DAYS,
    UPSELLS,
    type CoachingPackage,
    type PackageId,
    type UpsellId,
} from "@/data/coaching";

const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;
const MAX_PAUSE_WEEKS = 4;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Server-side FX, same as /api/user/buy-tokens. */
const RATES_FROM_EUR: Record<string, number> = { EUR: 1, GBP: 0.84, USD: 1.09 };
const SIGNS: Record<string, string> = { EUR: "€", GBP: "£", USD: "$" };

function money(eur: number, currency = "EUR") {
    const rate = RATES_FROM_EUR[currency] ?? 1;
    return `${SIGNS[currency] ?? "€"}${(eur * rate).toFixed(2)}`;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/* =========================================================
   CHECKOUT
========================================================= */

export type CheckoutBody = {
    packageId: PackageId;
    trainerId: string;
    upsells?: UpsellId[];
    intake?: Record<string, any>;
    partner?: { name?: string; email?: string };
    useBalance?: boolean;
    installments?: boolean;
    currency?: string;
    renewFromId?: string;
    upgradeFromId?: string;
    quizId?: string;
    consents?: {
        terms?: boolean;
        immediateStart?: { given: boolean; wording: string };
        healthData?: { given: boolean; wording: string };
    };
};

/** Extras generated into a package plan (PDF sections). */
function planExtras(pkg: CoachingPackage, hasLimitations: boolean): string[] {
    const extras = ["warmupCooldown", "progressionAuto"];
    if (pkg.id === "starter") extras.push("exerciseLibrary");
    if (pkg.limits.nutrition) extras.push("nutritionMacros");
    if (pkg.limits.jointSwaps && (hasLimitations || pkg.type === "one_time")) extras.push("injurySafeAlternatives");
    if (pkg.type === "coaching") extras.push("coachNotes");
    return extras;
}

function planFields(enr: EnrollmentDocument, pkg: CoachingPackage, block: number, extra?: Record<string, any>) {
    const i = enr.intake || {};
    return {
        domain: "fitness",
        deliveryMode: "expert",
        packageId: pkg.id,
        packageTitle: pkg.title,
        enrollmentId: String(enr._id),
        block,
        goal: i.goal,
        experience: i.experience,
        durationWeeks: pkg.type === "coaching" ? 4 : pkg.weeks,
        schedule: { daysPerWeek: Number(i.daysPerWeek) || 3, sessionMinutes: Number(i.sessionMinutes) || 45 },
        equipment: i.equipment,
        focusAreas: i.focusAreas,
        limitations: i.limitations || undefined,
        currentWeightKg: i.currentWeight,
        targetWeightKg: i.targetWeight,
        targetTimeline: i.targetTimeline,
        clientComment: i.comment,
        coach: enr.trainerName,
        ...extra,
    };
}

export const coachingService = {
    async previewCheckout(userId: string, body: CheckoutBody) {
        await connectDB();

        const pkg = getPackage(body.packageId);
        if (!pkg) throw new Error("Unknown package");

        const trainer = experts.find((e) => e.id === body.trainerId);
        if (!trainer) throw new Error("Please choose a trainer");
        const level = getTrainerLevel(trainer);
        if (!trainerFitsPackage(pkg, level)) throw new Error(`${pkg.title} is available with Elite coaches only`);
        if (pkg.type === "coaching" && spotsLeft(trainer) <= 0)
            throw new Error(`${trainer.username} is fully booked this month. Please choose another coach.`);

        const consents = body.consents || {};
        if (!consents.terms) throw new Error("Please accept the Terms & Conditions");
        if (consents.immediateStart?.given !== true)
            throw new Error("Please confirm that your program may start immediately");
        const limitations = String(body.intake?.limitations || "").trim();
        if (limitations && consents.healthData?.given !== true)
            throw new Error("Explicit consent is required to process health-related information");

        const user = await User.findById(userId);
        if (!user) throw new Error("User not found");

        let renewal = false;
        if (body.renewFromId && mongoose.isValidObjectId(body.renewFromId)) {
            const renewFrom = await Enrollment.findOne({ _id: body.renewFromId, userId });
            const daysLeft = renewFrom ? (renewFrom.endDate.getTime() - Date.now()) / DAY : -1;
            renewal = Boolean(
                renewFrom && renewFrom.packageType === "coaching" && pkg.type === "coaching" &&
                daysLeft <= RENEWAL_WINDOW_DAYS && daysLeft > -RENEWAL_WINDOW_DAYS
            );
        }

        let upgradeCredit = 0;
        if (body.upgradeFromId && mongoose.isValidObjectId(body.upgradeFromId) && pkg.type === "coaching") {
            const upgradeFrom = await Enrollment.findOne({ _id: body.upgradeFromId, userId });
            if (
                upgradeFrom && upgradeFrom.packageType === "one_time" && !upgradeFrom.upgradedToId &&
                Date.now() - upgradeFrom.createdAt.getTime() <= UPGRADE_WINDOW_DAYS * DAY
            ) {
                upgradeCredit = upgradeFrom.pricing?.packagePrice || 0;
            }
        }

        const upsellIds = (body.upsells || []).filter((id) => UPSELLS.some((u) => u.id === id));
        const quote = quoteOrder({ packageId: pkg.id, level, upsells: upsellIds, upgradeCredit, renewal });
        if (!quote) throw new Error("Could not price the order");

        const currency = RATES_FROM_EUR[body.currency || "EUR"] ? body.currency || "EUR" : "EUR";
        const rate = RATES_FROM_EUR[currency] ?? 1;
        const useInstallments = Boolean(body.installments) && installmentsAvailable(quote.total);
        const dueNow = useInstallments ? round2(quote.total / INSTALLMENTS_COUNT) : quote.total;

        const balanceEur = (user.tokens || 0) / 100;
        const fromBalance = body.useBalance ? round2(Math.min(balanceEur, dueNow)) : 0;
        const byCardEur = round2(dueNow - fromBalance);
        const byCardInCurrency = round2(byCardEur * rate);

        return {
            pkg,
            quote,
            currency,
            fromBalance,
            byCardEur,
            byCardInCurrency,
        };
    },

    async checkout(userId: string, body: CheckoutBody) {
        await connectDB();

        const pkg = getPackage(body.packageId);
        if (!pkg) throw new Error("Unknown package");

        const trainer = experts.find((e) => e.id === body.trainerId);
        if (!trainer) throw new Error("Please choose a trainer");
        const level = getTrainerLevel(trainer);
        if (!trainerFitsPackage(pkg, level)) throw new Error(`${pkg.title} is available with Elite coaches only`);
        if (pkg.type === "coaching" && spotsLeft(trainer) <= 0)
            throw new Error(`${trainer.username} is fully booked this month. Please choose another coach.`);

        const consents = body.consents || {};
        if (!consents.terms) throw new Error("Please accept the Terms & Conditions");
        if (consents.immediateStart?.given !== true)
            throw new Error("Please confirm that your program may start immediately");
        const limitations = String(body.intake?.limitations || "").trim();
        if (limitations && consents.healthData?.given !== true)
            throw new Error("Explicit consent is required to process health-related information");

        const user = await User.findById(userId);
        if (!user) throw new Error("User not found");

        // Renewal (10% off) and upgrade (credit for a one-time plan) are checked here, not trusted from the client.
        let renewal = false;
        let renewFrom: EnrollmentDocument | null = null;
        if (body.renewFromId && mongoose.isValidObjectId(body.renewFromId)) {
            renewFrom = await Enrollment.findOne({ _id: body.renewFromId, userId });
            const daysLeft = renewFrom ? (renewFrom.endDate.getTime() - Date.now()) / DAY : -1;
            renewal = Boolean(
                renewFrom && renewFrom.packageType === "coaching" && pkg.type === "coaching" &&
                daysLeft <= RENEWAL_WINDOW_DAYS && daysLeft > -RENEWAL_WINDOW_DAYS
            );
        }

        let upgradeCredit = 0;
        let upgradeFrom: EnrollmentDocument | null = null;
        if (body.upgradeFromId && mongoose.isValidObjectId(body.upgradeFromId) && pkg.type === "coaching") {
            upgradeFrom = await Enrollment.findOne({ _id: body.upgradeFromId, userId });
            if (
                upgradeFrom && upgradeFrom.packageType === "one_time" && !upgradeFrom.upgradedToId &&
                Date.now() - upgradeFrom.createdAt.getTime() <= UPGRADE_WINDOW_DAYS * DAY
            ) {
                upgradeCredit = upgradeFrom.pricing?.packagePrice || 0;
            } else {
                upgradeFrom = null;
            }
        }

        const upsellIds = (body.upsells || []).filter((id) => UPSELLS.some((u) => u.id === id));
        const quote = quoteOrder({ packageId: pkg.id, level, upsells: upsellIds, upgradeCredit, renewal });
        if (!quote) throw new Error("Could not price the order");

        const currency = RATES_FROM_EUR[body.currency || "EUR"] ? body.currency || "EUR" : "EUR";
        const useInstallments = Boolean(body.installments) && installmentsAvailable(quote.total);
        const dueNow = useInstallments ? round2(quote.total / INSTALLMENTS_COUNT) : quote.total;

        const balanceEur = (user.tokens || 0) / 100;
        const fromBalance = body.useBalance ? round2(Math.min(balanceEur, dueNow)) : 0;
        const byCard = round2(dueNow - fromBalance);

        // Payment: balance part is deducted from the account; the card part is charged in one payment.
        if (fromBalance > 0) {
            user.tokens = Math.round(user.tokens - fromBalance * 100);
            await user.save();
            await transactionService.record(user._id, user.email, Math.round(fromBalance * 100), "spend", user.tokens, {
                method: "balance",
                description: `${pkg.title} (balance)`,
            });
        }
        if (byCard > 0) {
            await transactionService.record(user._id, user.email, Math.round(byCard * 100), "spend", user.tokens, {
                method: "card",
                description: `${pkg.title} (card)`,
                digitalServiceImmediateConsent: true,
            });
        }

        const start = new Date();
        const end = new Date(start.getTime() + pkg.weeks * WEEK);
        const months = pkg.months;
        const hasExtraCall = upsellIds.includes("extraCall");
        const hasVideoPack = upsellIds.includes("videoPack");
        const rushStart = upsellIds.includes("rushStart");

        const enrollment = await Enrollment.create({
            userId: user._id,
            email: user.email,
            firstName: user.firstName,
            packageId: pkg.id,
            packageTitle: pkg.title,
            packageType: pkg.type,
            trainerId: trainer.id,
            trainerName: trainer.username,
            trainerLevel: level,
            startDate: start,
            endDate: end,
            status: "active",
            callsRemaining: pkg.type === "coaching"
                ? (pkg.limits.onboardingCall ? 1 : 0) + pkg.limits.callsPerMonth * months
                : 0,
            extraCallsRemaining: hasExtraCall ? 1 : 0,
            videoReviewsRemaining: pkg.limits.videoReviewsPerMonth * months + (hasVideoPack ? 4 : 0),
            nextRevisionAt: pkg.limits.planRevisionWeeks ? new Date(start.getTime() + pkg.limits.planRevisionWeeks * WEEK) : undefined,
            upsells: quote.upsells,
            partner: upsellIds.includes("partner") ? body.partner : undefined,
            intake: body.intake || {},
            pricing: {
                currency,
                packagePrice: quote.packagePrice,
                renewalDiscount: quote.renewalDiscount,
                upgradeCredit: quote.upgradeCredit,
                total: quote.total,
                paidFromBalance: fromBalance,
                paidByCard: byCard,
                installments: useInstallments,
            },
            renewedFromId: renewal ? renewFrom?._id : undefined,
            upgradedFromId: upgradeFrom?._id,
            quizId: body.quizId && mongoose.isValidObjectId(body.quizId) ? body.quizId : undefined,
            consents: {
                terms: { given: true, givenAt: new Date() },
                immediateStart: { ...consents.immediateStart, givenAt: new Date() },
                ...(limitations ? { healthData: { ...consents.healthData, givenAt: new Date() } } : {}),
            },
        });

        if (upgradeFrom) {
            upgradeFrom.upgradedToId = enrollment._id as mongoose.Types.ObjectId;
            upgradeFrom.status = "completed";
            await upgradeFrom.save();
        }

        if (useInstallments) {
            const each = round2(quote.total / INSTALLMENTS_COUNT);
            await InstallmentPlan.create({
                userId: user._id,
                enrollmentId: enrollment._id,
                email: user.email,
                currency,
                total: quote.total,
                charges: Array.from({ length: INSTALLMENTS_COUNT }, (_, i) => ({
                    amount: i === INSTALLMENTS_COUNT - 1 ? round2(quote.total - each * (INSTALLMENTS_COUNT - 1)) : each,
                    dueAt: new Date(start.getTime() + i * 30 * DAY),
                    status: i === 0 ? "paid" : "scheduled",
                    paidAt: i === 0 ? start : undefined,
                })),
            });
        }

        await this.markLeadsPurchased(user.email, body.quizId, user._id as mongoose.Types.ObjectId);

        try {
            await emailService.sendPackageWelcomeEmail({
                email: user.email,
                firstName: user.firstName,
                packageTitle: pkg.title,
                packageType: pkg.type,
                trainerName: trainer.username,
                features: [
                    ...pkg.features,
                    ...quote.upsells.map((u) => `Add-on: ${u.title}`),
                ],
                startDate: start,
                endDate: end,
                rushStart,
                receipt: [
                    { label: `${pkg.title} with ${trainer.username} (${TRAINER_LEVELS[level].label})`, value: money(quote.packagePrice, currency) },
                    ...(quote.renewalDiscount ? [{ label: "Renewal discount (10%)", value: `−${money(quote.renewalDiscount, currency)}` }] : []),
                    ...(quote.upgradeCredit ? [{ label: "Credit for your one-time plan", value: `−${money(quote.upgradeCredit, currency)}` }] : []),
                    ...quote.upsells.map((u) => ({ label: u.title, value: money(u.price, currency) })),
                    ...(useInstallments ? [{ label: `Installment 1 of ${INSTALLMENTS_COUNT}`, value: money(dueNow, currency) }] : []),
                    ...(fromBalance ? [{ label: "Paid from balance", value: money(fromBalance, currency) }] : []),
                    ...(byCard ? [{ label: "Paid by card", value: money(byCard, currency) }] : []),
                ],
                total: money(dueNow, currency),
            });
        } catch (error) {
            console.error("❌ Package welcome email failed:", error);
        }

        // Plan generation is slow (AI calls): the route runs it after responding.
        const generateFirstPlan = async () => {
            const order = await universalService.createPackagePlanOrder({
                userId,
                email: user.email,
                fields: planFields(enrollment, pkg, 1),
                extras: planExtras(pkg, Boolean(limitations)),
                readyInHours: rushStart ? 6 : pkg.type === "coaching" ? 24 : 12 + Math.random() * 12,
            });
            await Enrollment.updateOne({ _id: enrollment._id }, { $push: { planOrderIds: order._id } });
        };

        return { enrollment: enrollment.toObject(), quote, paid: { fromBalance, byCard, dueNow }, generateFirstPlan };
    },

    /* =========================================================
       ENROLLMENTS
    ========================================================= */

    async getEnrollments(userId: string) {
        await connectDB();
        await this.refreshStatuses({ userId });
        return Enrollment.find({ userId }).sort({ createdAt: -1 }).lean();
    },

    async getOwnEnrollment(userId: string, enrollmentId: string) {
        if (!mongoose.isValidObjectId(enrollmentId)) throw new Error("Program not found");
        const enr = await Enrollment.findOne({ _id: enrollmentId, userId });
        if (!enr) throw new Error("Program not found");
        return enr;
    },

    /** Completes ended packages and resumes finished pauses. */
    async refreshStatuses(filter: Record<string, any> = {}) {
        const now = new Date();
        await Enrollment.updateMany({ ...filter, status: "active", endDate: { $lt: now } }, { $set: { status: "completed" } });
        const paused = await Enrollment.find({ ...filter, status: "paused" });
        for (const e of paused) {
            const last = e.pauses[e.pauses.length - 1];
            if (last?.to && last.to <= now) {
                e.status = e.endDate < now ? "completed" : "active";
                await e.save();
            }
        }
    },

    /** Pause up to 4 weeks in total per package; the end date moves by the pause length. */
    async pause(userId: string, enrollmentId: string, weeks: number, reason?: string) {
        await connectDB();
        const enr = await this.getOwnEnrollment(userId, enrollmentId);
        if (enr.packageType !== "coaching") throw new Error("Only coaching packages can be paused");
        if (enr.status !== "active") throw new Error("Only an active program can be paused");
        const used = enr.pauses.reduce((s, p) => s + ((p.to?.getTime() ?? Date.now()) - p.from.getTime()) / WEEK, 0);
        const w = Math.floor(Number(weeks));
        if (!w || w < 1 || used + w > MAX_PAUSE_WEEKS + 0.01)
            throw new Error(`You can pause for up to ${MAX_PAUSE_WEEKS} weeks in total (${Math.max(0, Math.floor(MAX_PAUSE_WEEKS - used))} left)`);
        const from = new Date();
        const to = new Date(from.getTime() + w * WEEK);
        enr.pauses.push({ from, to, reason: reason?.slice(0, 200) });
        enr.endDate = new Date(enr.endDate.getTime() + w * WEEK);
        if (enr.nextRevisionAt) enr.nextRevisionAt = new Date(enr.nextRevisionAt.getTime() + w * WEEK);
        enr.status = "paused";
        await enr.save();
        return enr.toObject();
    },

    /** Resume early: the end date moves back by the unused part of the pause. */
    async resume(userId: string, enrollmentId: string) {
        await connectDB();
        const enr = await this.getOwnEnrollment(userId, enrollmentId);
        if (enr.status !== "paused") throw new Error("Program is not paused");
        const last = enr.pauses[enr.pauses.length - 1];
        const now = new Date();
        if (last?.to && last.to > now) {
            const unused = last.to.getTime() - now.getTime();
            enr.endDate = new Date(enr.endDate.getTime() - unused);
            if (enr.nextRevisionAt) enr.nextRevisionAt = new Date(enr.nextRevisionAt.getTime() - unused);
            last.to = now;
        }
        enr.status = "active";
        await enr.save();
        return enr.toObject();
    },

    /* =========================================================
       CABINET ITEMS: check-ins, chat, calls, video reviews
    ========================================================= */

    async getItems(userId: string, enrollmentId: string, kind?: CoachingItemKind) {
        await connectDB();
        const enr = await this.getOwnEnrollment(userId, enrollmentId);
        const q: Record<string, any> = { enrollmentId: enr._id };
        if (kind) q.kind = kind;
        return CoachingItem.find(q).sort({ createdAt: kind === "message" ? 1 : -1 }).limit(500).lean();
    },

    /** Booked slots of this trainer (for the call picker), without other clients' details. */
    async getBusySlots(userId: string, enrollmentId: string) {
        await connectDB();
        const enr = await this.getOwnEnrollment(userId, enrollmentId);
        const items = await CoachingItem.find({
            kind: "call",
            "call.trainerId": enr.trainerId,
            "call.status": "booked",
            "call.scheduledAt": { $gte: new Date() },
        }).select("call.scheduledAt").lean();
        return items.map((i) => i.call?.scheduledAt);
    },

    async createItem(userId: string, enrollmentId: string, kind: CoachingItemKind, body: any) {
        await connectDB();
        const enr = await this.getOwnEnrollment(userId, enrollmentId);
        if (enr.packageType !== "coaching") throw new Error("The coaching cabinet is available with coaching packages");
        if (enr.status !== "active") throw new Error(enr.status === "paused" ? "Your program is paused. Resume it to continue." : "This program has ended");

        const pkg = getPackage(enr.packageId)!;
        const replyHours = pkg.limits.priorityChat || enr.trainerLevel === "elite" ? 12 : TRAINER_LEVELS[enr.trainerLevel].chatReplyHours;
        const base = { enrollmentId: enr._id, userId: enr.userId, kind, author: "client" as const };

        if (kind === "message") {
            const text = String(body.text || "").trim();
            if (!text) throw new Error("Message is empty");
            return (await CoachingItem.create({ ...base, text: text.slice(0, 4000), replyDueAt: new Date(Date.now() + replyHours * 3600_000) })).toObject();
        }

        if (kind === "checkin") {
            const num = (v: any, min: number, max: number) => {
                const n = Number(v);
                return v === "" || v == null || Number.isNaN(n) ? undefined : Math.min(max, Math.max(min, n));
            };
            const c = body.checkin || {};
            const checkin = {
                weight: num(c.weight, 20, 400),
                waist: num(c.waist, 30, 250),
                chest: num(c.chest, 30, 250),
                hips: num(c.hips, 30, 250),
                sleepHours: num(c.sleepHours, 0, 24),
                stress: num(c.stress, 1, 10),
                workoutsDone: num(c.workoutsDone, 0, 14),
                workoutsPlanned: num(c.workoutsPlanned, 0, 14),
                mainLift: c.mainLift ? String(c.mainLift).slice(0, 80) : undefined,
                mainLiftKg: num(c.mainLiftKg, 0, 600),
                photoUrl: /^https?:\/\//i.test(c.photoUrl || "") ? String(c.photoUrl).slice(0, 500) : undefined,
            };
            if (checkin.weight == null && checkin.workoutsDone == null) throw new Error("Please enter at least your weight or workouts done");
            return (await CoachingItem.create({
                ...base,
                checkin,
                text: body.text ? String(body.text).slice(0, 2000) : undefined,
                replyDueAt: new Date(Date.now() + 48 * 3600_000),
            })).toObject();
        }

        if (kind === "video") {
            if (enr.videoReviewsRemaining <= 0) throw new Error("No technique video reviews left in your package");
            const url = String(body.url || "").trim();
            if (!/^https?:\/\//i.test(url)) throw new Error("Please paste a link to your video (Google Drive, YouTube unlisted, Dropbox…)");
            const item = await CoachingItem.create({
                ...base,
                video: { url: url.slice(0, 500), exercise: String(body.exercise || "").slice(0, 80) },
                text: body.text ? String(body.text).slice(0, 2000) : undefined,
                replyDueAt: new Date(Date.now() + 48 * 3600_000),
            });
            enr.videoReviewsRemaining -= 1;
            await enr.save();
            return item.toObject();
        }

        if (kind === "call") {
            const at = new Date(body.scheduledAt);
            if (Number.isNaN(at.getTime()) || at.getTime() < Date.now() + 12 * 3600_000 || at.getTime() > Date.now() + 30 * DAY)
                throw new Error("Please choose a slot between 12 hours and 30 days from now");
            if (at.getUTCMinutes() !== 0 || at.getUTCHours() < 8 || at.getUTCHours() > 18)
                throw new Error("Please choose one of the offered slots");

            const hasOnboarding = await CoachingItem.exists({ enrollmentId: enr._id, kind: "call", "call.type": "onboarding", "call.status": { $ne: "cancelled" } });
            let type: "onboarding" | "monthly" | "extra";
            if (body.type === "extra") {
                if (enr.extraCallsRemaining <= 0) throw new Error("No extra calls left");
                type = "extra";
            } else {
                if (enr.callsRemaining <= 0) throw new Error("No calls left in your package");
                type = hasOnboarding || !pkg.limits.onboardingCall ? "monthly" : "onboarding";
            }

            const clash = await CoachingItem.exists({ kind: "call", "call.trainerId": enr.trainerId, "call.scheduledAt": at, "call.status": "booked" });
            if (clash) throw new Error("This slot was just taken. Please pick another one.");

            const id = new mongoose.Types.ObjectId();
            const item = await CoachingItem.create({
                _id: id,
                ...base,
                text: body.text ? String(body.text).slice(0, 1000) : undefined,
                call: {
                    type,
                    scheduledAt: at,
                    durationMin: type === "extra" ? 45 : 30,
                    meetingUrl: `https://meet.jit.si/TeraFit-${id.toString()}`,
                    trainerId: enr.trainerId,
                    status: "booked",
                },
            });
            if (type === "extra") enr.extraCallsRemaining -= 1;
            else enr.callsRemaining -= 1;
            if (!enr.nextCallAt || enr.nextCallAt < new Date() || at < enr.nextCallAt) enr.nextCallAt = at;
            await enr.save();
            return item.toObject();
        }

        throw new Error("Unknown item type");
    },

    /* =========================================================
       QUIZ & LEADS
    ========================================================= */

    async saveLead(body: any) {
        await connectDB();
        const email = String(body.email || body.answers?.email || "").trim().toLowerCase();
        if (!EMAIL_RE.test(email)) throw new Error("Invalid email");
        const source = body.source === "checkout" ? "checkout" : "quiz";

        if (source === "checkout") {
            // One open checkout lead per email: refresh it instead of stacking follow-ups.
            const existing = await QuizResult.findOne({ email, source: "checkout", purchased: false });
            if (existing) {
                existing.packageId = body.packageId || existing.packageId;
                existing.trainerId = body.trainerId || existing.trainerId;
                await existing.save();
                return { id: String(existing._id) };
            }
        }

        const doc = await QuizResult.create({
            source,
            email,
            answers: source === "quiz" ? body.answers || {} : {},
            recommendedPackage: getPackage(body.recommendedPackage)?.id,
            trainerIds: Array.isArray(body.trainerIds) ? body.trainerIds.slice(0, 5).map(String) : [],
            packageId: getPackage(body.packageId)?.id,
            trainerId: body.trainerId ? String(body.trainerId) : undefined,
            emailStage: 0,
            nextEmailAt: new Date(Date.now() + (source === "quiz" ? 1 : 2) * 3600_000),
        });
        return { id: String(doc._id) };
    },

    async markLeadsPurchased(email: string, quizId?: string, userId?: mongoose.Types.ObjectId) {
        const or: any[] = [{ email: email.toLowerCase() }];
        if (quizId && mongoose.isValidObjectId(quizId)) or.push({ _id: quizId });
        await QuizResult.updateMany({ $or: or, purchased: false }, { $set: { purchased: true, purchasedAt: new Date(), userId } });
    },

    unsubscribeToken(id: string) {
        return crypto.createHmac("sha256", ENV.JWT_ACCESS_SECRET).update(`unsub:${id}`).digest("hex").slice(0, 32);
    },

    async unsubscribe(id: string, token: string) {
        await connectDB();
        if (!mongoose.isValidObjectId(id) || token !== this.unsubscribeToken(id)) throw new Error("Invalid link");
        const lead = await QuizResult.findById(id);
        if (!lead) throw new Error("Invalid link");
        await QuizResult.updateMany({ email: lead.email }, { $set: { unsubscribed: true } });
    },

    /* =========================================================
       SCHEDULED JOBS (hourly, see vercel.json "schedules")
    ========================================================= */

    async runScheduledJobs() {
        await connectDB();
        const appUrl = ENV.APP_URL || "http://localhost:3000";
        const now = new Date();
        const report: Record<string, number> = { followUps: 0, checkinReminders: 0, installmentReminders: 0, renewalOffers: 0, planBlocks: 0 };
        const safe = async (label: string, fn: () => Promise<void>) => {
            try { await fn(); } catch (e) { console.error(`❌ Scheduled job "${label}" failed:`, e); }
        };

        await safe("statuses", () => this.refreshStatuses());
        await safe("plan-ready", () => universalService._autoReadyPendingOrders());

        // 1) Abandoned quiz / checkout: 3 emails over 7 days (≈1h, day 3, day 7).
        await safe("follow-ups", async () => {
            const leads = await QuizResult.find({ purchased: false, unsubscribed: false, emailStage: { $lt: 3 }, nextEmailAt: { $lte: now } }).limit(100);
            for (const lead of leads) {
                // Someone who bought with this email since then gets no more follow-ups.
                if (await Enrollment.exists({ email: lead.email, createdAt: { $gte: lead.createdAt } })) {
                    lead.purchased = true;
                    await lead.save();
                    continue;
                }
                const stage = (lead.emailStage + 1) as 1 | 2 | 3;
                const pkg = getPackage(lead.packageId || lead.recommendedPackage) || getPackage("coaching3")!;
                const trainer = experts.find((e) => e.id === (lead.trainerId || lead.trainerIds?.[0]));
                const level = trainer ? getTrainerLevel(trainer) : "standard";
                const params = new URLSearchParams({ package: pkg.id });
                if (trainer) params.set("trainer", trainer.id);
                if (lead.source === "quiz") params.set("quiz", String(lead._id));
                try {
                    await emailService.sendFollowUpEmail({
                        email: lead.email,
                        stage,
                        source: lead.source,
                        packageTitle: pkg.title,
                        packagePrice: money(packagePrice(pkg, level)),
                        forecast: lead.source === "quiz" && lead.answers?.goal ? quizForecast(lead.answers as any, pkg) : undefined,
                        startUrl: `${appUrl}/dashboard?${params.toString()}`,
                        unsubscribeUrl: `${appUrl}/api/quiz/unsubscribe?id=${lead._id}&t=${this.unsubscribeToken(String(lead._id))}`,
                    });
                    report.followUps++;
                } catch (e) {
                    console.error("❌ Follow-up email failed:", lead._id, e);
                }
                lead.emailStage = stage;
                lead.nextEmailAt = stage === 1 ? new Date(lead.createdAt.getTime() + 3 * DAY) : stage === 2 ? new Date(lead.createdAt.getTime() + 7 * DAY) : undefined;
                await lead.save();
            }
        });

        const active = await Enrollment.find({ status: "active", packageType: "coaching" }).limit(1000);

        // 2) Weekly check-in reminder when no check-in was sent in the last 7 days.
        await safe("checkin-reminders", async () => {
            for (const enr of active) {
                if (now.getTime() - enr.startDate.getTime() < 6 * DAY) continue;
                if (enr.lastCheckinReminderAt && now.getTime() - enr.lastCheckinReminderAt.getTime() < 7 * DAY) continue;
                const recent = await CoachingItem.exists({ enrollmentId: enr._id, kind: "checkin", createdAt: { $gte: new Date(now.getTime() - 7 * DAY) } });
                if (recent) continue;
                try {
                    await emailService.sendCheckinReminderEmail({
                        email: enr.email,
                        firstName: enr.firstName,
                        trainerName: enr.trainerName,
                        week: Math.floor((now.getTime() - enr.startDate.getTime()) / WEEK) + 1,
                    });
                    report.checkinReminders++;
                } catch (e) {
                    console.error("❌ Check-in reminder failed:", enr._id, e);
                }
                enr.lastCheckinReminderAt = now;
                await enr.save();
            }
        });

        // 3) Installments: reminder 3 days before each scheduled charge.
        //    Charging itself is done by the installment provider once one is connected.
        await safe("installment-reminders", async () => {
            const plans = await InstallmentPlan.find({
                charges: { $elemMatch: { status: "scheduled", reminderSentAt: null, dueAt: { $lte: new Date(now.getTime() + 3 * DAY), $gt: now } } },
            }).limit(200);
            for (const plan of plans) {
                const enr = await Enrollment.findById(plan.enrollmentId);
                for (let i = 0; i < plan.charges.length; i++) {
                    const c = plan.charges[i];
                    if (c.status !== "scheduled" || c.reminderSentAt || c.dueAt > new Date(now.getTime() + 3 * DAY) || c.dueAt <= now) continue;
                    try {
                        await emailService.sendInstallmentReminderEmail({
                            email: plan.email,
                            firstName: enr?.firstName,
                            packageTitle: enr?.packageTitle || "your package",
                            amount: money(c.amount, plan.currency),
                            dueAt: c.dueAt,
                            index: i + 1,
                            count: plan.charges.length,
                        });
                        report.installmentReminders++;
                    } catch (e) {
                        console.error("❌ Installment reminder failed:", plan._id, e);
                    }
                    c.reminderSentAt = now;
                }
                await plan.save();
            }
        });

        // 4) Renewal offer 14 days before the end: same package with the same coach, 10% off.
        await safe("renewal-offers", async () => {
            for (const enr of active) {
                if (enr.renewalOfferSentAt) continue;
                if (enr.endDate.getTime() - now.getTime() > RENEWAL_WINDOW_DAYS * DAY) continue;
                const pkg = getPackage(enr.packageId);
                if (!pkg) continue;
                const full = packagePrice(pkg, enr.trainerLevel);
                const offer = Math.round(full * (1 - RENEWAL_DISCOUNT));
                try {
                    await emailService.sendRenewalOfferEmail({
                        email: enr.email,
                        firstName: enr.firstName,
                        packageTitle: enr.packageTitle,
                        trainerName: enr.trainerName,
                        endDate: enr.endDate,
                        offerTitle: pkg.title,
                        offerPrice: money(offer, enr.pricing?.currency),
                        offerOldPrice: money(full, enr.pricing?.currency),
                        renewUrl: `${appUrl}/dashboard?package=${pkg.id}&trainer=${enr.trainerId}&renew=${enr._id}`,
                    });
                    report.renewalOffers++;
                } catch (e) {
                    console.error("❌ Renewal offer failed:", enr._id, e);
                }
                enr.renewalOfferSentAt = now;
                await enr.save();
            }
        });

        // 5) Plan revision every 4 weeks: next block built from the latest check-ins.
        //    Capped per run because each block needs several AI calls.
        await safe("plan-revisions", async () => {
            const due = active.filter((e) => e.nextRevisionAt && e.nextRevisionAt <= now && e.endDate > now).slice(0, 3);
            for (const enr of due) {
                const pkg = getPackage(enr.packageId)!;
                const checkins = await CoachingItem.find({ enrollmentId: enr._id, kind: "checkin" }).sort({ createdAt: -1 }).limit(4).lean();
                const block = (enr.planOrderIds?.length || 0) + 1;
                // Move the date first so a slow or failed generation is not retried every hour.
                enr.nextRevisionAt = new Date(now.getTime() + (pkg.limits.planRevisionWeeks || 4) * WEEK);
                await enr.save();
                const order = await universalService.createPackagePlanOrder({
                    userId: enr.userId.toString(),
                    email: enr.email,
                    fields: planFields(enr, pkg, block, {
                        recentCheckins: checkins.map((c) => ({ date: c.createdAt, ...c.checkin, notes: c.text })),
                        instructions: `This is plan block ${block}. Progress the previous block based on the recent check-ins.`,
                    }),
                    extras: planExtras(pkg, Boolean(enr.intake?.limitations)),
                    readyInHours: 1,
                });
                await Enrollment.updateOne({ _id: enr._id }, { $push: { planOrderIds: order._id } });
                report.planBlocks++;
            }
        });

        return report;
    },
};
