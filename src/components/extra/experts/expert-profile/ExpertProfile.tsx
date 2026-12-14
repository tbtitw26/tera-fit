"use client";

import Image from "next/image";
import { Expert } from "@/types/expert";
import { media } from "@/resources/media";
import Link from "next/link";
import { useCurrency } from "@/context/CurrencyContext";
import {
    PACKAGES,
    TRAINER_LEVELS,
    DEFAULT_PACKAGE_ID,
    getTrainerLevel,
    packagePrice,
    pricePerMonth,
    spotsLeft,
    trainerFitsPackage,
} from "@/data/coaching";
import styles from "./ExpertProfile.module.scss";

type Props = {
    expert: Expert;
};

export default function ExpertProfile({ expert }: Props) {
    const img = media[expert.avatar];
    const { sign, convertFromBase } = useCurrency();
    const money = (eur: number) => `${sign}${Math.round(convertFromBase(eur)).toLocaleString("en-US")}`;

    const level = getTrainerLevel(expert);
    const levelInfo = TRAINER_LEVELS[level];
    const spots = expert.clientLimit != null ? spotsLeft(expert) : null;
    const fullyBooked = spots === 0;

    const startHref = (pkgId: string) => `/dashboard?package=${pkgId}&trainer=${encodeURIComponent(expert.id)}`;

    const packages = PACKAGES.filter((p) => p.type === "coaching" && trainerFitsPackage(p, level));
    // Show a one-time option too when there is room (3–4 cards in total).
    const programs = packages.length < 4
        ? [...packages, ...PACKAGES.filter((p) => p.id === "program12")]
        : packages;

    return (
        <section className={styles.profile}>
            <div className={styles.container}>
                <header className={styles.header}>
                    <div className={styles.headerMain}>
                        <p className={styles.kicker}>Coach profile</p>
                        <h1 className={styles.title}>{expert.username}</h1>
                        <p className={styles.subtitle}>{expert.subtitle}</p>
                        <p className={styles.bio}>{expert.bio}</p>

                        <div className={styles.pills}>
                            <span className={`${styles.levelBadge} ${styles[`level_${level}`]}`}>
                                {levelInfo.label} coach
                            </span>
                            {expert.categories.map((c) => (
                                <span key={c} className={styles.pill}>{c}</span>
                            ))}
                        </div>

                        <div className={styles.headerActions}>
                            <Link href={startHref(DEFAULT_PACKAGE_ID)} className={styles.ctaPrimary}>
                                Start with {expert.username}
                            </Link>
                            <a href="#programs" className={styles.ctaSecondary}>
                                See programs
                            </a>
                        </div>

                        {spots !== null && (
                            <p className={`${styles.spotsNote} ${fullyBooked ? styles.spotsFull : ""}`}>
                                {fullyBooked
                                    ? "Fully booked this month — join the waitlist and we'll let you know when a spot opens."
                                    : `${spots} ${spots === 1 ? "spot" : "spots"} left this month`}
                            </p>
                        )}
                    </div>

                    <div className={styles.headerMedia}>
                        <div className={styles.avatarWrap}>
                            <Image
                                src={img}
                                alt={expert.username}
                                fill
                                priority
                                className={styles.avatar}
                            />
                        </div>
                    </div>
                </header>

                <div className={styles.layout}>
                    {/* LEFT: STICKY META */}
                    <aside className={styles.sidebar}>
                        <div className={styles.card}>
                            <h2 className={styles.cardTitle}>Overview</h2>

                            <dl className={styles.meta}>
                                <div className={styles.metaRow}>
                                    <dt>Rating</dt>
                                    <dd>{expert.rating.toFixed(1)}/5</dd>
                                </div>
                                <div className={styles.metaRow}>
                                    <dt>Experience</dt>
                                    <dd>{expert.experience}</dd>
                                </div>
                                <div className={styles.metaRow}>
                                    <dt>Education</dt>
                                    <dd>{expert.education}</dd>
                                </div>
                                <div className={styles.metaRow}>
                                    <dt>Completed programs</dt>
                                    <dd>{expert.itemsCount}</dd>
                                </div>
                                {expert.activeClients != null && (
                                    <div className={styles.metaRow}>
                                        <dt>Active clients</dt>
                                        <dd>{expert.activeClients}</dd>
                                    </div>
                                )}
                                {spots !== null && (
                                    <div className={styles.metaRow}>
                                        <dt>Free spots</dt>
                                        <dd className={fullyBooked ? styles.spotsFull : undefined}>
                                            {fullyBooked ? "Fully booked" : `${spots} this month`}
                                        </dd>
                                    </div>
                                )}
                            </dl>

                            <div className={styles.divider} />

                            <h3 className={styles.sectionTitle}>Coach level</h3>
                            <div className={styles.levelInfo}>
                                <span className={`${styles.levelBadge} ${styles[`level_${level}`]}`}>
                                    {levelInfo.label}
                                </span>
                                <p className={styles.levelText}>{levelInfo.explanation}</p>
                            </div>

                            <div className={styles.divider} />

                            <h3 className={styles.sectionTitle}>Specialties</h3>
                            <div className={styles.tags}>
                                {expert.specialties.map((s) => (
                                    <span key={s} className={styles.tag}>{s}</span>
                                ))}
                            </div>
                        </div>
                    </aside>

                    {/* RIGHT: DETAILS */}
                    <main className={styles.content}>
                        <section className={styles.block}>
                            <h2 className={styles.blockTitle}>{expert.profile.headline}</h2>
                        </section>

                        <section id="programs" className={`${styles.block} ${styles.programs}`}>
                            <h3 className={styles.sectionTitle}>Programs with {expert.username}</h3>
                            <p className={styles.programsLead}>
                                Prices for a {levelInfo.label} coach, VAT included.
                                {fullyBooked && " This coach is fully booked this month: order now to join the waitlist."}
                            </p>

                            <div className={styles.packageGrid}>
                                {programs.map((pkg) => {
                                    const price = packagePrice(pkg, level);
                                    return (
                                        <article
                                            key={pkg.id}
                                            className={`${styles.package} ${pkg.id === DEFAULT_PACKAGE_ID ? styles.packageFeatured : ""}`}
                                        >
                                            {pkg.label && <span className={styles.packageLabel}>{pkg.label}</span>}
                                            <h4 className={styles.packageTitle}>{pkg.title}</h4>
                                            <p className={styles.packageTerm}>{pkg.termLabel}</p>

                                            <p className={styles.packagePrice}>{money(price)}</p>
                                            <p className={styles.packagePerMonth}>
                                                {pkg.type === "coaching"
                                                    ? `${money(pricePerMonth(pkg, level))} / month`
                                                    : "One-time payment"}
                                            </p>

                                            <ul className={styles.packageFeatures}>
                                                {pkg.features.slice(0, 4).map((f) => (
                                                    <li key={f}>{f}</li>
                                                ))}
                                            </ul>

                                            <Link href={startHref(pkg.id)} className={styles.packageCta}>
                                                Start with {expert.username}
                                            </Link>
                                        </article>
                                    );
                                })}
                            </div>
                        </section>

                        <section className={styles.block}>
                            <h3 className={styles.sectionTitle}>About</h3>
                            <div className={styles.prose}>
                                {expert.profile.about.map((text, i) => (
                                    <p key={i}>{text}</p>
                                ))}
                            </div>
                        </section>

                        <section className={styles.block}>
                            <h3 className={styles.sectionTitle}>Philosophy</h3>
                            <blockquote className={styles.quote}>{expert.profile.philosophy}</blockquote>
                        </section>

                        <section className={styles.block}>
                            <h3 className={styles.sectionTitle}>Achievements</h3>
                            <ul className={styles.list}>
                                {expert.profile.achievements.map((a, i) => (
                                    <li key={i}>{a}</li>
                                ))}
                            </ul>
                        </section>
                    </main>
                </div>
            </div>
        </section>
    );
}