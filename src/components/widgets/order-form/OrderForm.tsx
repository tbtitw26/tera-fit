"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

import base from "@/components/widgets/manual-generator/ManualGenerator.module.scss";
import styles from "./OrderForm.module.scss";

import { useUser } from "@/context/UserContext";
import { useAlert } from "@/context/AlertContext";
import { useFormatPrice } from "@/components/features/packages/useFormatPrice";
import { experts } from "@/data/experts";
import { media } from "@/resources/media";
import {
    DEFAULT_PACKAGE_ID,
    getPackage,
    getTrainerLevel,
    installmentsAvailable,
    INSTALLMENTS_COUNT,
    PACKAGES,
    packagePrice,
    quoteOrder,
    rankTrainersForGoal,
    RENEWAL_WINDOW_DAYS,
    spotsLeft,
    TRAINER_LEVELS,
    trainerFitsPackage,
    UPGRADE_WINDOW_DAYS,
    UPSELLS,
    upsellPrice,
    type PackageId,
    type TrainerLevel,
    type UpsellId,
} from "@/data/coaching";
import { QUIZ_STORAGE_KEY, saveOrderDraft, type OrderDraft } from "@/data/orderDraft";

const GOALS = [
    { id: "fat_loss", label: "Fat Loss", sub: "calorie deficit + tone" },
    { id: "muscle_gain", label: "Muscle Gain", sub: "hypertrophy + progression" },
    { id: "strength", label: "Strength", sub: "compound lifts" },
    { id: "endurance", label: "Endurance", sub: "volume + intervals" },
    { id: "mobility", label: "Mobility", sub: "mobility + stability" },
    { id: "competition", label: "Competition", sub: "peak for an event" },
];
const EXPERIENCE = [
    { id: "beginner", label: "Beginner" },
    { id: "intermediate", label: "Intermediate" },
    { id: "advanced", label: "Advanced" },
];
const EQUIPMENT = [
    { id: "gym", label: "Gym", sub: "full equipment" },
    { id: "home_basic", label: "Home (basic)", sub: "dumbbells/bands" },
    { id: "home_full", label: "Home (full)", sub: "rack/bench" },
    { id: "no_equipment", label: "No equipment", sub: "bodyweight only" },
];
const TIMELINES = ["8 weeks", "12 weeks", "16 weeks", "6 months", "12 months", "No rush"];
const FOCUS_AREAS = ["Glutes", "Core", "Upper body", "Lower body", "Cardio", "Mobility"];

type EnrollmentLite = {
    _id: string;
    packageType: "one_time" | "coaching";
    createdAt: string;
    endDate: string;
    upgradedToId?: string;
    pricing?: { packagePrice?: number };
};

const DAY = 24 * 60 * 60 * 1000;

