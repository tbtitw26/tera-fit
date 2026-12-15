"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Formik, Form } from "formik";
import * as Yup from "yup";
import { motion } from "framer-motion";

import styles from "./ManualGenerator.module.scss";

import { useAlert } from "@/context/AlertContext";
import { useUser } from "@/context/UserContext";
import { useCurrency } from "@/context/CurrencyContext";
import { useCheckoutStore } from "@/utils/store";

import { experts } from "@/data/experts";
import { media } from "@/resources/media";
import { IconKey } from "@/resources/icons";
import { renderIcon } from "@/utils/renderIcon";
import { FITNESS_EXTRAS } from "@/components/widgets/manual-generator/extra/fitnes-extra";

type Experience = "beginner" | "intermediate" | "advanced";
type Duration = "2w" | "4w" | "8w" | "12w";
type FitnessGoal = "fat_loss" | "muscle_gain" | "strength" | "endurance" | "mobility";
type TrainingDays = "2" | "3" | "4" | "5" | "6";
type SessionMinutes = "30" | "45" | "60" | "75" | "90";
type Equipment = "gym" | "home_basic" | "home_full" | "no_equipment";
type PlanMode = "ai" | "coach";

const BASE_TOKENS: Record<PlanMode, number> = {
    ai: 1200,
    coach: 3000,
};
const TOKENS_PER_EXTRA_WEEK = 800;
const FREE_WEEKS = 2;

const PLAN_MODES: Array<{ id: PlanMode; label: string; sub: string; delivery: string; icon: IconKey }> = [
    {
        id: "ai",
        label: "AI Instant Plan",
        sub: "Generated automatically from your answers",
        delivery: "Ready immediately",
        icon: "brain" as IconKey,
    },
    {
        id: "coach",
        label: "Trainer Plan",
        sub: "Built and reviewed by a certified specialist",
        delivery: "Ready in 12–24 hours",
        icon: "flex" as IconKey,
    },
];

const GOALS: Array<{ id: FitnessGoal; label: string; sub: string; icon?: IconKey }> = [
    { id: "fat_loss", label: "Fat Loss", sub: "calorie deficit + tone", icon: "path" as IconKey },
    { id: "muscle_gain", label: "Muscle Gain", sub: "hypertrophy + progression", icon: "flex" as IconKey },
    { id: "strength", label: "Strength", sub: "strength + compound lifts", icon: "settings" as IconKey },
    { id: "endurance", label: "Endurance", sub: "volume + intervals", icon: "brain" as IconKey },
    { id: "mobility", label: "Mobility", sub: "mobility + stability", icon: "priceTag" as IconKey },
];

const DURATIONS: Array<{ id: Duration; label: string; hint: string }> = [
    { id: "2w", label: "2 Weeks", hint: "Quick start" },
    { id: "4w", label: "4 Weeks", hint: "Best baseline" },
    { id: "8w", label: "8 Weeks", hint: "Solid progress" },
    { id: "12w", label: "12 Weeks", hint: "Transformation" },
];

const EQUIPMENT: Array<{ id: Equipment; label: string; sub: string }> = [
    { id: "gym", label: "Gym", sub: "full equipment" },
    { id: "home_basic", label: "Home (basic)", sub: "dumbbells/bands" },
    { id: "home_full", label: "Home (full)", sub: "rack/bench" },
    { id: "no_equipment", label: "No equipment", sub: "bodyweight only" },
];

const FOCUS_AREAS = ["Glutes", "Core", "Upper body", "Lower body", "Cardio", "Mobility"] as const;

/**
 * Consent wording is stored with the Order alongside a timestamp, as required by the
 * Privacy Policy (consent records) and the Refund Policy (section 4.2).
 *
 * Only AI Programs ask for it: they are supplied immediately, so the acknowledgement is
 * what makes the loss of the withdrawal right effective. Trainer Programs deliberately do
 * not ask for an early-performance request.
 */
const SUPPLY_CONSENT_TEXT =
    "I expressly consent to Tera Fit generating and supplying my AI Program immediately, and I acknowledge that I will lose my right of withdrawal once supply begins.";

