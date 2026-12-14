"use client";

import { useMemo, useState } from "react";
import ExpertCard from "@/components/extra/experts/expert-card/Card";
import { experts } from "@/data/experts";
import ExpertsFilterBar from "@/components/extra/experts/expert-filter-bar/ExpertFilterBar";
import HeroSection from "@/components/constructor/hero/Hero";
import { LEVEL_ORDER, getTrainerLevel } from "@/data/coaching";
import styles from "./TrainersPage.module.scss";

export default function Page() {
    const [search, setSearch] = useState("");
    const [specialty, setSpecialty] = useState("");
    const [level, setLevel] = useState("");
    const [rating, setRating] = useState("");

    const specialties = useMemo(() => {
        return Array.from(new Set(experts.flatMap((e) => e.specialties))).sort();
    }, []);

    const filteredExperts = useMemo(() => {
        const q = search.toLowerCase();
        return experts
            .filter((e) => {
                const byName =
                    e.username.toLowerCase().includes(q) ||
                    e.specialties.some((s) => s.toLowerCase().includes(q));

                const bySpecialty = !specialty || e.specialties.includes(specialty);

                const byLevel = !level || getTrainerLevel(e) === level;

                const byRating =
                    !rating ||
                    (rating === "4.5" && e.rating >= 4.5) ||
                    (rating === "4.0" && e.rating >= 4.0);

                return byName && bySpecialty && byLevel && byRating;
            })
            .sort((a, b) => {
                const l = LEVEL_ORDER.indexOf(getTrainerLevel(a)) - LEVEL_ORDER.indexOf(getTrainerLevel(b));
                if (l) return l;
                return b.rating - a.rating;
            });
    }, [search, specialty, level, rating]);

    return (
        <>
            <HeroSection
                title={
                    <>
                        Find your <span>coach</span> and train with a plan that adapts to you
                    </>
                }
                description="Every coach works with you for months, not just one PDF: weekly check-ins, plan reviews and chat. Standard coaches are certified pros, Senior coaches bring 10+ years and a 4.7+ rating, Elite coaches have 15+ years or work with pro athletes."
                image="image7"
            />

            <div className={styles.wrapper}>
                <div className={styles.sidebar}>
                    <ExpertsFilterBar
                        search={search}
                        onSearchChange={setSearch}
                        specialty={specialty}
                        onSpecialtyChange={setSpecialty}
                        level={level}
                        onLevelChange={setLevel}
                        rating={rating}
                        onRatingChange={setRating}
                        specialties={specialties}
                    />
                </div>

                <div className={styles.content}>
                    {filteredExperts.length > 0 ? (
                        <div className={styles.grid}>
                            {filteredExperts.map((expert) => (
                                <ExpertCard key={expert.id} expert={expert} />
                            ))}
                        </div>
                    ) : (
                        <p className={styles.empty}>No coaches match these filters. Try clearing one.</p>
                    )}
                </div>
            </div>
        </>
    );
}
