/**
 * Coaching packages, trainer levels, upsells, top-up tiers and quiz rules.
 *
 * Single source of truth for prices: the pricing page, trainer pages, quiz, order form,
 * checkout and the server-side price check all read from here. All prices are in EUR
 * (base currency) and include VAT; other currencies are converted with CurrencyContext.
 *
 * Prices are a starting hypothesis (see the brief): adjust them here after launch.
 */

import type { Expert } from "@/types/expert";

/* =========================================================
   TRAINER LEVELS
========================================================= */

export type TrainerLevel = "standard" | "senior" | "elite";

export const TRAINER_LEVELS: Record<
    TrainerLevel,
    {
        id: TrainerLevel;
        label: string;
        multiplier: number;
        chatReplyHours: number;
        criteria: string;
        explanation: string;
    }
> = {
    standard: {
        id: "standard",
        label: "Standard",
        multiplier: 1,
        chatReplyHours: 24,
        criteria: "Up to 10 years of coaching experience",
        explanation: "Certified coach with a proven track record. Chat replies within 24 hours.",
    },
    senior: {
        id: "senior",
        label: "Senior",
        multiplier: 1.4,
        chatReplyHours: 24,
        criteria: "10–14 years of experience and a rating of 4.7+",
        explanation:
            "Senior coach with 10+ years of experience and a 4.7+ client rating. Deeper programming for specific goals and limitations.",
    },
    elite: {
        id: "elite",
        label: "Elite",
        multiplier: 2,
        chatReplyHours: 12,
        criteria: "15+ years of experience or work with professional athletes",
        explanation:
            "Top coach with 15+ years of experience or professional-athlete clients. Priority chat with replies within 12 hours.",
    },
};

export const LEVEL_ORDER: TrainerLevel[] = ["elite", "senior", "standard"];

/** Level from the explicit field, falling back to the criteria in the brief. */
export function getTrainerLevel(expert: Pick<Expert, "level" | "experience" | "rating">): TrainerLevel {
    if (expert.level) return expert.level;
    const years = parseInt(expert.experience, 10) || 0;
    if (years >= 15) return "elite";
    if (years >= 10 && expert.rating >= 4.7) return "senior";
    return "standard";
}

export function spotsLeft(expert: Pick<Expert, "clientLimit" | "activeClients">): number {
    return Math.max(0, (expert.clientLimit ?? 0) - (expert.activeClients ?? 0));
}

/* =========================================================
   PACKAGES
========================================================= */

export type PackageId = "starter" | "program12" | "coaching3" | "transformation6" | "elite12";
export type PackageType = "one_time" | "coaching";

export type CoachingPackage = {
    id: PackageId;
    title: string;
    type: PackageType;
    weeks: number;
    months: number;
    /** Price for a Standard-level coach, EUR incl. VAT. */
    basePrice: number;
    /** Elite 12 is sold with Elite coaches only: always priced at that level (€1,290 × 2). */
    fixedLevel?: TrainerLevel;
    label?: string;
    termLabel: string;
    tagline: string;
    features: string[];
    /** Limits used by the coaching cabinet and the comparison table. */
    limits: {
        onboardingCall: boolean;
        callsPerMonth: number;
        videoReviewsPerMonth: number;
        planRevisionWeeks: number | null;
        nutrition: boolean;
        weeklyCheckins: boolean;
        chat: boolean;
        priorityChat: boolean;
        jointSwaps: boolean;
    };
};

