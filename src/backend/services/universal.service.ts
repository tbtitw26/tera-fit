import { connectDB } from "../config/db";
import { UniversalOrder, UniversalOrderDocument } from "../models/universalOrder.model";
import { User } from "../models/user.model";
import { transactionService } from "../services/transaction.service";
import OpenAI from "openai";
import { ENV } from "../config/env";
import mongoose from "mongoose";
import { emailService } from "./email.service";

const openai = new OpenAI({ apiKey: ENV.OPENAI_API_KEY });

function buildPrompt(body: any): string {
    const { fields } = body;

    const domain = fields.domain || "general";          // fitness / culinary / ...
    const mode = fields.deliveryMode || "ai";          // ai | expert
    const language = body.language || "English";

    const context = JSON.stringify(fields, null, 2);

    // ---------- FITNESS ----------
    const isFitness = domain === "fitness" || body.category === "training";

    if (isFitness) {
        const persona =
            mode === "expert"
                ? `
You are a senior strength & conditioning coach.
You write premium programs with clear reasoning, technique notes, and progression logic.
Tone: confident, professional, practical.
`
                : `
You are a certified fitness programming specialist.
You create clear, structured, practical training plans.
Tone: friendly, concise, actionable.
`;

        const task =
            mode === "expert"
                ? `
Build a personalized training program with coaching-level detail.
Include: weekly structure, exercise selection rationale, progression rules, and safety notes.
`
                : `
Build a personalized training program.
Include: weekly structure, exercises, sets/reps, and progression guidance.
`;

        const outputFormat = `
### Output Requirements (MUST FOLLOW)
Return a complete program in markdown with these sections:

1) Overview
- Goal, experience level, duration (weeks), schedule (days/week, minutes/session), equipment
- Key principles (3–6 bullets)

2) Weekly Plan
For each week (or week ranges if long), list training days.
For each workout:
- Warm-up (short)
- Main lifts (sets x reps, RPE or intensity guidance, rest)
- Accessories (sets x reps)
- Optional conditioning (if relevant)
- Cool-down / mobility (short)
Keep sessions realistic for the provided sessionMinutes.

3) Progression
- How to progress week to week (reps/weight/sets)
- Deload guidance (if needed)
- Plateau handling

4) Technique & Safety
- 6–10 key technique cues
- Injury-risk reduction and substitutions if limitations are present

5) Adjustments
- What to do if user misses a session
- How to scale up/down based on recovery

Important:
- Use the user's equipment constraints strictly.
- Respect limitations/injuries.
- FocusAreas are priorities (add extra volume/selection bias).
`;

        return `
${persona}

${task}

### Client Input (JSON)
${context}

${outputFormat}

Write the entire output in ${language}.
`;
    }

    // ---------- EXISTING LOGIC (culinary/general) ----------
    const persona =
        domain === "culinary"
            ? mode === "expert"
                ? `
You are a Michelin-level professional chef and culinary educator.
You explain not only WHAT to do, but WHY.
You include techniques, mistakes, substitutions, and professional insights.
Tone: confident, expert, premium.
`
                : `
You are a professional culinary specialist.
You generate clear, structured, practical cooking courses.
Tone: friendly and concise.
`
            : mode === "expert"
                ? `
You are a senior domain expert and professional consultant.
You provide deep, expert-level explanations.
`
                : `
You are a helpful professional assistant.
You generate clear and structured content.
`;

    const task =
        domain === "culinary"
            ? mode === "expert"
                ? `
Design a comprehensive culinary course.
Include:
- Skill progression
- Weekly structure
- Techniques explanation
- Common mistakes
- Ingredient substitutions
- Professional chef notes
`
                : `
Design a clear culinary course.
Include:
- Weekly plan
- Recipes
- Short tips
`
            : `
Generate content based on the provided context.
`;

    const outputRules =
        mode === "expert"
            ? `
Output must be detailed, structured with headings and subheadings.
Assume the reader wants mastery.
`
            : `
Keep the output concise and easy to follow.
`;

    return `
${persona}

${task}

### Client Input
${context}

### Output Rules
${outputRules}

Write the entire output in ${language}.
`;
}