export default function OrderForm() {
    const params = useSearchParams();
    const router = useRouter();
    const user = useUser();
    const { showAlert } = useAlert();
    const fmt = useFormatPrice();

    const [packageId, setPackageId] = useState<PackageId>(
        (getPackage(params.get("package"))?.id as PackageId) || DEFAULT_PACKAGE_ID
    );
    const [trainerId, setTrainerId] = useState<string>(params.get("trainer") || "");
    const [goal, setGoal] = useState("fat_loss");
    const [experience, setExperience] = useState("beginner");
    const [currentWeight, setCurrentWeight] = useState("");
    const [targetWeight, setTargetWeight] = useState("");
    const [targetTimeline, setTargetTimeline] = useState("12 weeks");
    const [focusAreas, setFocusAreas] = useState<string[]>([]);
    const [daysPerWeek, setDaysPerWeek] = useState("3");
    const [sessionMinutes, setSessionMinutes] = useState("45");
    const [equipment, setEquipment] = useState("gym");
    const [limitations, setLimitations] = useState("");
    const [comment, setComment] = useState("");
    const [upsells, setUpsells] = useState<UpsellId[]>([]);
    const [partner, setPartner] = useState({ name: "", email: "" });
    const [quizId, setQuizId] = useState<string | undefined>(params.get("quiz") || undefined);
    const [prefilled, setPrefilled] = useState(false);
    const [enrollments, setEnrollments] = useState<EnrollmentLite[]>([]);

    const renewFromId = params.get("renew") || undefined;
    const upgradeFromId = params.get("upgrade") || undefined;

    // Pre-fill the questionnaire from the quiz (saved in localStorage by /get-started),
    // then, if the visitor picked a coach level on /pricing, pre-select a coach of that level.
    useEffect(() => {
        let quizGoal: string | undefined;
        let quizTrainer = false;
        try {
            prefillFromQuiz();
        } catch {
            /* ignore broken storage */
        }
        const wantedLevel = params.get("level") as TrainerLevel | null;
        if (!params.get("trainer") && !quizTrainer && wantedLevel && TRAINER_LEVELS[wantedLevel]) {
            const pkgNow = getPackage(params.get("package")) || getPackage(DEFAULT_PACKAGE_ID)!;
            const pick = rankTrainersForGoal(experts, quizGoal || "fat_loss").find(
                (t) => getTrainerLevel(t) === wantedLevel && trainerFitsPackage(pkgNow, wantedLevel) && spotsLeft(t) > 0
            );
            if (pick) setTrainerId(pick.id);
        }

        function prefillFromQuiz() {
            const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
            if (!raw) return;
            const q = JSON.parse(raw);
            const a = q?.answers;
            if (!a) return;
            quizGoal = a.goal;
            if (a.goal) setGoal(a.goal);
            if (a.experience) setExperience(a.experience);
            if (a.daysPerWeek) setDaysPerWeek(String(a.daysPerWeek));
            if (a.equipment) setEquipment(a.equipment);
            if (a.goal === "fat_loss" && a.distance)
                setTargetTimeline(a.distance === "small" ? "8 weeks" : a.distance === "medium" ? "16 weeks" : "6 months");
            if (!params.get("quiz") && q.id) setQuizId(q.id);
            if (!params.get("package") && q.recommendedPackage && getPackage(q.recommendedPackage))
                setPackageId(q.recommendedPackage);
            if (!params.get("trainer") && q.trainerIds?.[0]) {
                setTrainerId(q.trainerIds[0]);
                quizTrainer = true;
            }
            setPrefilled(true);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Renewal / upgrade: load own packages to show the discount (the server re-checks it).
    useEffect(() => {
        if (!user || (!renewFromId && !upgradeFromId)) return;
        fetch("/api/coaching/enrollments", { credentials: "include" })
            .then((r) => (r.ok ? r.json() : { enrollments: [] }))
            .then((d) => setEnrollments(d.enrollments || []))
            .catch(() => {});
    }, [user, renewFromId, upgradeFromId]);

    const pkg = getPackage(packageId)!;
    const trainer = experts.find((e) => e.id === trainerId);
    const level = trainer ? getTrainerLevel(trainer) : pkg.fixedLevel ?? "standard";

    const rankedTrainers = useMemo(
        () => rankTrainersForGoal(experts, goal).filter((e) => trainerFitsPackage(pkg, getTrainerLevel(e))),
        [goal, pkg]
    );

    // Drop a trainer who can't take the chosen package (e.g. Elite 12 with a Senior coach).
    useEffect(() => {
        if (trainer && !trainerFitsPackage(pkg, getTrainerLevel(trainer))) setTrainerId("");
    }, [pkg, trainer]);

    const renewal = useMemo(() => {
        const e = enrollments.find((x) => x._id === renewFromId);
        if (!e || e.packageType !== "coaching" || pkg.type !== "coaching") return false;
        const daysLeft = (new Date(e.endDate).getTime() - Date.now()) / DAY;
        return daysLeft <= RENEWAL_WINDOW_DAYS && daysLeft > -RENEWAL_WINDOW_DAYS;
    }, [enrollments, renewFromId, pkg]);

    const upgradeCredit = useMemo(() => {
        const e = enrollments.find((x) => x._id === upgradeFromId);
        if (!e || e.packageType !== "one_time" || e.upgradedToId || pkg.type !== "coaching") return 0;
        if (Date.now() - new Date(e.createdAt).getTime() > UPGRADE_WINDOW_DAYS * DAY) return 0;
        return e.pricing?.packagePrice || 0;
    }, [enrollments, upgradeFromId, pkg]);

    const quote = quoteOrder({ packageId, level, upsells, upgradeCredit, renewal })!;
    const isCoaching = pkg.type === "coaching";

    const toggleUpsell = (id: UpsellId) =>
        setUpsells((cur) => (cur.includes(id) ? cur.filter((u) => u !== id) : [...cur, id]));

    function handleContinue() {
        if (!trainer) {
            showAlert("Choose a trainer", "Please pick your coach in step 2.", "error");
            document.getElementById("step-trainer")?.scrollIntoView({ behavior: "smooth", block: "start" });
            return;
        }
        if (isCoaching && spotsLeft(trainer) <= 0) {
            showAlert("Coach fully booked", `${trainer.username} has no spots left this month. Please choose another coach.`, "error");
            return;
        }
        if (upsells.includes("partner") && partner.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(partner.email)) {
            showAlert("Check partner email", "Please enter a valid email for the second participant.", "error");
            return;
        }
        const num = (v: string) => (v.trim() && !Number.isNaN(Number(v)) ? Number(v) : undefined);
        const draft: OrderDraft = {
            packageId,
            trainerId: trainer.id,
            upsells,
            partner: upsells.includes("partner") ? partner : undefined,
            intake: {
                goal,
                experience,
                currentWeight: num(currentWeight),
                targetWeight: num(targetWeight),
                targetTimeline,
                focusAreas,
                daysPerWeek,
                sessionMinutes,
                equipment,
                limitations: limitations.trim() || undefined,
                comment: comment.trim() || undefined,
            },
            renewFromId,
            upgradeFromId,
            quizId,
            savedAt: new Date().toISOString(),
        };
        saveOrderDraft(draft);
        router.push("/checkout/coaching");
    }

    const summaryRows = [
        { k: "Package", v: `${pkg.title} · ${pkg.termLabel}` },
        { k: "Coach", v: trainer ? `${trainer.username} (${TRAINER_LEVELS[level].label})` : "Not selected" },
        { k: "Goal", v: GOALS.find((g) => g.id === goal)?.label ?? goal },
        { k: "Schedule", v: `${daysPerWeek}x / ${sessionMinutes} min` },
    ];

    return (
        <div className={base.page}>
            <div className={base.container}>
                <div className={base.hero}>
                    <div className={base.heroText}>
                        <h1>{renewal ? "Renew your program" : upgradeCredit ? "Upgrade to coaching" : "Start your program"}</h1>
                        <p>
                            Choose a package and a coach, tell us about your goal — then pay in one step. No account needed until payment.
                            {prefilled && " We filled in your quiz answers."}
                        </p>
                    </div>
                    <div className={base.heroSteps}>
                        <div className={base.stepPills}>
                            {[1, 2, 3, 4, 5, 6].map((n) => <span key={n} className={base.stepPill}>{n}</span>)}
                        </div>
                        <div className={base.stepTrail}>Package → Coach → Goal → Schedule → Add-ons → Payment</div>
                    </div>
                </div>

                <div className={base.shell}>
                    <div className={base.main}>
                        {/* STEP 1 — PACKAGE */}
                        <section className={base.block}>
                            <div className={base.blockHeader}>
                                <div className={base.blockKicker}>STEP 1</div>
                                <div>
                                    <div className={base.blockTitle}>Choose your package</div>
                                    <div className={base.blockSub}>
                                        Prices shown for {trainer ? `${trainer.username} (${TRAINER_LEVELS[level].label} coach)` : "a Standard coach"}.
                                        {" "}<Link href="/pricing" className={styles.inlineLink}>Compare packages</Link>
                                    </div>
                                </div>
                            </div>

                            <div className={styles.packageGrid}>
                                {PACKAGES.map((p) => {
                                    const active = p.id === packageId;
                                    const lvl = p.fixedLevel ?? (trainer && trainerFitsPackage(p, level) ? level : "standard");
                                    return (
                                        <button
                                            key={p.id}
                                            type="button"
                                            aria-pressed={active}
                                            className={`${styles.packageCard} ${active ? styles.packageCardActive : ""}`}
                                            onClick={() => setPackageId(p.id)}
                                        >
                                            {p.label && <span className={styles.packageLabel}>{p.label}</span>}
                                            <span className={styles.packageTitle}>{p.title}</span>
                                            <span className={styles.packageTerm}>{p.termLabel}</span>
                                            <span className={styles.packagePrice}>{fmt(packagePrice(p, lvl))}</span>
                                            <span className={styles.packageSub}>
                                                {p.type === "coaching" ? `${fmt(Math.round(packagePrice(p, lvl) / p.months))}/month` : "one-time"}
                                            </span>
                                            <span className={styles.packageTagline}>{p.tagline}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>

                        {/* STEP 2 — TRAINER */}
                        <section className={base.block} id="step-trainer">
                            <div className={base.blockHeader}>
                                <div className={base.blockKicker}>STEP 2</div>
                                <div>
                                    <div className={base.blockTitle}>Pick your coach</div>
                                    <div className={base.blockSub}>
                                        Coaches matching your goal come first. The price depends on the coach level
                                        {pkg.fixedLevel ? ` — ${pkg.title} is with Elite coaches only.` : "."}
                                    </div>
                                </div>
                            </div>

                            <div className={styles.trainerGrid}>
                                {rankedTrainers.map((t) => {
                                    const tLevel = getTrainerLevel(t);
                                    const active = t.id === trainerId;
                                    const spots = spotsLeft(t);
                                    const full = isCoaching && spots <= 0;
                                    return (
                                        <button
                                            key={t.id}
                                            type="button"
                                            aria-pressed={active}
                                            disabled={full}
                                            className={`${styles.trainerCard} ${active ? styles.trainerCardActive : ""}`}
                                            onClick={() => setTrainerId(t.id)}
                                        >
                                            <span className={styles.trainerPhoto}>
                                                <Image src={media[t.avatar]} alt={t.username} fill sizes="72px" />
                                            </span>
                                            <span className={styles.trainerMeta}>
                                                <span className={styles.trainerName}>
                                                    {t.username}
                                                    <span className={`${styles.levelBadge} ${styles[`level_${tLevel}`]}`}>
                                                        {TRAINER_LEVELS[tLevel].label}
                                                    </span>
                                                </span>
                                                <span className={styles.trainerSub}>★ {t.rating.toFixed(1)} · {t.subtitle} · {t.experience}</span>
                                                <span className={styles.trainerPrice}>
                                                    {fmt(packagePrice(pkg, tLevel))} for {pkg.title}
                                                </span>
                                                {isCoaching && (
                                                    <span className={full ? styles.spotsFull : styles.spots}>
                                                        {full ? "Fully booked this month" : `${spots} spot${spots === 1 ? "" : "s"} left this month`}
                                                    </span>
                                                )}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>

                        {/* STEP 3 — GOAL */}
                        <section className={base.block}>
                            <div className={base.blockHeader}>
                                <div className={base.blockKicker}>STEP 3</div>
                                <div>
                                    <div className={base.blockTitle}>Goal & experience</div>
                                    <div className={base.blockSub}>Your coach uses this to build the first plan.</div>
                                </div>
                            </div>

                            <div className={base.fieldTitle}>Main goal</div>
                            <div className={styles.goalGrid}>
                                {GOALS.map((g) => (
                                    <button
                                        key={g.id}
                                        type="button"
                                        aria-pressed={goal === g.id}
                                        className={`${base.goalCard} ${goal === g.id ? base.goalCardActive : ""}`}
                                        onClick={() => setGoal(g.id)}
                                    >
                                        <div className={base.goalMeta}>
                                            <div className={base.goalTitle}>{g.label}</div>
                                            <div className={base.goalSub}>{g.sub}</div>
                                        </div>
                                        <div className={base.goalCheck}><span className={goal === g.id ? base.selectOn : base.selectOff} /></div>
                                    </button>
                                ))}
                            </div>

                            <div className={base.splitRow}>
                                <div className={base.splitCol}>
                                    <div className={base.fieldTitle}>Experience level</div>
                                    <div className={base.segmentBig}>
                                        {EXPERIENCE.map((x) => (
                                            <button
                                                key={x.id}
                                                type="button"
                                                aria-pressed={experience === x.id}
                                                className={`${base.segmentBigBtn} ${experience === x.id ? base.segmentBigActive : ""}`}
                                                onClick={() => setExperience(x.id)}
                                            >
                                                {x.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className={base.splitCol}>
                                    <div className={base.fieldTitle}>Focus areas (optional)</div>
                                    <div className={base.chipRow}>
                                        {FOCUS_AREAS.map((x) => {
                                            const active = focusAreas.includes(x);
                                            return (
                                                <button
                                                    key={x}
                                                    type="button"
                                                    aria-pressed={active}
                                                    className={`${base.chipBig} ${active ? base.chipBigActive : ""}`}
                                                    onClick={() => setFocusAreas(active ? focusAreas.filter((a) => a !== x) : [...focusAreas, x])}
                                                >
                                                    {x}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            <div className={styles.fieldsRow}>
                                <label className={styles.field}>
                                    <span className={base.fieldTitle}>Current weight, kg</span>
                                    <input className={base.input} inputMode="decimal" type="number" min={30} max={300}
                                           value={currentWeight} onChange={(e) => setCurrentWeight(e.target.value)} placeholder="e.g. 82" />
                                </label>
                                <label className={styles.field}>
                                    <span className={base.fieldTitle}>Target weight, kg</span>
                                    <input className={base.input} inputMode="decimal" type="number" min={30} max={300}
                                           value={targetWeight} onChange={(e) => setTargetWeight(e.target.value)} placeholder="e.g. 74" />
                                </label>
                                <label className={styles.field}>
                                    <span className={base.fieldTitle}>Desired timeline</span>
                                    <select className={base.input} value={targetTimeline} onChange={(e) => setTargetTimeline(e.target.value)}>
                                        {TIMELINES.map((t) => <option key={t} value={t}>{t}</option>)}
                                    </select>
                                </label>
                            </div>
                        </section>

                        {/* STEP 4 — SCHEDULE */}
                        <section className={base.block}>
                            <div className={base.blockHeader}>
                                <div className={base.blockKicker}>STEP 4</div>
                                <div>
                                    <div className={base.blockTitle}>Schedule & setup</div>
                                    <div className={base.blockSub}>The package sets the program length; tell us how you can train.</div>
                                </div>
                            </div>

                            <div className={base.splitRow}>
                                <div className={base.splitCol}>
                                    <div className={base.fieldTitle}>Training days / week</div>
                                    <div className={base.segmentBig}>
                                        {["2", "3", "4", "5", "6"].map((d) => (
                                            <button key={d} type="button" aria-pressed={daysPerWeek === d}
                                                    className={`${base.segmentBigBtn} ${daysPerWeek === d ? base.segmentBigActive : ""}`}
                                                    onClick={() => setDaysPerWeek(d)}>
                                                {d} days
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className={base.splitCol}>
                                    <div className={base.fieldTitle}>Session duration</div>
                                    <div className={base.segmentBig}>
                                        {["30", "45", "60", "75", "90"].map((m) => (
                                            <button key={m} type="button" aria-pressed={sessionMinutes === m}
                                                    className={`${base.segmentBigBtn} ${sessionMinutes === m ? base.segmentBigActive : ""}`}
                                                    onClick={() => setSessionMinutes(m)}>
                                                {m} min
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className={base.fieldTitle}>Equipment</div>
                            <div className={base.equipmentGrid}>
                                {EQUIPMENT.map((e) => (
                                    <button key={e.id} type="button" aria-pressed={equipment === e.id}
                                            className={`${base.equipmentCard} ${equipment === e.id ? base.equipmentCardActive : ""}`}
                                            onClick={() => setEquipment(e.id)}>
                                        <div className={base.equipmentTitle}>{e.label}</div>
                                        <div className={base.equipmentSub}>{e.sub}</div>
                                        <div className={base.goalCheck}><span className={equipment === e.id ? base.selectOn : base.selectOff} /></div>
                                    </button>
                                ))}
                            </div>

                            <label className={styles.fieldBlock}>
                                <span className={base.fieldTitle}>Limitations / injuries (optional)</span>
                                <input className={base.input} value={limitations} maxLength={400}
                                       onChange={(e) => setLimitations(e.target.value)}
                                       placeholder="e.g. knee pain, no barbell, prefer low-impact cardio..." />
                            </label>
                            <label className={styles.fieldBlock}>
                                <span className={base.fieldTitle}>Anything else for your coach? (optional)</span>
                                <textarea className={`${base.input} ${styles.textarea}`} value={comment} maxLength={1000} rows={3}
                                          onChange={(e) => setComment(e.target.value)}
                                          placeholder="What you've tried before, your schedule, what motivates you…" />
                            </label>
                        </section>

                        {/* STEP 5 — ADD-ONS */}
                        <section className={base.block}>
                            <div className={base.blockHeader}>
                                <div className={base.blockKicker}>STEP 5</div>
                                <div>
                                    <div className={base.blockTitle}>Add-ons (optional)</div>
                                    <div className={base.blockSub}>Extra support on top of your package.</div>
                                </div>
                            </div>

                            <div className={base.extrasGridNew}>
                                {UPSELLS.map((u) => {
                                    const active = upsells.includes(u.id);
                                    const price = upsellPrice(u, quote.packagePrice - quote.renewalDiscount);
                                    return (
                                        <button key={u.id} type="button" aria-pressed={active}
                                                className={`${base.extraCardNew} ${active ? base.extraCardNewActive : ""}`}
                                                onClick={() => toggleUpsell(u.id)}>
                                            <div className={base.extraTopNew}>
                                                <div className={base.extraMeta}>
                                                    <div className={base.extraTitle}>{u.title}</div>
                                                    <div className={base.extraDesc}>{u.description}</div>
                                                </div>
                                            </div>
                                            <div className={base.extraBottomNew}>
                                                <div className={base.extraPrice}><span>+{fmt(price)}</span></div>
                                                <div className={base.goalCheck}><span className={active ? base.selectOn : base.selectOff} /></div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {upsells.includes("partner") && (
                                <div className={styles.fieldsRow}>
                                    <label className={styles.field}>
                                        <span className={base.fieldTitle}>Partner&apos;s name</span>
                                        <input className={base.input} value={partner.name} maxLength={80}
                                               onChange={(e) => setPartner({ ...partner, name: e.target.value })} />
                                    </label>
                                    <label className={styles.field}>
                                        <span className={base.fieldTitle}>Partner&apos;s email</span>
                                        <input className={base.input} type="email" value={partner.email} maxLength={120}
                                               onChange={(e) => setPartner({ ...partner, email: e.target.value })} />
                                    </label>
                                </div>
                            )}
                        </section>

                        {/* Summary for screens where the sidebar is hidden */}
                        <div className={styles.mobileSummary}>{renderSummary()}</div>
                    </div>

                    {/* SIDEBAR */}
                    <aside className={base.sidebar}>
                        {renderSummary()}
                    </aside>
                </div>

                <div className={base.mobileFooter}>
                    <div className={base.mobileCost}>
                        <span className={base.mobileCostNum}>{fmt(quote.total)}</span>
                    </div>
                    <button type="button" className={base.mobileCTA} onClick={handleContinue}>Continue to payment</button>
                </div>
            </div>
        </div>
    );

    function renderSummary() {
        return (
            <div className={base.summaryCard}>
                <div className={base.summaryTop}>
                    <div>
                        <div className={base.summaryLabel}>Total</div>
                        <div className={base.summaryCost}>
                            <span className={base.summaryCostNum}>{fmt(quote.total)}</span>
                        </div>
                        {isCoaching && <div className={styles.perMonth}>{fmt(quote.perMonth)}/month · {pkg.months} months</div>}
                        {quote.savings > 0 && <div className={styles.savings}>You save {fmt(quote.savings)} vs paying monthly</div>}
                        {installmentsAvailable(quote.total) && (
                            <div className={styles.perMonth}>or {INSTALLMENTS_COUNT} × {fmt(quote.total / INSTALLMENTS_COUNT)}</div>
                        )}
                    </div>
                </div>

                <button type="button" className={base.ctaButton} onClick={handleContinue}>Continue to payment</button>

                <div className={base.summaryDivider} />
                <div className={base.summaryList}>
                    {summaryRows.map((r) => (
                        <div key={r.k} className={base.summaryRow}>
                            <div className={base.summaryKey}>{r.k}</div>
                            <div className={base.summaryVal}>{r.v}</div>
                        </div>
                    ))}
                    <div className={base.summaryRow}>
                        <div className={base.summaryKey}>{pkg.title}</div>
                        <div className={base.summaryVal}>{fmt(quote.packagePrice)}</div>
                    </div>
                    {quote.renewalDiscount > 0 && (
                        <div className={base.summaryRow}>
                            <div className={base.summaryKey}>Renewal −10%</div>
                            <div className={base.summaryVal}>−{fmt(quote.renewalDiscount)}</div>
                        </div>
                    )}
                    {quote.upgradeCredit > 0 && (
                        <div className={base.summaryRow}>
                            <div className={base.summaryKey}>Credit for your plan</div>
                            <div className={base.summaryVal}>−{fmt(quote.upgradeCredit)}</div>
                        </div>
                    )}
                    {quote.upsells.map((u) => (
                        <div key={u.id} className={base.summaryRow}>
                            <div className={base.summaryKey}>{u.title}</div>
                            <div className={base.summaryVal}>+{fmt(u.price)}</div>
                        </div>
                    ))}
                </div>

                <div className={base.summaryDivider} />
                <div className={base.summarySectionTitle}>What&apos;s included</div>
                <ul className={base.summaryBullets}>
                    {pkg.features.map((f) => <li key={f}>{f}</li>)}
                </ul>

                {isCoaching && (
                    <>
                        <div className={base.summaryDivider} />
                        <div className={styles.guarantee}>
                            <strong>Results guarantee.</strong> Submit at least 80% of weekly check-ins and don&apos;t reach the agreed
                            progress — your coach works with you an extra month free.
                        </div>
                    </>
                )}

                <div className={base.summaryDivider} />
                <div className={base.muted} style={{ fontSize: "0.8rem", lineHeight: 1.4 }}>
                    {isCoaching
                        ? `Your coach will contact you within ${upsells.includes("rushStart") ? "6" : "24"} hours to book the onboarding call.`
                        : "Your coach prepares your plan within 24 hours. You'll get an email when it's ready to download."}
                </div>
            </div>
        );
    }
}
