"use client";

import React from "react";
import Image from "next/image";
import styles from "./Card.module.scss";
import ButtonUI from "@/components/ui/button/ButtonUI";
import { media } from "@/resources/media";
import Link from "next/link";
import { Expert } from "@/types/expert";
import { useCurrency } from "@/context/CurrencyContext";
import { TRAINER_LEVELS, coachingFromPrice, getTrainerLevel, spotsLeft } from "@/data/coaching";

type ExpertCardProps = {
    expert: Expert;
    onAction?: (expert: Expert) => void;
};

const ExpertCard: React.FC<ExpertCardProps> = ({ expert, onAction }) => {
    const { avatar, username, rating, subtitle, experience, education, specialties } = expert;
    const img = media[avatar];
    const { sign, convertFromBase } = useCurrency();
    const level = getTrainerLevel(expert);
    const fromPrice = Math.round(convertFromBase(coachingFromPrice(level)));
    const spots = expert.clientLimit != null ? spotsLeft(expert) : null;

    return (
        <div className={styles.card}>
            <div className={styles.imageWrapper}>
                {img && (
                    <Image src={img} alt={username} fill className={styles.image} />
                )}
                <span className={`${styles.levelBadge} ${styles[`level_${level}`]}`}>
                    {TRAINER_LEVELS[level].label}
                </span>
            </div>

            <div className={styles.content}>
                <div className={styles.header}>
                    <h3 className={styles.name}>{username}</h3>
                    <div className={styles.rating}>★ {rating.toFixed(1)}</div>
                </div>

                <p className={styles.subtitle}>{subtitle}</p>

                <div className={styles.meta}>
                    <span>{experience}</span>
                    <span>{education}</span>
                </div>

                <div className={styles.tags}>
                    {specialties.map((s) => (
                        <span key={s} className={styles.tag}>{s}</span>
                    ))}
                </div>

                <p className={styles.price}>
                    Coaching from <strong>{sign}{fromPrice}</strong>
                </p>

                {spots !== null && spots <= 3 && (
                    <p className={`${styles.spots} ${spots === 0 ? styles.spotsFull : ""}`}>
                        {spots === 0
                            ? "Fully booked this month"
                            : `Only ${spots} ${spots === 1 ? "spot" : "spots"} left this month`}
                    </p>
                )}

                <div className={styles.buttonWrap}>
                    <Link href={`/trainers/${expert.slug}`}>
                        <ButtonUI
                            variant="outlined"
                            size="sm"
                            fullWidth
                            text="Profile"
                            hoverEffect="shadow"
                            hoverColor="none"
                            onClick={() => onAction?.(expert)}
                        />
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default ExpertCard;