/** 🧩 Extra section prompt builder */
function buildExtraPrompt(extra: string, category: string, fields: any, language?: string): string {
    const context = JSON.stringify(fields, null, 2);
    const langNote = language ? `Write in ${language}.` : "";

    // Fitness extras (from ManualGenerator)
    switch (extra) {
        case "warmupCooldown":
            return `Create personalized warm-up + cool-down protocols for each workout day based on the plan context.
Include mobility, activation, and time estimates. ${langNote}\n${context}`;

        case "exerciseLibrary":
            return `Create an Exercise Library (PDF-style markdown).
For each exercise likely used in this plan:
- technique cues
- tempo suggestions
- common mistakes
- substitutions (based on equipment)
- regressions/progressions
Keep it structured. ${langNote}\n${context}`;

        case "progressionAuto":
            return `Write detailed progression rules:
- how to progress loads/reps/sets
- when to deload
- what to do on plateaus
- examples for main lifts and accessories
Use tables where helpful. ${langNote}\n${context}`;

        case "injurySafeAlternatives":
            return `Provide joint-safe alternatives and modifications for knees/back/shoulders based on limitations and equipment.
Include "if pain then" rules and safer swaps for common movements. ${langNote}\n${context}`;

        case "nutritionMacros":
            return `Create a Nutrition & Macros Guide aligned with the goal:
- estimated calorie target method (with example)
- protein/fat/carb ranges
- meal structure tips
- 7-day simple menu template (optional)
Be practical, not medical. ${langNote}\n${context}`;

        case "formVideoChecklist":
            return `Create a Form Video Checklist:
- filming angles per exercise type
- checklist items to review
- common red flags
Keep it short and actionable. ${langNote}\n${context}`;

        case "weeklyCheckins":
            return `Create a Weekly Check-in Template:
Include a table for sleep, stress, soreness/DOMS, steps/cardio, weights used, RPE, notes, and next-week adjustments. ${langNote}\n${context}`;

        case "coachNotes":
            return `Write Coach Notes:
- key cues for this user
- intensity guidance (RPE/RIR)
- common pitfalls for this goal/experience
- focus priorities (focusAreas)
Premium tone. ${langNote}\n${context}`;

        // legacy extras kept
        case "progressTracking":
            return `Create a weekly progress tracking table for ${category}.\n${langNote}\n${context}`;
        case "motivationTips":
            return `Write 10 motivational phrases related to this ${category} context.\n${langNote}\n${context}`;
        case "summaryReport":
            return `Write a short summary report showing how the plan achieves goals.\n${langNote}\n${context}`;

        default:
            return `Generate a useful "${extra}" section for the ${category} context.\n${langNote}\n${context}`;
    }
}
export const universalService = {
    /** create order */
    async createOrder(userId: string, email: string, body: any) {
        await connectDB();

        if (!body || typeof body !== "object") throw new Error("Invalid request body");
        if (!body.category) throw new Error("Missing category");
        if (!body.fields || typeof body.fields !== "object") throw new Error("Missing fields");
        if (!body.totalTokens || isNaN(body.totalTokens)) throw new Error("Invalid totalTokens value");

        if (body.planType === "instant") body.planType = "default";
        if (!["default", "reviewed"].includes(body.planType))
            throw new Error("Invalid planType (must be 'default' or 'reviewed')");

        // AI Programs are supplied immediately, so express consent is required first
        // (Terms 11.3, Refund Policy 4.2). Trainer Programs do not ask for early performance.
        const consents = body.consents || {};
        if (body.planType === "default" && consents.immediateSupply?.given !== true)
            throw new Error("Express consent to immediate supply is required");

        // Explicit consent for health-related data, where any was submitted (Privacy Policy 6.1).
        if (body.fields?.limitations && consents.healthData?.given !== true)
            throw new Error("Explicit consent is required to process health-related information");

        const user = await User.findById(userId);
        if (!user) throw new Error("User not found");

        const languageCost = body.language && body.language !== "English" ? 5 : 0;
        const totalCost = Number(body.totalTokens) + languageCost;

        if (user.tokens < totalCost)
            throw new Error(`Insufficient tokens (have ${user.tokens}, need ${totalCost})`);

        // charge
        user.tokens -= totalCost;
        await user.save();
        await transactionService.record(user._id, email, totalCost, "spend", user.tokens);

        // main generation
        const mainPrompt = buildPrompt(body);
        let mainText = "";
        try {
            const mainRes = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                    {
                        role: "system",
                        content: "You are a structured professional generator. Always output final readable content.",
                    },
                    { role: "user", content: mainPrompt },
                ],
            });
            mainText = mainRes.choices?.[0]?.message?.content?.trim() || "";
        } catch (err: any) {
            throw new Error("AI generation failed, please retry later");
        }

        // extras generation
        const extrasData: Record<string, string> = {};
        if (Array.isArray(body.extras) && body.extras.length > 0) {
            for (const extra of body.extras) {
                try {
                    const extraPrompt = buildExtraPrompt(extra, body.category, body.fields, body.language);
                    const extraRes = await openai.chat.completions.create({
                        model: "gpt-4o-mini",
                        messages: [{ role: "user", content: extraPrompt }],
                    });
                    extrasData[extra] = extraRes.choices?.[0]?.message?.content?.trim() || "";
                } catch {}
            }
        }

        // "default" = instant AI plan (ready immediately)
        // "reviewed" = expert plan (a trainer prepares it within 12-24h)
        const isInstant = body.planType === "default";
        const delayHours = 12 + Math.random() * 12;
        const readyAt = isInstant
            ? new Date()
            : new Date(Date.now() + delayHours * 60 * 60 * 1000);

        const orderDoc = {
            userId: new mongoose.Types.ObjectId(userId),
            email,
            category: body.category,
            fields: body.fields,
            planType: body.planType,
            extras: body.extras || [],
            totalTokens: Number(body.totalTokens) + (languageCost || 0),
            language: body.language || "English",
            response: mainText,
            extrasData,
            consents,
            status: (isInstant ? "ready" : "pending") as "ready" | "pending",
            readyAt,
            notified: isInstant,
        };

        const order = await UniversalOrder.create(orderDoc);
        const plainOrder = order.toObject({ flattenMaps: true });

        const estimatedReady = readyAt.toLocaleString("en-GB", {
            year: "numeric", month: "short", day: "2-digit",
            hour: "2-digit", minute: "2-digit",
        });

        try {
            await emailService.sendOrderConfirmationEmail({
                email: user.email,
                firstName: user.firstName,
                subject: "Order confirmation",
                summaryTitle: "Order summary",
                summaryLines: [
                    `Service: ${body.category}`,
                    isInstant
                        ? `Delivery: Instant plan`
                        : `Trainer: ${body.fields?.coach || "Assigned specialist"}`,
                    `Extras: ${Array.isArray(body.extras) && body.extras.length ? body.extras.join(", ") : "None"}`,
                    `Language: ${body.language || "English"}`,
                    isInstant
                        ? `Status: Ready — available for download now`
                        : `Status: In progress — your trainer is working on it`,
                    isInstant
                        ? `Available: Now`
                        : `Estimated delivery: ${estimatedReady}`,
                ],
                amountLabel: "Amount charged",
                amountValue: `€${(totalCost / 100).toFixed(2)}`,
                transactionDate: plainOrder.createdAt || new Date(),
            });
        } catch (error) {
            console.error("❌ Universal order confirmation email failed:", {
                orderId: plainOrder._id,
                email: user.email,
                error,
            });
        }

        return plainOrder;
    },

    /**
     * Plan included in a paid package (coaching block or one-time plan): no balance charge.
     * Generates the plan text now; it is shown as "pending" until readyAt, like a trainer plan.
     */
    async createPackagePlanOrder(params: {
        userId: string;
        email: string;
        fields: Record<string, any>;
        extras: string[];
        readyInHours: number;
    }) {
        await connectDB();
        const body = { category: "training", planType: "reviewed", language: "English", fields: params.fields, extras: params.extras };

        let mainText = "";
        try {
            const mainRes = await openai.chat.completions.create({
                model: "gpt-4o-mini",
                messages: [
                    { role: "system", content: "You are a structured professional generator. Always output final readable content." },
                    { role: "user", content: buildPrompt(body) },
                ],
            });
            mainText = mainRes.choices?.[0]?.message?.content?.trim() || "";
        } catch (err) {
            console.error("❌ Package plan generation failed:", err);
        }

        const extrasData: Record<string, string> = {};
        for (const extra of params.extras) {
            try {
                const extraRes = await openai.chat.completions.create({
                    model: "gpt-4o-mini",
                    messages: [{ role: "user", content: buildExtraPrompt(extra, "training", params.fields, "English") }],
                });
                extrasData[extra] = extraRes.choices?.[0]?.message?.content?.trim() || "";
            } catch {}
        }

        const order = await UniversalOrder.create({
            userId: new mongoose.Types.ObjectId(params.userId),
            email: params.email,
            category: "training",
            fields: params.fields,
            planType: "reviewed",
            extras: params.extras,
            totalTokens: 0,
            language: "English",
            response: mainText,
            extrasData,
            consents: {},
            status: "pending",
            readyAt: new Date(Date.now() + params.readyInHours * 60 * 60 * 1000),
            notified: false,
        });
        return order;
    },

    async getOrders(userId: string) {
        await connectDB();

        await this._autoReadyPendingOrders();

        const docs = await UniversalOrder.find({ userId })
            .sort({ createdAt: -1 })
            .lean<UniversalOrderDocument[]>({ virtuals: true });

        return docs.map((d: any) => {
            if (d.extrasData instanceof Map) d.extrasData = Object.fromEntries(d.extrasData);
            return d;
        });
    },

    async getOrderById(userId: string, orderId: string) {
        await connectDB();

        await this._autoReadyPendingOrders();

        const doc = await UniversalOrder.findOne({ _id: orderId, userId }).lean<UniversalOrderDocument>({ virtuals: true });
        if (!doc) return null;
        if (doc.extrasData instanceof Map) (doc as any).extrasData = Object.fromEntries(doc.extrasData);
        return doc;
    },

    async _autoReadyPendingOrders() {
        const now = new Date();
        const pendingOrders = await UniversalOrder.find({
            status: "pending",
            readyAt: { $lte: now },
            notified: { $ne: true },
        });

        for (const order of pendingOrders) {
            order.status = "ready";
            (order as any).notified = true;
            await order.save();

            try {
                const user = await User.findById(order.userId);
                if (user) {
                    await emailService.sendPlanReadyEmail({
                        email: order.email,
                        firstName: user.firstName,
                        orderId: order._id.toString(),
                        category: order.category,
                    });
                }
            } catch (err) {
                console.error("❌ Plan ready notification failed:", order._id, err);
            }
        }
    },
};
