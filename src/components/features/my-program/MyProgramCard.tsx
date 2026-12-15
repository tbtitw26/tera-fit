"use client";

import Link from "next/link";
import styles from "./MyProgramCard.module.scss";
import { EnrollmentUI, fmtDate, fmtDateTime, STATUS_LABEL } from "./useEnrollments";
import { useFormatPrice } from "@/components/features/packages/useFormatPrice";
import {
    getPackage,
    packagePrice,
    RENEWAL_DISCOUNT,
    RENEWAL_WINDOW_DAYS,
    UPGRADE_WINDOW_DAYS,
} from "@/data/coaching";

const DAY = 24 * 60 * 60 * 1000;

/** "My program" block on the profile, with the renewal and upgrade offers. */
export default function MyProgramCard({ enrollments, loading }: { enrollments: EnrollmentUI[]; loading: boolean }) {
    const fmt = useFormatPrice();
    if (loading) return null;

    const coaching = enrollments.find((e) => e.packageType === "coaching" && (e.status === "active" || e.status === "paused"));
    const upgradable = enrollments.find(
        (e) => e.packageType === "one_time" && !e.upgradedToId && Date.now() - new Date(e.createdAt).getTime() <= UPGRADE_WINDOW_DAYS * DAY
    );
    const coaching3 = getPackage("coaching3")!;

    if (!coaching && !upgradable) {
        return (
            <section className={styles.card}>
                <p className={styles.kicker}>MY PROGRAM</p>
                <h3 className={styles.title}>No active program yet</h3>
                <p className={styles.muted}>Start a coaching package to get a coach, plan updates every 4 weeks and weekly check-ins.</p>
                <div className={styles.actions}>
                    <Link href="/pricing" className={styles.primary}>See packages</Link>
                    <Link href="/get-started" className={styles.secondary}>Take the 2-min quiz</Link>
                </div>
            </section>
        );
    }

    return (
        <>
            {coaching && <CoachingBlock e={coaching} fmt={fmt} />}

            {upgradable && (() => {
                const credit = upgradable.pricing?.packagePrice || 0;
                const fullPrice = packagePrice(coaching3, upgradable.trainerLevel);
                const daysLeft = Math.max(0, Math.ceil(UPGRADE_WINDOW_DAYS - (Date.now() - new Date(upgradable.createdAt).getTime()) / DAY));
                return (
                    <section className={`${styles.card} ${styles.offer}`}>
                        <p className={styles.kicker}>UPGRADE OFFER · {daysLeft} DAYS LEFT</p>
                        <h3 className={styles.title}>Turn your {upgradable.packageTitle} into Coaching 3</h3>
                        <p className={styles.muted}>
                            Get weekly check-ins, chat with {upgradable.trainerName}, plan updates every 4 weeks and nutrition.
                            We credit the {fmt(credit)} you paid: Coaching 3 costs you {fmt(Math.max(0, fullPrice - credit))} instead of {fmt(fullPrice)}.
                        </p>
                        <div className={styles.actions}>
                            <Link
                                href={`/dashboard?package=coaching3&trainer=${upgradable.trainerId}&upgrade=${upgradable._id}`}
                                className={styles.primary}
                            >
                                Upgrade to Coaching 3
                            </Link>
                        </div>
                    </section>
                );
            })()}
        </>
    );
}

function CoachingBlock({ e, fmt }: { e: EnrollmentUI; fmt: (eur: number) => string }) {
    const pkg = getPackage(e.packageId);
    const daysLeft = Math.ceil((new Date(e.endDate).getTime() - Date.now()) / DAY);
    const showRenewal = e.status === "active" && daysLeft <= RENEWAL_WINDOW_DAYS && pkg;
    const nextCall = e.nextCallAt && new Date(e.nextCallAt).getTime() > Date.now() ? e.nextCallAt : undefined;

    return (
        <section className={styles.card}>
            <div className={styles.head}>
                <p className={styles.kicker}>MY PROGRAM</p>
                <span className={`${styles.status} ${styles[`status_${e.status}`]}`}>{STATUS_LABEL[e.status]}</span>
            </div>
            <h3 className={styles.title}>{e.packageTitle} with {e.trainerName}</h3>

            <dl className={styles.grid}>
                <div><dt>Start</dt><dd>{fmtDate(e.startDate)}</dd></div>
                <div><dt>End</dt><dd>{fmtDate(e.endDate)}</dd></div>
                <div><dt>Next plan update</dt><dd>{fmtDate(e.nextRevisionAt)}</dd></div>
                <div><dt>Next call</dt><dd>{nextCall ? fmtDateTime(nextCall) : e.callsRemaining + e.extraCallsRemaining > 0 ? "Not booked" : "—"}</dd></div>
            </dl>

            <div className={styles.actions}>
                <Link href="/my-program" className={styles.primary}>Open coaching cabinet</Link>
                {e.callsRemaining + e.extraCallsRemaining > 0 && !nextCall && (
                    <Link href="/my-program?tab=calls" className={styles.secondary}>Book a call</Link>
                )}
            </div>

            {showRenewal && pkg && (
                <div className={styles.renewal}>
                    <strong>Your package ends in {Math.max(0, daysLeft)} days.</strong> Continue with {e.trainerName}: {pkg.title} for{" "}
                    {fmt(Math.round(packagePrice(pkg, e.trainerLevel) * (1 - RENEWAL_DISCOUNT)))}{" "}
                    <s>{fmt(packagePrice(pkg, e.trainerLevel))}</s> — 10% off for current clients.
                    <Link href={`/dashboard?package=${pkg.id}&trainer=${e.trainerId}&renew=${e._id}`} className={styles.primary}>
                        Renew with 10% off
                    </Link>
                </div>
            )}
        </section>
    );
}