export const PACKAGES: CoachingPackage[] = [
    {
        id: "starter",
        title: "Starter Plan",
        type: "one_time",
        weeks: 4,
        months: 1,
        basePrice: 49,
        termLabel: "One-time · 4 weeks",
        tagline: "A coach-made plan to get you moving.",
        features: [
            "PDF training plan from your coach",
            "Warm-up for every session",
            "Week-to-week progression",
            "Exercise library",
        ],
        limits: {
            onboardingCall: false,
            callsPerMonth: 0,
            videoReviewsPerMonth: 0,
            planRevisionWeeks: null,
            nutrition: false,
            weeklyCheckins: false,
            chat: false,
            priorityChat: false,
            jointSwaps: false,
        },
    },
    {
        id: "program12",
        title: "Program 12",
        type: "one_time",
        weeks: 12,
        months: 3,
        basePrice: 149,
        termLabel: "One-time · 12 weeks",
        tagline: "A full 12-week program with nutrition.",
        features: [
            "Everything in Starter",
            "Nutrition plan and macros",
            "Joint-friendly exercise swaps",
        ],
        limits: {
            onboardingCall: false,
            callsPerMonth: 0,
            videoReviewsPerMonth: 0,
            planRevisionWeeks: null,
            nutrition: true,
            weeklyCheckins: false,
            chat: false,
            priorityChat: false,
            jointSwaps: true,
        },
    },
    {
        id: "coaching3",
        title: "Coaching 3",
        type: "coaching",
        weeks: 13,
        months: 3,
        basePrice: 449,
        label: "Most popular",
        termLabel: "3 months of coaching",
        tagline: "A coach in your corner for 3 months.",
        features: [
            "Intake questionnaire + 30-min onboarding call",
            "Training plan reviewed every 4 weeks",
            "Nutrition plan and macros",
            "Weekly check-ins with coach feedback",
            "Chat with your coach, replies within 24h",
        ],
        limits: {
            onboardingCall: true,
            callsPerMonth: 0,
            videoReviewsPerMonth: 0,
            planRevisionWeeks: 4,
            nutrition: true,
            weeklyCheckins: true,
            chat: true,
            priorityChat: false,
            jointSwaps: true,
        },
    },
    {
        id: "transformation6",
        title: "Transformation 6",
        type: "coaching",
        weeks: 26,
        months: 6,
        basePrice: 790,
        label: "Best value",
        termLabel: "6 months of coaching",
        tagline: "Six months to change how you train and look.",
        features: [
            "Everything in Coaching 3",
            "Technique video reviews (up to 4 per month)",
            "Monthly 30-min call with your coach",
        ],
        limits: {
            onboardingCall: true,
            callsPerMonth: 1,
            videoReviewsPerMonth: 4,
            planRevisionWeeks: 4,
            nutrition: true,
            weeklyCheckins: true,
            chat: true,
            priorityChat: false,
            jointSwaps: true,
        },
    },
    {
        id: "elite12",
        title: "Elite 12",
        type: "coaching",
        weeks: 52,
        months: 12,
        basePrice: 1290,
        fixedLevel: "elite",
        label: "Premium",
        termLabel: "12 months of coaching",
        tagline: "A full year with one of our Elite coaches.",
        features: [
            "Everything in Transformation 6",
            "Elite coaches only",
            "Calls twice a month",
            "Priority chat, replies within 12h",
        ],
        limits: {
            onboardingCall: true,
            callsPerMonth: 2,
            videoReviewsPerMonth: 4,
            planRevisionWeeks: 4,
            nutrition: true,
            weeklyCheckins: true,
            chat: true,
            priorityChat: true,
            jointSwaps: true,
        },
    },
];

export const COACHING_PACKAGES = PACKAGES.filter((p) => p.type === "coaching");
export const DEFAULT_PACKAGE_ID: PackageId = "coaching3";

export function getPackage(id: string | null | undefined): CoachingPackage | undefined {
    return PACKAGES.find((p) => p.id === id);
}

/** Reference price of month-to-month coaching with a Standard coach, used to show savings. */
export const MONTHLY_COACHING_REFERENCE = 179;

/** Package price for a coach of the given level, EUR, rounded to whole euros. */
export function packagePrice(pkg: CoachingPackage, level: TrainerLevel = "standard"): number {
    // Elite 12 is sold with Elite coaches only, so the Elite multiplier always applies
    // (otherwise 12 months with an Elite coach would cost less than 6 months with the same coach).
    const lvl = pkg.fixedLevel ?? level;
    return Math.round(pkg.basePrice * TRAINER_LEVELS[lvl].multiplier);
}

export function pricePerMonth(pkg: CoachingPackage, level: TrainerLevel = "standard"): number {
    return Math.round(packagePrice(pkg, level) / pkg.months);
}

