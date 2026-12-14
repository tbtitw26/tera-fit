"use client";

import React from "react";
import { useSearchParams } from "next/navigation";
import ProfileHead from "@/components/features/profile-head/ProfileHead";
import BalanceCard from "@/components/features/balance-card/BalanceCard";
import Dashboard from "@/components/features/dashboard/Dashboard";
import MyProgramCard from "@/components/features/my-program/MyProgramCard";
import TopUpTiers from "@/components/features/top-up/TopUpTiers";
import { useEnrollments } from "@/components/features/my-program/useEnrollments";
import styles from "./Profile.module.scss";

const Profile = () => {
    const params = useSearchParams();
    const { enrollments, loading } = useEnrollments();

    return (
        <div className={styles.profilePage}>
            {params.get("welcome") && (
                <div className={styles.welcome} role="status">
                    Payment received — thank you! Your coach is preparing your plan; you&apos;ll get an email when it&apos;s ready.
                </div>
            )}

            <section className={styles.topSection}>
                <div className={styles.topGrid}>
                    <ProfileHead />
                    <BalanceCard />
                </div>
            </section>

            <MyProgramCard enrollments={enrollments} loading={loading} />

            <TopUpTiers />

            <section className={styles.dashboardSection}>
                <Dashboard enrollments={enrollments} />
            </section>
        </div>
    );
};

export default Profile;
