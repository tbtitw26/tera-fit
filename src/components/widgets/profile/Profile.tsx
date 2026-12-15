"use client";

import React, { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import ProfileHead from "@/components/features/profile-head/ProfileHead";
import BalanceCard from "@/components/features/balance-card/BalanceCard";
import Dashboard from "@/components/features/dashboard/Dashboard";
import MyProgramCard from "@/components/features/my-program/MyProgramCard";
import TopUpTiers from "@/components/features/top-up/TopUpTiers";
import { useEnrollments } from "@/components/features/my-program/useEnrollments";
import { useAllOrders } from "@/context/AllOrdersContext";
import styles from "./Profile.module.scss";

const Profile = () => {
    const params = useSearchParams();
    const { enrollments, loading, refresh } = useEnrollments();
    const { refreshOrders } = useAllOrders();

    // The orders list is loaded once per page load; reload it when the profile opens
    // (e.g. right after checkout or sign-in, which are client-side navigations).
    useEffect(() => {
        void refreshOrders();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // A plan order is created a minute or two after payment: poll until it shows up.
    const waitingForPlan = enrollments.some(
        (e) => e.status !== "cancelled" && (e.planOrderIds?.length ?? 0) === 0 &&
            Date.now() - new Date(e.createdAt).getTime() < 30 * 60 * 1000
    );
    useEffect(() => {
        if (!waitingForPlan) return;
        const id = setInterval(() => {
            void refresh();
            void refreshOrders();
        }, 15000);
        return () => clearInterval(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [waitingForPlan]);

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