/** Savings against paying month to month at the same coach level. Zero for one-time plans. */
export function packageSavings(pkg: CoachingPackage, level: TrainerLevel = "standard"): number {
    if (pkg.type !== "coaching") return 0;
    const lvl = pkg.fixedLevel ?? level;
    const monthly = Math.round(MONTHLY_COACHING_REFERENCE * TRAINER_LEVELS[lvl].multiplier);
    return Math.max(0, monthly * pkg.months - packagePrice(pkg, level));
}

/** Can this coach take this package? Elite 12 is limited to Elite coaches. */
export function trainerFitsPackage(pkg: CoachingPackage, level: TrainerLevel): boolean {
    return !pkg.fixedLevel || pkg.fixedLevel === level;
}

/** Cheapest coaching package for a coach level ("Coaching from €449"). */
export function coachingFromPrice(level: TrainerLevel): number {
    return Math.min(
        ...COACHING_PACKAGES.filter((p) => trainerFitsPackage(p, level)).map((p) => packagePrice(p, level))
    );
}

/* =========================================================
   INSTALLMENTS
========================================================= */

/**
 * "Pay in 3 installments" is shown only when an installment provider is connected.
 * Turn it on with NEXT_PUBLIC_INSTALLMENTS_ENABLED=true.
 */
export const INSTALLMENTS_ENABLED = process.env.NEXT_PUBLIC_INSTALLMENTS_ENABLED === "true";
export const INSTALLMENTS_MIN_PRICE = 400;
export const INSTALLMENTS_COUNT = 3;

export function installmentsAvailable(price: number): boolean {
    return INSTALLMENTS_ENABLED && price >= INSTALLMENTS_MIN_PRICE;
}

/* =========================================================
   UPSELLS (order form)
========================================================= */

export type UpsellId = "extraCall" | "videoPack" | "rushStart" | "partner";

export type Upsell = {
    id: UpsellId;
    title: string;
    description: string;
    /** Fixed price in EUR; the partner seat is priced from the package instead. */
    price?: number;
    /** Share of the package price, for the partner seat (70% = 30% off). */
    packageShare?: number;
    coachingOnly?: boolean;
};

export const UPSELLS: Upsell[] = [
    {
        id: "extraCall",
        title: "Extra 45-min call",
        description: "One more video call with your coach, booked whenever you need it.",
        price: 69,
    },
    {
        id: "videoPack",
        title: "4 technique video reviews",
        description: "Send 4 exercise videos and get detailed feedback on your form.",
        price: 59,
    },
    {
        id: "rushStart",
        title: "Rush start in 6 hours",
        description: "Your coach starts within 6 hours instead of 24.",
        price: 39,
    },
    {
        id: "partner",
        title: "Second participant (−30%)",
        description: "Train with a partner or friend: their own plan with the same coach, 30% off.",
        packageShare: 0.7,
    },
];

export function upsellPrice(upsell: Upsell, packageTotal: number): number {
    if (upsell.packageShare) return Math.round(packageTotal * upsell.packageShare);
    return upsell.price ?? 0;
}

/* =========================================================
   DISCOUNTS: RENEWAL & UPGRADE
========================================================= */

/** Renewal offer opens 14 days before a package ends; next package 10% off. */
export const RENEWAL_WINDOW_DAYS = 14;
export const RENEWAL_DISCOUNT = 0.1;

/** A one-time plan can be credited towards Coaching 3 within 14 days of purchase. */
export const UPGRADE_WINDOW_DAYS = 14;

/* =========================================================
   ORDER TOTAL (shared by order form, checkout and server)
========================================================= */

export type OrderQuoteInput = {
    packageId: PackageId;
    level: TrainerLevel;
    upsells: UpsellId[];
    /** EUR credited from an earlier one-time plan (upgrade). */
    upgradeCredit?: number;
    /** Apply the 10% renewal discount to the package price. */
    renewal?: boolean;
};

export type OrderQuote = {
    packagePrice: number;
    renewalDiscount: number;
    upgradeCredit: number;
    upsells: Array<{ id: UpsellId; title: string; price: number }>;
    total: number;
    perMonth: number;
    savings: number;
};

