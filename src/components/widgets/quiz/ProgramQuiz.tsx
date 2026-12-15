"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import styles from "./ProgramQuiz.module.scss";
import { useCurrency } from "@/context/CurrencyContext";
import { experts } from "@/data/experts";
import { media } from "@/resources/media";
import type { Expert } from "@/types/expert";
import {
    QUIZ_GOALS,
    QUIZ_OBSTACLES,
    TRAINER_LEVELS,
    getPackage,
    getTrainerLevel,
    packagePrice,
    pricePerMonth,
    quizDistanceOptions,
    quizForecast,
    rankTrainersForGoal,
    recommendPackage,
    type CoachingPackage,
    type PackageId,
    type QuizAnswers,
    type QuizDistance,
    type QuizExperience,
    type QuizGoal,
    type QuizObstacle,
} from "@/data/coaching";

const STORAGE_KEY = "terafit_quiz";
const TOTAL_STEPS = 7;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const EXPERIENCE_OPTIONS: Array<{ id: QuizExperience; label: string; sub: string }> = [
    { id: "beginner", label: "Beginner", sub: "new to training or coming back after a long break" },
    { id: "intermediate", label: "Intermediate", sub: "training regularly for 1–3 years" },
    { id: "advanced", label: "Advanced", sub: "3+ years of structured training" },
];

const DAYS_OPTIONS = ["2", "3", "4", "5", "6"];

const EQUIPMENT_OPTIONS: Array<{ id: QuizAnswers["equipment"]; label: string }> = [
    { id: "gym", label: "Gym" },
    { id: "home_basic", label: "Home, basic (dumbbells, bands)" },
    { id: "home_full", label: "Home, full setup" },
    { id: "no_equipment", label: "No equipment" },
];

const STEP_TITLES = [
    "What's your main goal?",
    "How far is your goal?",
    "How experienced are you?",
    "What got in the way before?",
    "Your schedule and equipment",
    "Do you want help with nutrition?",
    "Where should we send your result?",
];

type Draft = {
    goal?: QuizGoal;
    distance?: QuizDistance;
    experience?: QuizExperience;
    obstacles: QuizObstacle[];
    daysPerWeek?: string;
    equipment?: QuizAnswers["equipment"];
    nutritionHelp?: boolean;
    email: string;
};

type Result = {
    id?: string;
    answers: QuizAnswers;
    recommendedPackage: PackageId;
    trainerIds: string[];
};

const EMPTY_DRAFT: Draft = { obstacles: [], email: "" };

function suggestTrainers(goal: QuizGoal, pkg: CoachingPackage): Expert[] {
    const pool = pkg.fixedLevel ? experts.filter((e) => getTrainerLevel(e) === pkg.fixedLevel) : experts;
    return rankTrainersForGoal(pool, goal).slice(0, 3);
}

function whyPackage(a: QuizAnswers, pkg: CoachingPackage): string {
    const goalLabel = QUIZ_GOALS.find((g) => g.id === a.goal)?.label.toLowerCase() ?? "your goal";
    if (pkg.id === "elite12") {
        if (a.goal === "competition") return "Competition prep needs a long runway and close attention, so we matched you with a full year alongside an Elite coach.";
        if (a.experience === "advanced") return "At your level, progress comes from fine-tuned programming. An Elite coach and a full year give you room to keep improving.";
        return `A big goal like yours takes time. Twelve months with an Elite coach lets you ${goalLabel} steadily and keep the result.`;
    }
    if (pkg.id === "transformation6") {
        const reasons: string[] = [];
        if (a.distance === "medium") reasons.push("your goal needs more than a quick sprint");
        if (a.obstacles.includes("no_motivation")) reasons.push("monthly calls and weekly check-ins keep you on track");
        if (a.nutritionHelp) reasons.push("nutrition is included from day one");
        return `Six months fits you best: ${reasons.join(", ") || "it gives you time to build lasting habits"}.`;
    }
    return "Three months with a coach is the right start: a clear plan, weekly check-ins and someone to adjust things as you progress.";
}

