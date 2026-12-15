"use client";

import React from "react";
import { FiCheck, FiMinus } from "react-icons/fi";
import styles from "./PackageComparison.module.scss";
import { PACKAGES, TRAINER_LEVELS, packagePrice, type CoachingPackage } from "@/data/coaching";
import { useFormatPrice } from "./useFormatPrice";

type Cell = boolean | string;

const ROWS: Array<{ label: string; value: (pkg: CoachingPackage) => Cell }> = [
    {
        label: "Training plan",
        value: (p) => (p.type === "coaching" ? "Personal, coach-led" : "PDF, one-time"),
    },
    {
        label: "Plan revisions",
        value: (p) => (p.limits.planRevisionWeeks ? `Every ${p.limits.planRevisionWeeks} weeks` : false),
    },
    { label: "Nutrition plan", value: (p) => p.limits.nutrition },
    { label: "Weekly check-ins", value: (p) => p.limits.weeklyCheckins },
    {
        label: "Chat with coach",
        value: (p) => {
            if (!p.limits.chat) return false;
            const hours = p.limits.priorityChat ? TRAINER_LEVELS.elite.chatReplyHours : TRAINER_LEVELS.standard.chatReplyHours;
            return p.limits.priorityChat ? `Priority, ${hours}h reply` : `${hours}h reply`;
        },
    },
    {
        label: "Video calls",
        value: (p) => {
            const { onboardingCall, callsPerMonth } = p.limits;
            if (!onboardingCall && !callsPerMonth) return false;
            const recurring = callsPerMonth === 1 ? "monthly" : callsPerMonth > 1 ? `${callsPerMonth}× a month` : "";
            if (onboardingCall && recurring) return `Onboarding + ${recurring}`;
            if (onboardingCall) return "Onboarding call";
            return recurring.charAt(0).toUpperCase() + recurring.slice(1);
        },
    },
    {
        label: "Technique video reviews",
        value: (p) => (p.limits.videoReviewsPerMonth ? `Up to ${p.limits.videoReviewsPerMonth}/month` : false),
    },
    { label: "Joint-friendly swaps", value: (p) => p.limits.jointSwaps },
];

function renderCell(value: Cell) {
    if (value === true) return <FiCheck className={styles.yes} aria-label="Included" />;
    if (value === false) return <FiMinus className={styles.no} aria-label="Not included" />;
    return <span className={styles.text}>{value}</span>;
}

export default function PackageComparison() {
    const formatPrice = useFormatPrice();

    return (
        <section className={styles.section}>
            <div className={styles.header}>
                <span className={styles.eyebrow}>Compare plans</span>
                <h2 className={styles.title}>What each plan includes</h2>
                <p className={styles.description}>
                    Prices shown for a Standard coach. Senior and Elite coaches cost more, the features stay the same.
                </p>
            </div>

            <div className={styles.scroller} tabIndex={0} aria-label="Plan comparison table, scrolls horizontally">
                <table className={styles.table}>
                    <thead>
                        <tr>
                            <th scope="col" className={styles.corner}>
                                <span className={styles.srOnly}>Feature</span>
                            </th>
                            {PACKAGES.map((pkg) => (
                                <th
                                    key={pkg.id}
                                    scope="col"
                                    className={pkg.label === "Most popular" ? styles.highlight : undefined}
                                >
                                    <span className={styles.pkgTitle}>{pkg.title}</span>
                                    <span className={styles.pkgPrice}>
                                        {pkg.fixedLevel ? "" : "from "}
                                        {formatPrice(packagePrice(pkg))}
                                    </span>
                                    <span className={styles.pkgTerm}>{pkg.termLabel}</span>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {ROWS.map((row) => (
                            <tr key={row.label}>
                                <th scope="row">{row.label}</th>
                                {PACKAGES.map((pkg) => (
                                    <td
                                        key={pkg.id}
                                        className={pkg.label === "Most popular" ? styles.highlight : undefined}
                                    >
                                        {renderCell(row.value(pkg))}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            <p className={styles.footnote}>
                Elite coaches reply within {TRAINER_LEVELS.elite.chatReplyHours}h on every coaching plan.
            </p>
        </section>
    );
}