export function quoteOrder(input: OrderQuoteInput): OrderQuote | null {
    const pkg = getPackage(input.packageId);
    if (!pkg) return null;

    const base = packagePrice(pkg, input.level);
    const renewalDiscount = input.renewal ? Math.round(base * RENEWAL_DISCOUNT) : 0;
    const discounted = base - renewalDiscount;

    const upsells = UPSELLS.filter((u) => input.upsells.includes(u.id))
        .filter((u) => !(u.coachingOnly && pkg.type !== "coaching"))
        .map((u) => ({ id: u.id, title: u.title, price: upsellPrice(u, discounted) }));

    const upgradeCredit = Math.min(input.upgradeCredit ?? 0, discounted);
    const total = Math.max(0, discounted - upgradeCredit + upsells.reduce((s, u) => s + u.price, 0));

    return {
        packagePrice: base,
        renewalDiscount,
        upgradeCredit,
        upsells,
        total,
        perMonth: Math.round(discounted / pkg.months),
        savings: packageSavings(pkg, input.level) + renewalDiscount,
    };
}

/* =========================================================
   TOP-UP TIERS (profile only)
========================================================= */

export const TOP_UP_TIERS: Array<{ amount: number; covers: string }> = [
    { amount: 50, covers: "Starter Plan" },
    { amount: 150, covers: "Program 12" },
    { amount: 500, covers: "Coaching 3 + add-ons" },
    { amount: 1000, covers: "Transformation 6 + add-ons" },
];
export const TOP_UP_MIN = 50;
export const TOP_UP_DEFAULT_CUSTOM = 500;

/** "Enough for Program 12" / "€X more for Coaching 3". Amounts in EUR. */
export function balanceHint(balanceEur: number): { enoughFor?: CoachingPackage; next?: CoachingPackage; missing?: number } {
    const sorted = [...PACKAGES].sort((a, b) => packagePrice(a) - packagePrice(b));
    const affordable = sorted.filter((p) => packagePrice(p) <= balanceEur);
    const enoughFor = affordable[affordable.length - 1];
    const coaching3 = getPackage("coaching3")!;
    const next = balanceEur < packagePrice(coaching3)
        ? coaching3
        : sorted.find((p) => packagePrice(p) > balanceEur);
    return {
        enoughFor,
        next,
        missing: next ? Math.ceil(packagePrice(next) - balanceEur) : undefined,
    };
}

/* =========================================================
   QUIZ
========================================================= */

export type QuizGoal = "fat_loss" | "muscle_gain" | "strength" | "endurance" | "mobility" | "competition";
export type QuizDistance = "small" | "medium" | "large";
export type QuizExperience = "beginner" | "intermediate" | "advanced";
export type QuizObstacle = "no_plan" | "no_motivation" | "no_results" | "injuries";

export type QuizAnswers = {
    goal: QuizGoal;
    distance: QuizDistance;
    experience: QuizExperience;
    obstacles: QuizObstacle[];
    daysPerWeek: string;
    equipment: "gym" | "home_basic" | "home_full" | "no_equipment";
    nutritionHelp: boolean;
    email: string;
};

export const QUIZ_GOALS: Array<{ id: QuizGoal; label: string; sub: string }> = [
    { id: "fat_loss", label: "Lose weight", sub: "burn fat, get leaner" },
    { id: "muscle_gain", label: "Build muscle", sub: "gain size and shape" },
    { id: "strength", label: "Get stronger", sub: "lift more on key lifts" },
    { id: "endurance", label: "Improve endurance", sub: "run, ride, last longer" },
    { id: "mobility", label: "Move better", sub: "mobility, posture, less pain" },
    { id: "competition", label: "Prepare for a competition", sub: "race, meet, or event" },
];