const HEALTH_CONSENT_TEXT =
    "I explicitly consent to Tera Fit processing the health-related information I entered under limitations or injuries, so that it can be used to adapt my Program. I may withdraw this consent at any time.";

interface Values {
    planMode: PlanMode;

    goal: FitnessGoal;
    experience: Experience;
    duration: Duration;

    daysPerWeek: TrainingDays;
    sessionMinutes: SessionMinutes;
    equipment: Equipment;

    focusAreas: string[];
    limitations: string;

    coachId: string;
    extras: string[];

    supplyConsent: boolean;
    healthConsent: boolean;
}

const schema = Yup.object({
    planMode: Yup.mixed<PlanMode>().oneOf(["ai", "coach"]).required("Required"),

    goal: Yup.mixed<FitnessGoal>()
        .oneOf(["fat_loss", "muscle_gain", "strength", "endurance", "mobility"])
        .required("Required"),

    experience: Yup.mixed<Experience>().oneOf(["beginner", "intermediate", "advanced"]).required("Required"),

    duration: Yup.mixed<Duration>().oneOf(["2w", "4w", "8w", "12w"]).required("Required"),

    daysPerWeek: Yup.mixed<TrainingDays>().oneOf(["2", "3", "4", "5", "6"]).required("Required"),
    sessionMinutes: Yup.mixed<SessionMinutes>().oneOf(["30", "45", "60", "75", "90"]).required("Required"),
    equipment: Yup.mixed<Equipment>().oneOf(["gym", "home_basic", "home_full", "no_equipment"]).required("Required"),

    focusAreas: Yup.array().of(Yup.string()).required(),
    limitations: Yup.string().max(400, "Too long"),

    coachId: Yup.string().when("planMode", {
        is: "coach",
        then: (s) => s.required("Choose a trainer"),
        otherwise: (s) => s.optional(),
    }),

    extras: Yup.array().of(Yup.string()).required(),

    supplyConsent: Yup.boolean().when("planMode", {
        is: "ai",
        then: (s) => s.oneOf([true], "Required").required("Required"),
        otherwise: (s) => s.optional(),
    }),

    // Explicit consent is only needed when health-related information was actually submitted.
    healthConsent: Yup.boolean().when("limitations", {
        is: (v: string) => Boolean(v && v.trim()),
        then: (s) => s.oneOf([true], "Required").required("Required"),
        otherwise: (s) => s.optional(),
    }),
});

function CoachValue({ coachId }: { coachId: string }) {
    const coach = experts.find((c) => c.id === coachId);
    if (!coach) return null;

    return (
        <div className={styles.coachValue}>
            <img src={media[coach.avatar].src} alt={coach.username} className={styles.coachAvatar} />
            <div className={styles.coachValueMeta}>
                <div className={styles.coachValueName}>{coach.username}</div>
                <div className={styles.coachValueSub}>⭐ {coach.rating} · {coach.subtitle}</div>
            </div>
        </div>
    );
}

function durationToWeeks(d: Duration) {
    if (d === "2w") return 2;
    if (d === "4w") return 4;
    if (d === "8w") return 8;
    return 12;
}

function durationToPercent(d: Duration) {
    if (d === "2w") return 0;
    if (d === "4w") return 33;
    if (d === "8w") return 66;
    return 100;
}