export default function ProgramQuiz() {
    const { sign, convertFromBase } = useCurrency();
    const money = (eur: number) => `${sign}${Math.round(convertFromBase(eur)).toLocaleString("en")}`;

    const [step, setStep] = useState(0);
    const [direction, setDirection] = useState(1);
    const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
    const [emailTouched, setEmailTouched] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<Result | null>(null);
    const [selectedTrainer, setSelectedTrainer] = useState<string | null>(null);

    const headingRef = useRef<HTMLHeadingElement>(null);
    const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const firstRender = useRef(true);

    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }
        headingRef.current?.focus();
    }, [step, result]);

    useEffect(() => () => {
        if (advanceTimer.current) clearTimeout(advanceTimer.current);
    }, []);

    const emailValid = EMAIL_RE.test(draft.email.trim());

    const canContinue = (() => {
        switch (step) {
            case 0: return !!draft.goal;
            case 1: return !!draft.distance;
            case 2: return !!draft.experience;
            case 3: return true;
            case 4: return !!draft.daysPerWeek && !!draft.equipment;
            case 5: return draft.nutritionHelp !== undefined;
            case 6: return emailValid;
            default: return false;
        }
    })();

    const go = (next: number) => {
        if (advanceTimer.current) clearTimeout(advanceTimer.current);
        setDirection(next > step ? 1 : -1);
        setStep(Math.max(0, Math.min(TOTAL_STEPS - 1, next)));
    };

    const pickAndAdvance = (patch: Partial<Draft>) => {
        setDraft((d) => ({ ...d, ...patch }));
        if (advanceTimer.current) clearTimeout(advanceTimer.current);
        const from = step;
        advanceTimer.current = setTimeout(() => {
            setDirection(1);
            setStep(from + 1);
        }, 260);
    };

    const toggleObstacle = (id: QuizObstacle) =>
        setDraft((d) => ({
            ...d,
            obstacles: d.obstacles.includes(id) ? d.obstacles.filter((o) => o !== id) : [...d.obstacles, id],
        }));

    const submit = async () => {
        if (!emailValid || submitting) {
            setEmailTouched(true);
            return;
        }
        const answers: QuizAnswers = {
            goal: draft.goal!,
            distance: draft.distance!,
            experience: draft.experience!,
            obstacles: draft.obstacles,
            daysPerWeek: draft.daysPerWeek!,
            equipment: draft.equipment!,
            nutritionHelp: !!draft.nutritionHelp,
            email: draft.email.trim(),
        };
        const recommendedPackage = recommendPackage(answers);
        const pkg = getPackage(recommendedPackage)!;
        const trainerIds = suggestTrainers(answers.goal, pkg).map((t) => t.id);

        setSubmitting(true);
        let id: string | undefined;
        try {
            const res = await fetch("/api/quiz", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ answers, recommendedPackage, trainerIds }),
            });
            if (res.ok) {
                const data = await res.json().catch(() => null);
                if (data && typeof data.id === "string") id = data.id;
            }
        } catch {
            // Saving is best-effort: the result is shown either way.
        }

        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({ id, answers, recommendedPackage, trainerIds, savedAt: new Date().toISOString() })
            );
        } catch {
            // Storage may be unavailable (private mode); ignore.
        }

        setSelectedTrainer(trainerIds[0] ?? null);
        setResult({ id, answers, recommendedPackage, trainerIds });
        setSubmitting(false);
        if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
    };

    const retake = () => {
        setResult(null);
        setDraft(EMPTY_DRAFT);
        setEmailTouched(false);
        setSelectedTrainer(null);
        setDirection(-1);
        setStep(0);
    };

    if (result) {
        return (
            <QuizResult
                result={result}
                money={money}
                selectedTrainer={selectedTrainer}
                onSelectTrainer={setSelectedTrainer}
                onRetake={retake}
                headingRef={headingRef}
            />
        );
    }

    const progress = ((step + 1) / TOTAL_STEPS) * 100;

    const renderOptions = () => {
        switch (step) {
            case 0:
                return (
                    <div className={styles.grid} role="group" aria-label="Main goal">
                        {QUIZ_GOALS.map((g) => (
                            <OptionCard
                                key={g.id}
                                selected={draft.goal === g.id}
                                label={g.label}
                                sub={g.sub}
                                onClick={() =>
                                    pickAndAdvance({
                                        goal: g.id,
                                        distance: draft.goal === g.id ? draft.distance : undefined,
                                    })
                                }
                            />
                        ))}
                    </div>
                );
            case 1:
                return (
                    <div className={styles.list} role="group" aria-label="How far is your goal">
                        {quizDistanceOptions(draft.goal!).map((o) => (
                            <OptionCard
                                key={o.id}
                                selected={draft.distance === o.id}
                                label={o.label}
                                onClick={() => pickAndAdvance({ distance: o.id })}
                            />
                        ))}
                    </div>
                );
            case 2:
                return (
                    <div className={styles.list} role="group" aria-label="Experience">
                        {EXPERIENCE_OPTIONS.map((o) => (
                            <OptionCard
                                key={o.id}
                                selected={draft.experience === o.id}
                                label={o.label}
                                sub={o.sub}
                                onClick={() => pickAndAdvance({ experience: o.id })}
                            />
                        ))}
                    </div>
                );
            case 3:
                return (
                    <div className={styles.grid} role="group" aria-label="What got in the way before">
                        {QUIZ_OBSTACLES.map((o) => (
                            <OptionCard
                                key={o.id}
                                multi
                                selected={draft.obstacles.includes(o.id)}
                                label={o.label}
                                onClick={() => toggleObstacle(o.id)}
                            />
                        ))}
                    </div>
                );
            case 4:
                return (
                    <div className={styles.stack}>
                        <div>
                            <p className={styles.groupLabel} id="quiz-days">Training days per week</p>
                            <div className={styles.days} role="group" aria-labelledby="quiz-days">
                                {DAYS_OPTIONS.map((d) => (
                                    <button
                                        key={d}
                                        type="button"
                                        className={`${styles.dayBtn} ${draft.daysPerWeek === d ? styles.selected : ""}`}
                                        aria-pressed={draft.daysPerWeek === d}
                                        aria-label={`${d} days per week`}
                                        onClick={() => setDraft((x) => ({ ...x, daysPerWeek: d }))}
                                    >
                                        {d}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <p className={styles.groupLabel} id="quiz-equipment">Equipment</p>
                            <div className={styles.grid} role="group" aria-labelledby="quiz-equipment">
                                {EQUIPMENT_OPTIONS.map((o) => (
                                    <OptionCard
                                        key={o.id}
                                        selected={draft.equipment === o.id}
                                        label={o.label}
                                        onClick={() => setDraft((x) => ({ ...x, equipment: o.id }))}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                );
            case 5:
                return (
                    <div className={styles.grid} role="group" aria-label="Nutrition help">
                        <OptionCard
                            selected={draft.nutritionHelp === true}
                            label="Yes, please"
                            sub="meal plan and macros from your coach"
                            onClick={() => pickAndAdvance({ nutritionHelp: true })}
                        />
                        <OptionCard
                            selected={draft.nutritionHelp === false}
                            label="No, just training"
                            sub="I've got my eating covered"
                            onClick={() => pickAndAdvance({ nutritionHelp: false })}
                        />
                    </div>
                );
            case 6: {
                const showError = emailTouched && !emailValid;
                return (
                    <form
                        className={styles.emailForm}
                        noValidate
                        onSubmit={(e) => {
                            e.preventDefault();
                            submit();
                        }}
                        id="quiz-email-form"
                    >
                        <label htmlFor="quiz-email" className={styles.groupLabel}>Email</label>
                        <input
                            id="quiz-email"
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            placeholder="you@example.com"
                            className={`${styles.input} ${showError ? styles.inputError : ""}`}
                            value={draft.email}
                            onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
                            onBlur={() => setEmailTouched(true)}
                            aria-invalid={showError}
                            aria-describedby={showError ? "quiz-email-error quiz-consent" : "quiz-consent"}
                        />
                        {showError && (
                            <p id="quiz-email-error" className={styles.error} role="alert">
                                Please enter a valid email address.
                            </p>
                        )}
                        <p id="quiz-consent" className={styles.consent}>
                            We&apos;ll email your result and a few tips. Unsubscribe anytime.{" "}
                            <Link href="/privacy-policy">Privacy policy</Link>
                        </p>
                    </form>
                );
            }
        }
    };

    const subtitles = [
        "Pick the one that matters most right now.",
        "Be honest — it helps us pick the right timeline.",
        "This sets the starting point of your plan.",
        "Select all that apply, or skip.",
        "Your coach builds the plan around both.",
        "Food drives a big share of the result.",
        "No account needed. We'll save your result and send it to you.",
    ];

    return (
        <section className={styles.page} aria-labelledby="quiz-heading">
            <div className={styles.container}>
                <div className={styles.top}>
                    <p className={styles.kicker}>Find your program · 2 minutes</p>
                    <div
                        className={styles.progress}
                        role="progressbar"
                        aria-valuemin={1}
                        aria-valuemax={TOTAL_STEPS}
                        aria-valuenow={step + 1}
                        aria-valuetext={`Step ${step + 1} of ${TOTAL_STEPS}`}
                    >
                        <div className={styles.progressBar} style={{ width: `${progress}%` }} />
                    </div>
                    <p className={styles.stepCount}>Step {step + 1} of {TOTAL_STEPS}</p>
                </div>

                <div className={styles.card}>
                    <AnimatePresence mode="wait" initial={false} custom={direction}>
                        <motion.div
                            key={step}
                            custom={direction}
                            initial={{ opacity: 0, x: direction * 24 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: direction * -24 }}
                            transition={{ duration: 0.2 }}
                        >
                            <h1 id="quiz-heading" ref={headingRef} tabIndex={-1} className={styles.title}>
                                {STEP_TITLES[step]}
                            </h1>
                            <p className={styles.subtitle}>{subtitles[step]}</p>
                            {renderOptions()}
                        </motion.div>
                    </AnimatePresence>

                    <div className={styles.nav}>
                        <button
                            type="button"
                            className={styles.backBtn}
                            onClick={() => go(step - 1)}
                            disabled={step === 0}
                        >
                            ← Back
                        </button>
                        {step < TOTAL_STEPS - 1 ? (
                            <button
                                type="button"
                                className={styles.nextBtn}
                                onClick={() => go(step + 1)}
                                disabled={!canContinue}
                            >
                                {step === 3 && draft.obstacles.length === 0 ? "Skip" : "Next"} →
                            </button>
                        ) : (
                            <button
                                type="submit"
                                form="quiz-email-form"
                                className={styles.nextBtn}
                                disabled={submitting}
                                aria-busy={submitting}
                            >
                                {submitting ? "Matching…" : "See my result"}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}

/* =========================================================
   OPTION CARD
========================================================= */

function OptionCard({
    selected,
    label,
    sub,
    multi,
    onClick,
}: {
    selected: boolean;
    label: string;
    sub?: string;
    multi?: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            className={`${styles.option} ${selected ? styles.selected : ""}`}
            aria-pressed={selected}
            onClick={onClick}
        >
            <span className={`${styles.check} ${multi ? styles.checkSquare : ""}`} aria-hidden="true">
                {selected ? "✓" : ""}
            </span>
            <span className={styles.optionText}>
                <span className={styles.optionLabel}>{label}</span>
                {sub && <span className={styles.optionSub}>{sub}</span>}
            </span>
        </button>
    );
}

/* =========================================================
   RESULT
========================================================= */

function QuizResult({
    result,
    money,
    selectedTrainer,
    onSelectTrainer,
    onRetake,
    headingRef,
}: {
    result: Result;
    money: (eur: number) => string;
    selectedTrainer: string | null;
    onSelectTrainer: (id: string) => void;
    onRetake: () => void;
    headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
    const pkg = getPackage(result.recommendedPackage)!;
    const starter = getPackage("starter")!;
    const trainers = useMemo(
        () => result.trainerIds.map((id) => experts.find((e) => e.id === id)).filter((e): e is Expert => !!e),
        [result.trainerIds]
    );

    const startParams = new URLSearchParams({ package: pkg.id });
    if (selectedTrainer) startParams.set("trainer", selectedTrainer);
    if (result.id) startParams.set("quiz", result.id);

    return (
        <section className={styles.page} aria-labelledby="quiz-result-heading">
            <div className={styles.container}>
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                >
                    <div className={styles.forecast}>
                        <p className={styles.kicker}>Your result</p>
                        <h1 id="quiz-result-heading" ref={headingRef} tabIndex={-1} className={styles.forecastTitle}>
                            Your plan: {quizForecast(result.answers, pkg)}
                        </h1>
                        <p className={styles.estimate}>Estimate — results vary</p>
                    </div>

                    <div className={styles.packageCard}>
                        <div className={styles.packageHead}>
                            <div>
                                <p className={styles.packageBadge}>Recommended for you</p>
                                <h2 className={styles.packageTitle}>{pkg.title}</h2>
                                <p className={styles.packageTerm}>{pkg.termLabel}</p>
                            </div>
                            <div className={styles.packagePrice}>
                                <span className={styles.priceMain}>
                                    {pkg.fixedLevel ? "" : "from "}
                                    {money(packagePrice(pkg))}
                                </span>
                                <span className={styles.priceSub}>{money(pricePerMonth(pkg))} / month</span>
                            </div>
                        </div>
                        <p className={styles.why}>{whyPackage(result.answers, pkg)}</p>
                        <ul className={styles.features}>
                            {pkg.features.map((f) => (
                                <li key={f}>{f}</li>
                            ))}
                        </ul>
                    </div>

                    <h2 className={styles.sectionTitle} id="quiz-trainers">Coaches who fit your goal</h2>
                    <div className={styles.trainers} role="group" aria-labelledby="quiz-trainers">
                        {trainers.map((t) => {
                            const level = getTrainerLevel(t);
                            const img = media[t.avatar];
                            const selected = selectedTrainer === t.id;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    className={`${styles.option} ${styles.trainer} ${selected ? styles.selected : ""}`}
                                    aria-pressed={selected}
                                    onClick={() => onSelectTrainer(t.id)}
                                >
                                    <span className={styles.trainerPhoto}>
                                        {img && <Image src={img} alt="" fill sizes="72px" className={styles.trainerImg} />}
                                    </span>
                                    <span className={styles.trainerBody}>
                                        <span className={styles.trainerTop}>
                                            <span className={styles.trainerName}>{t.username}</span>
                                            <span className={`${styles.level} ${styles[`level_${level}`]}`}>
                                                {TRAINER_LEVELS[level].label}
                                            </span>
                                        </span>
                                        <span className={styles.trainerSpec}>{t.subtitle}</span>
                                        <span className={styles.trainerMeta}>
                                            <span aria-label={`Rating ${t.rating.toFixed(1)} out of 5`}>★ {t.rating.toFixed(1)}</span>
                                            <span className={styles.trainerPrice}>
                                                {pkg.title}: {money(packagePrice(pkg, level))}
                                            </span>
                                        </span>
                                    </span>
                                    <span className={styles.check} aria-hidden="true">{selected ? "✓" : ""}</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className={styles.ctaRow}>
                        <Link href={`/dashboard?${startParams.toString()}`} className={styles.primaryCta}>
                            Start my program
                        </Link>
                        <Link href="/dashboard?package=starter" className={styles.secondaryCta}>
                            Just a one-time plan for {money(packagePrice(starter))}
                        </Link>
                    </div>

                    <button type="button" className={styles.retake} onClick={onRetake}>
                        Retake quiz
                    </button>
                </motion.div>
            </div>
        </section>
    );
}