/** Answer options for "how far is your goal", worded per goal. */
export function quizDistanceOptions(goal: QuizGoal): Array<{ id: QuizDistance; label: string }> {
    switch (goal) {
        case "fat_loss":
            return [
                { id: "small", label: "Up to 5 kg" },
                { id: "medium", label: "5–15 kg" },
                { id: "large", label: "15+ kg" },
            ];
        case "muscle_gain":
            return [
                { id: "small", label: "Up to 3 kg of muscle" },
                { id: "medium", label: "3–6 kg" },
                { id: "large", label: "6+ kg" },
            ];
        case "strength":
            return [
                { id: "small", label: "+10% on my main lifts" },
                { id: "medium", label: "+25% on my main lifts" },
                { id: "large", label: "Hit a big milestone (e.g. 2× bodyweight deadlift)" },
            ];
        case "endurance":
            return [
                { id: "small", label: "Run my first 5 km" },
                { id: "medium", label: "10 km or a half marathon" },
                { id: "large", label: "Marathon, triathlon or longer" },
            ];
        case "mobility":
            return [
                { id: "small", label: "Feel less stiff day to day" },
                { id: "medium", label: "Fix posture or recurring pain" },
                { id: "large", label: "Full range of motion (splits, deep squat)" },
            ];
        case "competition":
            return [
                { id: "small", label: "A local or amateur event" },
                { id: "medium", label: "A national-level event" },
                { id: "large", label: "An international or pro event" },
            ];
    }
}

export const QUIZ_OBSTACLES: Array<{ id: QuizObstacle; label: string }> = [
    { id: "no_plan", label: "No clear plan" },
    { id: "no_motivation", label: "Hard to stay motivated" },
    { id: "no_results", label: "Not seeing results" },
    { id: "injuries", label: "Injuries or pain" },
];

/** Package recommendation rules from the brief, strongest rule first. */
export function recommendPackage(a: Pick<QuizAnswers, "goal" | "distance" | "experience" | "obstacles" | "nutritionHelp">): PackageId {
    if (a.distance === "large" || a.goal === "competition" || a.experience === "advanced") return "elite12";
    if (a.distance === "medium" || a.obstacles.includes("no_motivation") || a.nutritionHelp) return "transformation6";
    return "coaching3";
}

/** Personal forecast for the result screen. An estimate: always shown with "results vary". */
export function quizForecast(a: Pick<QuizAnswers, "goal" | "distance">, pkg: CoachingPackage): string {
    const weeks = Math.min(pkg.weeks, a.distance === "small" ? 8 : a.distance === "medium" ? 16 : 26);
    switch (a.goal) {
        case "fat_loss": {
            const kg = a.distance === "small" ? 4 : a.distance === "medium" ? 8 : 15;
            return `−${kg} kg in ${weeks} weeks with a coach`;
        }
        case "muscle_gain": {
            const kg = a.distance === "small" ? 2 : a.distance === "medium" ? 4 : 6;
            return `+${kg} kg of muscle in ${weeks} weeks with a coach`;
        }
        case "strength": {
            const pct = a.distance === "small" ? 10 : a.distance === "medium" ? 25 : 40;
            return `+${pct}% on your main lifts in ${weeks} weeks with a coach`;
        }
        case "endurance":
            return `Race-ready for your target distance in ${weeks} weeks with a coach`;
        case "mobility":
            return `Noticeably freer movement in ${weeks} weeks with a coach`;
        case "competition":
            return `Peak for your event in ${weeks} weeks with a coach`;
    }
}

/** Trainer specialties that match a quiz or order-form goal. */
export const GOAL_SPECIALTIES: Record<string, string[]> = {
    fat_loss: ["Fat Loss", "Weight Loss", "Nutrition", "Lifestyle", "HIIT", "Home Fitness"],
    muscle_gain: ["Strength", "Body Training", "Functional Training", "CrossFit"],
    strength: ["Strength", "Powerlifting"],
    endurance: ["Endurance", "HIIT", "Conditioning"],
    mobility: ["Mobility", "Injury Prevention", "Yoga", "Pilates"],
    competition: ["Powerlifting", "Athletic Conditioning", "Endurance", "CrossFit"],
};

/** Sort trainers: goal match first, then level (Elite first), then rating. */
export function rankTrainersForGoal<T extends Expert>(list: T[], goal?: string): T[] {
    const wanted = (goal && GOAL_SPECIALTIES[goal]) || [];
    const matches = (e: T) => e.specialties.some((s) => wanted.some((w) => s.toLowerCase().includes(w.toLowerCase())));
    return [...list].sort((a, b) => {
        const m = Number(matches(b)) - Number(matches(a));
        if (m) return m;
        const l = LEVEL_ORDER.indexOf(getTrainerLevel(a)) - LEVEL_ORDER.indexOf(getTrainerLevel(b));
        if (l) return l;
        return b.rating - a.rating;
    });
}