export default function ManualGenerator() {
    const { showAlert } = useAlert();
    const user = useUser();
    const router = useRouter();
    const { setPlan } = useCheckoutStore();
    const { sign, convertFromBase, currency } = useCurrency();

    const tokensToDisplay = (tokens: number) => convertFromBase(tokens / 100).toFixed(2);

    const [coachOpen, setCoachOpen] = useState(false);

    const initialValues: Values = {
        planMode: "coach",

        goal: "fat_loss",
        experience: "beginner",
        duration: "4w",

        daysPerWeek: "3",
        sessionMinutes: "45",
        equipment: "gym",

        focusAreas: ["Core"],
        limitations: "",

        coachId: "",
        extras: [],

        supplyConsent: false,
        healthConsent: false,
    };

    function calcDurationTokens(duration: Duration) {
        const weeks = durationToWeeks(duration);
        const extraWeeks = Math.max(0, weeks - FREE_WEEKS);
        return extraWeeks * TOKENS_PER_EXTRA_WEEK;
    }

    function calcTotalTokens(values: Values) {
        const durationTokens = calcDurationTokens(values.duration);

        const extrasTokens = FITNESS_EXTRAS
            .filter((e) => values.extras.includes(e.id))
            .reduce((sum, e) => sum + e.tokens, 0);

        return BASE_TOKENS[values.planMode] + durationTokens + extrasTokens;
    }

    const experienceLabel = (x: Experience) => (x === "beginner" ? "Beginner" : x === "intermediate" ? "Intermediate" : "Advanced");
    const equipmentLabel = (id: Equipment) => EQUIPMENT.find((e) => e.id === id)?.label ?? id;
    const goalLabel = (id: FitnessGoal) => GOALS.find((g) => g.id === id)?.label ?? id;

    return (
        <Formik<Values>
            initialValues={initialValues}
            validationSchema={schema}
            validateOnMount
            onSubmit={async (values, { setSubmitting }) => {
                setSubmitting(true);

                try {
                    if (!user) {
                        showAlert("Sign in required", "Please sign in to continue", "info");
                        setTimeout(() => router.push("/sign-in"), 900);
                        return;
                    }

                    const isAi = values.planMode === "ai";
                    const healthDataSubmitted = Boolean(values.limitations?.trim());
                    const selectedCoachUsername = isAi
                        ? undefined
                        : experts.find((c) => c.id === values.coachId)?.username;
                    const totalTokens = calcTotalTokens(values);

                    const payload = {
                        category: "training",
                        planType: isAi ? "default" : "reviewed",
                        language: "English",
                        extras: values.extras,
                        totalTokens,
                        email: user?.email,

                        fields: {
                            domain: "fitness",
                            deliveryMode: isAi ? "ai" : "expert",

                            goal: values.goal,
                            experience: values.experience,
                            durationWeeks: durationToWeeks(values.duration),

                            schedule: {
                                daysPerWeek: Number(values.daysPerWeek),
                                sessionMinutes: Number(values.sessionMinutes),
                            },

                            equipment: values.equipment,
                            focusAreas: values.focusAreas,
                            limitations: values.limitations?.trim() || undefined,

                            coach: selectedCoachUsername,
                        },

                        consents: {
                            ...(isAi
                                ? {
                                    immediateSupply: {
                                        given: values.supplyConsent,
                                        wording: SUPPLY_CONSENT_TEXT,
                                        givenAt: new Date().toISOString(),
                                    },
                                }
                                : {}),
                            ...(healthDataSubmitted
                                ? {
                                    healthData: {
                                        given: values.healthConsent,
                                        wording: HEALTH_CONSENT_TEXT,
                                        givenAt: new Date().toISOString(),
                                    },
                                }
                                : {}),
                        },
                    };

                    const redirectToPayment = () => {
                        const plan = {
                            title: isAi
                                ? "AI Instant Plan"
                                : `Trainer Plan${selectedCoachUsername ? ` (${selectedCoachUsername})` : ""}`,
                            price: totalTokens / 100,
                            tokens: totalTokens,
                            currency,
                            variant: isAi ? "ai" : "coach",
                        };

                        localStorage.setItem("pendingProgramOrder", JSON.stringify(payload));
                        setPlan(plan);
                        localStorage.setItem("selectedPlan", JSON.stringify(plan));
                        router.push("/checkout");
                    };

                    if ((user.tokens || 0) < totalTokens) {
                        redirectToPayment();
                        return;
                    }

                    const res = await fetch("/api/universal/create-order", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        credentials: "include",
                        body: JSON.stringify(payload),
                    });

                    const data = await res.json();
                    if (res.ok) {
                        showAlert(
                            "Success",
                            isAi
                                ? "Your training plan has been generated and is ready to download."
                                : "Your training plan has been ordered! Your trainer will prepare it within 12–24 hours.",
                            "success"
                        );
                    } else if (
                        typeof data?.message === "string" &&
                        data.message.toLowerCase().includes("insufficient tokens")
                    ) {
                        redirectToPayment();
                    } else {
                        showAlert("Error", data?.message || "Failed to save", "error");
                    }
                } catch {
                    showAlert("Error", "Network or server issue", "error");
                } finally {
                    setSubmitting(false);
                }
            }}
        >
            {({ values, setFieldValue, errors, touched, isSubmitting, submitForm, validateForm, setTouched }) => {
                const isAiPlan = values.planMode === "ai";
                const healthDataSubmitted = Boolean(values.limitations?.trim());
                const showConsentStep = isAiPlan || healthDataSubmitted;

                // Formik silently swallows an invalid submit, so surface what is missing.
                async function handleOrderClick() {
                    const formErrors = await validateForm();

                    if (Object.keys(formErrors).length) {
                        setTouched(
                            Object.keys(formErrors).reduce(
                                (acc, key) => ({ ...acc, [key]: true }),
                                {} as Record<string, boolean>
                            )
                        );

                        if (formErrors.coachId) {
                            showAlert("Trainer required", "Please select a trainer before ordering.", "error");
                        } else if (formErrors.supplyConsent || formErrors.healthConsent) {
                            showAlert(
                                "Confirmation required",
                                "Please confirm the checkboxes in step 5 before placing your order.",
                                "error"
                            );
                        }

                        return;
                    }

                    await submitForm();
                }
                const estimatedTokens = useMemo(
                    () => calcTotalTokens(values),
                    [values.planMode, values.duration, values.extras]
                );
                const estimatedPrice = tokensToDisplay(estimatedTokens);

                const selectedExtras = FITNESS_EXTRAS.filter((e) => values.extras.includes(e.id));
                const durationWeeks = durationToWeeks(values.duration);

                const summaryRows = [
                    { k: "Plan type", v: isAiPlan ? "AI Instant Plan" : "Trainer Plan" },
                    ...(isAiPlan
                        ? []
                        : [{
                            k: "Trainer",
                            v: values.coachId
                                ? (experts.find((c) => c.id === values.coachId)?.username ?? "—")
                                : "Not selected",
                        }]),
                    { k: "Goal", v: goalLabel(values.goal) },
                    { k: "Experience", v: experienceLabel(values.experience) },
                    { k: "Schedule", v: `${values.daysPerWeek}x / ${values.sessionMinutes} min` },
                    { k: "Duration", v: `${durationWeeks} weeks` },
                    { k: "Equipment", v: equipmentLabel(values.equipment) },
                ];

                return (
                    <Form className={styles.page}>
                        <div className={styles.container}>
                            {/* HERO */}
                            <div className={styles.hero}>
                                <div className={styles.heroText}>
                                    <h1>Order your fitness program</h1>
                                    <p>Pick an instant AI plan or a trainer-built program, set your goal and preferences — and get a plan made for you.</p>
                                </div>

                                <div className={styles.heroSteps}>
                                    <div className={styles.stepPills}>
                                        <span className={styles.stepPill}>1</span>
                                        <span className={styles.stepPill}>2</span>
                                        <span className={styles.stepPill}>3</span>
                                        <span className={styles.stepPill}>4</span>
                                        {showConsentStep && <span className={styles.stepPill}>5</span>}
                                    </div>
                                    <div className={styles.stepTrail}>
                                        Plan type → Goal → Setup → Add-ons{showConsentStep ? " → Confirm" : ""}
                                    </div>
                                </div>
                            </div>

                            {/* SHELL */}
                            <div className={styles.shell}>
                                {/* MAIN */}
                                <div className={styles.main}>
                                    {/* BLOCK 1 — PLAN TYPE & TRAINER */}
                                    <section className={styles.block}>
                                        <div className={styles.blockHeader}>
                                            <div className={styles.blockKicker}>STEP 1</div>
                                            <div>
                                                <div className={styles.blockTitle}>How should your plan be made?</div>
                                                <div className={styles.blockSub}>Get an AI-generated program instantly, or have a certified specialist build it for you.</div>
                                            </div>
                                        </div>

                                        <div className={styles.planGrid}>
                                            {PLAN_MODES.map((m) => {
                                                const active = values.planMode === m.id;

                                                return (
                                                    <button
                                                        key={m.id}
                                                        type="button"
                                                        className={`${styles.goalCard} ${active ? styles.goalCardActive : ""}`}
                                                        onClick={() => {
                                                            setFieldValue("planMode", m.id);
                                                            if (m.id === "ai") {
                                                                setFieldValue("coachId", "");
                                                                setCoachOpen(false);
                                                            }
                                                        }}
                                                    >
                                                        <div className={styles.goalIcon}>{renderIcon(m.icon)}</div>
                                                        <div className={styles.goalMeta}>
                                                            <div className={styles.goalTitle}>
                                                                {m.label} <span className={styles.planPrice}>· {sign}{tokensToDisplay(BASE_TOKENS[m.id])}</span>
                                                            </div>
                                                            <div className={styles.goalSub}>{m.sub} — {m.delivery}</div>
                                                        </div>
                                                        <div className={styles.goalCheck}>
                                                            <span className={active ? styles.selectOn : styles.selectOff} />
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {!isAiPlan && (
                                        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={styles.coachBlock}>
                                            <div className={styles.fieldTitle}>Your trainer</div>

                                            <div className={styles.dropdown}>
                                                <button
                                                    type="button"
                                                    className={`${styles.dropdownTrigger} ${touched.coachId && errors.coachId ? styles.dropdownError : ""}`}
                                                    onClick={() => setCoachOpen((v) => !v)}
                                                >
                                                    {values.coachId ? (
                                                        <CoachValue coachId={values.coachId} />
                                                    ) : (
                                                        <span className={styles.dropdownPlaceholder}>
                                                            {touched.coachId && errors.coachId ? String(errors.coachId) : "Select a trainer"}
                                                        </span>
                                                    )}
                                                    <span className={styles.dropdownChevron}>▾</span>
                                                </button>

                                                {coachOpen && (
                                                    <div className={styles.dropdownMenu}>
                                                        {experts.map((coach) => (
                                                            <button
                                                                key={coach.id}
                                                                type="button"
                                                                className={styles.dropdownItem}
                                                                onClick={() => {
                                                                    setFieldValue("coachId", coach.id);
                                                                    setCoachOpen(false);
                                                                }}
                                                            >
                                                                <img src={media[coach.avatar].src} alt={coach.username} className={styles.coachAvatar} />
                                                                <div className={styles.dropdownItemMeta}>
                                                                    <div className={styles.dropdownItemName}>{coach.username}</div>
                                                                    <div className={styles.dropdownItemSub}>⭐ {coach.rating} · {coach.subtitle}</div>
                                                                </div>
                                                            </button>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </motion.div>
                                        )}
                                    </section>

                                    {/* BLOCK 2 */}
                                    <section className={styles.block}>
                                        <div className={styles.blockHeader}>
                                            <div className={styles.blockKicker}>STEP 2</div>
                                            <div>
                                                <div className={styles.blockTitle}>Goal & experience</div>
                                                <div className={styles.blockSub}>Choose your main goal and level — the plan will adjust intensity and progression.</div>
                                            </div>
                                        </div>

                                        <div className={styles.fieldTitle}>Main goal</div>
                                        <div className={styles.goalGrid}>
                                            {GOALS.map((g) => {
                                                const active = values.goal === g.id;

                                                return (
                                                    <button
                                                        key={g.id}
                                                        type="button"
                                                        className={`${styles.goalCard} ${active ? styles.goalCardActive : ""}`}
                                                        onClick={() => setFieldValue("goal", g.id)}
                                                    >
                                                        <div className={styles.goalIcon}>{g.icon ? renderIcon(g.icon) : "•"}</div>
                                                        <div className={styles.goalMeta}>
                                                            <div className={styles.goalTitle}>{g.label}</div>
                                                            <div className={styles.goalSub}>{g.sub}</div>
                                                        </div>
                                                        <div className={styles.goalCheck}>
                                                            <span className={active ? styles.selectOn : styles.selectOff} />
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        <div className={styles.splitRow}>
                                            <div className={styles.splitCol}>
                                                <div className={styles.fieldTitle}>Experience level</div>
                                                <div className={styles.segmentBig}>
                                                    {(["beginner", "intermediate", "advanced"] as Experience[]).map((lvl) => (
                                                        <button
                                                            key={lvl}
                                                            type="button"
                                                            className={`${styles.segmentBigBtn} ${values.experience === lvl ? styles.segmentBigActive : ""}`}
                                                            onClick={() => setFieldValue("experience", lvl)}
                                                        >
                                                            {experienceLabel(lvl)}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className={styles.splitCol}>
                                                <div className={styles.fieldTitle}>Focus areas (optional)</div>
                                                <div className={styles.chipRow}>
                                                    {FOCUS_AREAS.map((x) => {
                                                        const active = values.focusAreas.includes(x);
                                                        return (
                                                            <button
                                                                key={x}
                                                                type="button"
                                                                className={`${styles.chipBig} ${active ? styles.chipBigActive : ""}`}
                                                                onClick={() => {
                                                                    setFieldValue(
                                                                        "focusAreas",
                                                                        active ? values.focusAreas.filter((a) => a !== x) : [...values.focusAreas, x]
                                                                    );
                                                                }}
                                                            >
                                                                {x}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    </section>

                                    {/* BLOCK 3 */}
                                    <section className={styles.block}>
                                        <div className={styles.blockHeader}>
                                            <div className={styles.blockKicker}>STEP 3</div>
                                            <div>
                                                <div className={styles.blockTitle}>Schedule & setup</div>
                                                <div className={styles.blockSub}>Your schedule, session length, equipment, and program duration.</div>
                                            </div>
                                        </div>

                                        <div className={styles.splitRow}>
                                            <div className={styles.splitCol}>
                                                <div className={styles.fieldTitle}>Training days / week</div>
                                                <div className={styles.segmentBig}>
                                                    {(["2", "3", "4", "5", "6"] as TrainingDays[]).map((d) => (
                                                        <button
                                                            key={d}
                                                            type="button"
                                                            className={`${styles.segmentBigBtn} ${values.daysPerWeek === d ? styles.segmentBigActive : ""}`}
                                                            onClick={() => setFieldValue("daysPerWeek", d)}
                                                        >
                                                            {d} days
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className={styles.splitCol}>
                                                <div className={styles.fieldTitle}>Session duration</div>
                                                <div className={styles.segmentBig}>
                                                    {(["30", "45", "60", "75", "90"] as SessionMinutes[]).map((m) => (
                                                        <button
                                                            key={m}
                                                            type="button"
                                                            className={`${styles.segmentBigBtn} ${values.sessionMinutes === m ? styles.segmentBigActive : ""}`}
                                                            onClick={() => setFieldValue("sessionMinutes", m)}
                                                        >
                                                            {m} min
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        <div className={styles.splitRow}>
                                            <div className={styles.splitCol}>
                                                <div className={styles.fieldTitle}>Equipment</div>
                                                <div className={styles.equipmentGrid}>
                                                    {EQUIPMENT.map((e) => {
                                                        const active = values.equipment === e.id;

                                                        return (
                                                            <button
                                                                key={e.id}
                                                                type="button"
                                                                className={`${styles.equipmentCard} ${active ? styles.equipmentCardActive : ""}`}
                                                                onClick={() => setFieldValue("equipment", e.id)}
                                                            >
                                                                <div className={styles.equipmentTitle}>{e.label}</div>
                                                                <div className={styles.equipmentSub}>{e.sub}</div>
                                                                <div className={styles.goalCheck}>
                                                                    <span className={active ? styles.selectOn : styles.selectOff} />
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <div className={styles.splitCol}>
                                                <div className={styles.fieldTitle}>Program duration</div>

                                                <div className={styles.durationBox}>
                                                    <div className={styles.durationTrack}>
                                                        <div className={styles.durationLine} />
                                                        <div className={styles.durationThumb} style={{ left: `${durationToPercent(values.duration)}%` }} />
                                                    </div>

                                                    <div className={styles.durationMarks}>
                                                        {DURATIONS.map((d) => {
                                                            const active = values.duration === d.id;
                                                            return (
                                                                <button
                                                                    key={d.id}
                                                                    type="button"
                                                                    className={`${styles.durationMark} ${active ? styles.durationMarkActive : ""}`}
                                                                    onClick={() => setFieldValue("duration", d.id)}
                                                                >
                                                                    <div className={styles.durationMarkTop}>{d.label}</div>
                                                                    <div className={styles.durationMarkSub}>{d.hint}</div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <div className={styles.fieldTitle}>Limitations / injuries (optional)</div>
                                        <div className={styles.inputWrap}>
                                            <input
                                                className={`${styles.input} ${touched.limitations && errors.limitations ? styles.inputError : ""}`}
                                                value={values.limitations}
                                                onChange={(e) => setFieldValue("limitations", e.target.value)}
                                                placeholder="e.g. knee pain, no barbell, prefer low-impact cardio..."
                                            />
                                        </div>
                                    </section>

                                    {/* BLOCK 4 */}
                                    <section className={styles.block}>
                                        <div className={styles.blockHeader}>
                                            <div className={styles.blockKicker}>STEP 4</div>
                                            <div>
                                                <div className={styles.blockTitle}>Add-ons (extra cost)</div>
                                                <div className={styles.blockSub}>Optional paid add-ons for your PDF/plan.</div>
                                            </div>
                                        </div>

                                        <div className={styles.extrasGridNew}>
                                            {FITNESS_EXTRAS.map((extra) => {
                                                const active = values.extras.includes(extra.id);

                                                return (
                                                    <button
                                                        key={extra.id}
                                                        type="button"
                                                        className={`${styles.extraCardNew} ${active ? styles.extraCardNewActive : ""}`}
                                                        onClick={() => {
                                                            setFieldValue(
                                                                "extras",
                                                                active ? values.extras.filter((id) => id !== extra.id) : [...values.extras, extra.id]
                                                            );
                                                        }}
                                                    >
                                                        <div className={styles.extraTopNew}>
                                                            <div className={styles.extraIcon}>{renderIcon(extra.icon)}</div>
                                                            <div className={styles.extraMeta}>
                                                                <div className={styles.extraTitle}>{extra.title}</div>
                                                                <div className={styles.extraDesc}>{extra.description}</div>
                                                            </div>
                                                        </div>

                                                        <div className={styles.extraBottomNew}>
                                                            <div className={styles.extraPrice}>
                                                                <span className={styles.dot} />
                                                                <span>+{sign}{tokensToDisplay(extra.tokens)}</span>
                                                            </div>
                                                            <div className={styles.goalCheck}>
                                                                <span className={active ? styles.selectOn : styles.selectOff} />
                                                            </div>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </section>

                                    {/* BLOCK 5 — CONSENT */}
                                    {showConsentStep && (
                                    <section className={styles.block}>
                                        <div className={styles.blockHeader}>
                                            <div className={styles.blockKicker}>STEP 5</div>
                                            <div>
                                                <div className={styles.blockTitle}>Confirm before ordering</div>
                                                <div className={styles.blockSub}>
                                                    {isAiPlan
                                                        ? "Your AI Program is generated immediately, so we need your express consent before starting."
                                                        : "We need your explicit consent to use the health information you entered."}
                                                </div>
                                            </div>
                                        </div>

                                        {isAiPlan && (
                                            <>
                                                <label className={styles.consentRow}>
                                                    <input
                                                        type="checkbox"
                                                        className={styles.consentBox}
                                                        checked={values.supplyConsent}
                                                        aria-invalid={Boolean(touched.supplyConsent && errors.supplyConsent)}
                                                        onChange={(e) => setFieldValue("supplyConsent", e.target.checked)}
                                                    />
                                                    <span className={styles.consentText}>
                                                        {SUPPLY_CONSENT_TEXT}{" "}
                                                        <a href="/refund-policy" target="_blank" rel="noreferrer">
                                                            Refund Policy
                                                        </a>
                                                    </span>
                                                </label>
                                                {touched.supplyConsent && errors.supplyConsent && (
                                                    <div className={styles.consentError}>
                                                        You must confirm this before placing the order.
                                                    </div>
                                                )}
                                            </>
                                        )}

                                        {healthDataSubmitted && (
                                            <>
                                                <label className={styles.consentRow}>
                                                    <input
                                                        type="checkbox"
                                                        className={styles.consentBox}
                                                        checked={values.healthConsent}
                                                        aria-invalid={Boolean(touched.healthConsent && errors.healthConsent)}
                                                        onChange={(e) => setFieldValue("healthConsent", e.target.checked)}
                                                    />
                                                    <span className={styles.consentText}>
                                                        {HEALTH_CONSENT_TEXT}{" "}
                                                        <a href="/privacy-policy" target="_blank" rel="noreferrer">
                                                            Privacy Policy
                                                        </a>
                                                    </span>
                                                </label>
                                                {touched.healthConsent && errors.healthConsent && (
                                                    <div className={styles.consentError}>
                                                        Explicit consent is required to process health-related information.
                                                        Alternatively, clear the limitations field.
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </section>
                                    )}

                                    {/* DESKTOP FOOTER (main) */}
                                    <div className={styles.bottomNote}>
                                        <span>✅ Tailored plan</span>
                                        <span>{isAiPlan ? "⚡ Delivered instantly" : "🏋️ Built by a specialist"}</span>
                                        <span>📈 Progression built-in</span>
                                    </div>
                                </div>

                                {/* SIDEBAR */}
                                <aside className={styles.sidebar}>
                                    <div className={styles.summaryCard}>
                                        <div className={styles.summaryTop}>
                                            <div>
                                                <div className={styles.summaryLabel}>Estimated cost</div>
                                                <div className={styles.summaryCost}>
                                                    <span className={styles.dotBig} />
                                                    <span className={styles.summaryCostNum}>{sign}{estimatedPrice}</span>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                className={styles.ctaButton}
                                                disabled={isSubmitting}
                                                onClick={() => void handleOrderClick()}
                                            >
                                                {isSubmitting ? "Ordering..." : "Order Program"}
                                            </button>
                                        </div>

                                        <div className={styles.summaryDivider} />

                                        <div className={styles.summaryList}>
                                            {summaryRows.map((r) => (
                                                <div key={r.k} className={styles.summaryRow}>
                                                    <div className={styles.summaryKey}>{r.k}</div>
                                                    <div className={styles.summaryVal}>{r.v}</div>
                                                </div>
                                            ))}
                                        </div>

                                        <div className={styles.summaryDivider} />

                                        <div className={styles.summarySectionTitle}>Add-ons</div>
                                        {selectedExtras.length ? (
                                            <ul className={styles.summaryBullets}>
                                                {selectedExtras.map((e) => (
                                                    <li key={e.id}>
                                                        {e.title} <span className={styles.muted}>+{sign}{tokensToDisplay(e.tokens)}</span>
                                                    </li>
                                                ))}
                                            </ul>
                                        ) : (
                                            <div className={styles.muted}>No add-ons selected</div>
                                        )}

                                        <div className={styles.summaryDivider} />

                                        <div className={styles.muted} style={{ fontSize: "0.8rem", lineHeight: 1.4 }}>
                                            {isAiPlan
                                                ? "Your program is generated instantly and available to download right after ordering. A copy is also sent to your email."
                                                : "Your trainer will prepare your program within 12–24 hours. You'll receive an email when it's ready to download."}
                                        </div>
                                    </div>
                                </aside>
                            </div>

                            {/* MOBILE FOOTER (shows when sidebar hidden) */}
                            <div className={styles.mobileFooter}>
                                <div className={styles.mobileCost}>
                                    <span className={styles.dotBig} />
                                    <span className={styles.mobileCostNum}>{sign}{estimatedPrice}</span>
                                </div>

                                <button
                                    type="button"
                                    className={styles.mobileCTA}
                                    disabled={isSubmitting}
                                    onClick={() => {
                                        void handleOrderClick();
                                    }}
                                >
                                    {isSubmitting ? "Ordering..." : "Order Program"}
                                </button>
                            </div>
                        </div>
                    </Form>
                );
            }}
        </Formik>
    );
}
