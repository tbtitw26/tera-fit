"use client";

import React from "react";
import Link from "next/link";
import { FiCheck, FiX } from "react-icons/fi";
import styles from "./PdfVsCoaching.module.scss";
import { getPackage, packagePrice, pricePerMonth, TRAINER_LEVELS, type CoachingPackage } from "@/data/coaching";
import { useFormatPrice } from "@/components/features/packages/useFormatPrice";

const pdf = getPackage("starter")!;
const coaching = getPackage("coaching3")!;

const ROWS: Array<{ label: string; has: (p: CoachingPackage) => boolean }> = [
    { label: "Training plan made by a coach", has: () => true },
    { label: "30-min onboarding call", has: (p) => p.limits.onboardingCall },
    {
        label: `Plan updates every ${coaching.limits.planRevisionWeeks ?? 4} weeks`,
        has: (p) => p.limits.planRevisionWeeks !== null,
    },
    { label: "Nutrition plan and macros", has: (p) => p.limits.nutrition },
    { label: "Weekly check-ins with feedback", has: (p) => p.limits.weeklyCheckins },
    {
        label: `Chat with your coach (replies within ${TRAINER_LEVELS.standard.chatReplyHours}h)`,
        has: (p) => p.limits.chat,
    },
    { label: "Someone who notices when you fall off", has: (p) => p.limits.weeklyCheckins && p.limits.chat },
];

export default function PdfVsCoaching() {
    const formatPrice = useFormatPrice();

    const columns = [
        {
            pkg: pdf,
            eyebrow: "One-time plan",
            note: "You get the plan. The rest is up to you.",
            price: formatPrice(packagePrice(pdf)),
            sub: pdf.termLabel,
            cta: "Get the PDF plan",
            featured: false,
        },
        {
            pkg: coaching,
            eyebrow: "Coaching",
            note: "A coach adjusts the plan as you go and keeps you on track.",
            price: formatPrice(packagePrice(coaching)),
            sub: `${formatPrice(pricePerMonth(coaching))}/month · ${coaching.termLabel}`,
            cta: `Start ${coaching.title}`,
            featured: true,
        },
    ];

    return (
        <section className={styles.section}>
            <div className={styles.header}>
                <span className={styles.eyebrow}>PDF vs coaching</span>
                <h2 className={styles.title}>A plan on paper, or a coach in your corner</h2>
                <p className={styles.description}>
                    A PDF gives you a starting point. Coaching adds the feedback, plan updates and accountability that
                    keep the plan working.
                </p>
            </div>

            <div className={styles.grid}>
                {columns.map((col) => (
                    <article key={col.pkg.id} className={`${styles.card} ${col.featured ? styles.featured : ""}`}>
                        <span className={styles.cardEyebrow}>{col.eyebrow}</span>
                        <h3 className={styles.cardTitle}>{col.pkg.title}</h3>
                        <p className={styles.cardNote}>{col.note}</p>

                        <div className={styles.priceRow}>
                            <span className={styles.price}>{col.price}</span>
                            <span className={styles.sub}>{col.sub}</span>
                        </div>

                        <ul className={styles.list}>
                            {ROWS.map((row) => {
                                const has = row.has(col.pkg);
                                return (
                                    <li key={row.label} className={has ? styles.yes : styles.no}>
                                        {has ? (
                                            <FiCheck className={styles.iconYes} aria-label="Included" />
                                        ) : (
                                            <FiX className={styles.iconNo} aria-label="Not included" />
                                        )}
                                        <span>{row.label}</span>
                                    </li>
                                );
                            })}
                        </ul>

                        <Link
                            href={`/dashboard?package=${col.pkg.id}&level=standard`}
                            className={`${styles.cta} ${col.featured ? styles.ctaPrimary : ""}`}
                        >
                            {col.cta}
                        </Link>
                    </article>
                ))}
            </div>
        </section>
    );
}
