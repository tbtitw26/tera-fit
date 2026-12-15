"use client";

import { useCallback, useEffect, useState } from "react";

export type EnrollmentUI = {
    _id: string;
    packageId: string;
    packageTitle: string;
    packageType: "one_time" | "coaching";
    trainerId: string;
    trainerName: string;
    trainerLevel: "standard" | "senior" | "elite";
    startDate: string;
    endDate: string;
    status: "active" | "paused" | "completed" | "cancelled";
    callsRemaining: number;
    extraCallsRemaining: number;
    videoReviewsRemaining: number;
    pauses: Array<{ from: string; to?: string; reason?: string }>;
    nextRevisionAt?: string;
    nextCallAt?: string;
    upsells: Array<{ id: string; title: string; price: number }>;
    planOrderIds: string[];
    upgradedToId?: string;
    pricing?: { packagePrice?: number; total?: number; paidByCard?: number; paidFromBalance?: number; currency?: string };
    createdAt: string;
};

export function useEnrollments(enabled = true) {
    const [enrollments, setEnrollments] = useState<EnrollmentUI[]>([]);
    const [loading, setLoading] = useState(enabled);

    const refresh = useCallback(async () => {
        try {
            const res = await fetch("/api/coaching/enrollments", { credentials: "include", cache: "no-store" });
            const data = res.ok ? await res.json() : { enrollments: [] };
            setEnrollments(data.enrollments || []);
        } catch {
            setEnrollments([]);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (enabled) void refresh();
    }, [enabled, refresh]);

    return { enrollments, loading, refresh, setEnrollments };
}

export const STATUS_LABEL: Record<EnrollmentUI["status"], string> = {
    active: "Active",
    paused: "Paused",
    completed: "Completed",
    cancelled: "Cancelled",
};

export const fmtDate = (d?: string) =>
    d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const fmtDateTime = (d?: string) =>
    d
        ? new Date(d).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
        : "—";
