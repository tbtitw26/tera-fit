"use client";

import React from "react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { PiStarFill } from "react-icons/pi";
import styles from "./EliteTrainers.module.scss";
import { experts } from "@/data/experts";
import { media } from "@/resources/media";
import { coachingFromPrice, getTrainerLevel, TRAINER_LEVELS } from "@/data/coaching";
import { useFormatPrice } from "@/components/features/packages/useFormatPrice";

const ELITE_TRAINERS = experts
    .filter((e) => getTrainerLevel(e) === "elite")
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 3);

const handle = (username: string) => (username.startsWith("@") ? username : `@${username}`);

export default function EliteTrainers() {
    const formatPrice = useFormatPrice();
    const fromPrice = coachingFromPrice("elite");

    if (ELITE_TRAINERS.length === 0) return null;

    return (
        <section className={styles.section}>
            <div className={styles.header}>
                <span className={styles.eyebrow}>Elite coaches</span>
                <h2 className={styles.title}>Train with our most experienced coaches</h2>
                <p className={styles.description}>{TRAINER_LEVELS.elite.explanation}</p>
            </div>

            <div className={styles.grid}>
                {ELITE_TRAINERS.map((expert, i) => (
                    <motion.article
                        key={expert.id}
                        className={styles.card}
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.08 }}
                        viewport={{ once: true }}
                    >
                        <div className={styles.photo}>
                            <Image
                                src={media[expert.avatar] as StaticImageData}
                                alt={`Coach ${handle(expert.username)}`}
                                fill
                                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
                                className={styles.img}
                            />
                            <span className={styles.badge}>{TRAINER_LEVELS.elite.label}</span>
                        </div>

                        <div className={styles.body}>
                            <div className={styles.row}>
                                <h3 className={styles.name}>{handle(expert.username)}</h3>
                                <span className={styles.rating}>
                                    <PiStarFill aria-hidden /> {expert.rating.toFixed(1)}
                                </span>
                            </div>
                            <p className={styles.specialty}>{expert.subtitle}</p>
                            <p className={styles.years}>{expert.experience.toLowerCase()} of coaching</p>

                            <p className={styles.price}>
                                Coaching from <strong>{formatPrice(fromPrice)}</strong>
                            </p>

                            <Link
                                href={`/dashboard?package=coaching3&trainer=${expert.id}`}
                                className={styles.cta}
                            >
                                Train with {handle(expert.username)}
                            </Link>
                            <Link href={`/trainers/${expert.slug}`} className={styles.profileLink}>
                                View profile
                            </Link>
                        </div>
                    </motion.article>
                ))}
            </div>
        </section>
    );
}
