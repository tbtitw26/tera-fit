"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { FiCheck } from "react-icons/fi";
import styles from "./PackagesGrid.module.scss";
import {
    PACKAGES,
    TRAINER_LEVELS,
    INSTALLMENTS_COUNT,
    installmentsAvailable,
    packagePrice,
    packageSavings,
    pricePerMonth,
    type PackageId,
    type TrainerLevel,
} from "@/data/coaching";
import { useFormatPrice } from "./useFormatPrice";

interface PackagesGridProps {
    packageIds?: PackageId[];
    showLevelToggle?: boolean;
    initialLevel?: TrainerLevel;
}

const TOGGLE_LEVELS: TrainerLevel[] = ["standard", "senior", "elite"];

export default function PackagesGrid({
    packageIds,
    showLevelToggle = false,
    initialLevel = "standard",
}: PackagesGridProps) {
    const [level, setLevel] = useState<TrainerLevel>(initialLevel);
    const formatPrice = useFormatPrice();

    const packages = packageIds
        ? packageIds.map((id) => PACKAGES.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p)
        : PACKAGES;

    const colsClass = styles[`cols${Math.min(packages.length, 5)}`];

    return (
        <div className={styles.wrapper}>
            {showLevelToggle && (
                <div className={styles.toggleBlock}>
                    <div className={styles.toggle} role="radiogroup" aria-label="Coach level">
                        {TOGGLE_LEVELS.map((id) => {
                            const lvl = TRAINER_LEVELS[id];
                            const active = id === level;
                            return (
                                <button
                                    key={id}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    className={`${styles.toggleBtn} ${active ? styles.toggleActive : ""}`}
                                    onClick={() => setLevel(id)}
                                >
                                    {active && (
                                        <motion.span
                                            layoutId="levelToggleBg"
                                            className={styles.toggleBg}
                                            transition={{ type: "spring", stiffness: 400, damping: 35 }}
                                        />
                                    )}
                                    <span className={styles.toggleLabel}>
                                        {lvl.label}
                                        {lvl.multiplier !== 1 && (
                                            <span className={styles.toggleMult}>×{lvl.multiplier}</span>
                                        )}
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <p className={styles.toggleHint}>{TRAINER_LEVELS[level].explanation}</p>
                </div>
            )}

            <div className={`${styles.grid} ${colsClass}`}>
                {packages.map((pkg, i) => {
                    const effectiveLevel = pkg.fixedLevel ?? level;
                    const price = packagePrice(pkg, level);
                    const perMonth = pricePerMonth(pkg, level);
                    const savings = packageSavings(pkg, level);
                    const popular = pkg.label === "Most popular";
                    const isCoaching = pkg.type === "coaching";

                    return (
                        <motion.article
                            key={pkg.id}
                            className={`${styles.card} ${popular ? styles.popular : ""}`}
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.06 }}
                            viewport={{ once: true }}
                        >
                            {pkg.label && (
                                <span className={`${styles.badge} ${popular ? styles.badgePopular : ""}`}>
                                    {pkg.label}
                                </span>
                            )}

                            <header className={styles.header}>
                                <h3 className={styles.title}>{pkg.title}</h3>
                                <p className={styles.term}>{pkg.termLabel}</p>
                            </header>

                            <div className={styles.priceBlock}>
                                <motion.span
                                    key={`${pkg.id}-${price}`}
                                    className={styles.price}
                                    initial={{ opacity: 0, y: 6 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ duration: 0.2 }}
                                >
                                    {formatPrice(price)}
                                </motion.span>
                                <span className={styles.perMonth}>
                                    {isCoaching ? `${formatPrice(perMonth)}/month` : "One-time payment"}
                                </span>
                                {savings > 0 && (
                                    <span className={styles.savings}>Save {formatPrice(savings)} vs monthly</span>
                                )}
                                {pkg.fixedLevel && (
                                    <span className={styles.fixedLevel}>
                                        {TRAINER_LEVELS[pkg.fixedLevel].label} coaches only
                                    </span>
                                )}
                            </div>

                            <p className={styles.tagline}>{pkg.tagline}</p>

                            <ul className={styles.features}>
                                {pkg.features.map((f) => (
                                    <li key={f}>
                                        <FiCheck className={styles.check} aria-hidden />
                                        <span>{f}</span>
                                    </li>
                                ))}
                            </ul>

                            <div className={styles.footer}>
                                {installmentsAvailable(price) && (
                                    <p className={styles.installments}>
                                        Pay in {INSTALLMENTS_COUNT} installments of{" "}
                                        {formatPrice(Math.ceil(price / INSTALLMENTS_COUNT))}
                                    </p>
                                )}
                                <Link
                                    href={`/dashboard?package=${pkg.id}&level=${effectiveLevel}`}
                                    className={`${styles.cta} ${popular ? styles.ctaPrimary : ""}`}
                                >
                                    Choose plan
                                </Link>
                            </div>
                        </motion.article>
                    );
                })}
            </div>
        </div>
    );
}
