"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCheckoutStore } from "@/utils/store";
import { clearOrderDraft } from "@/data/orderDraft";
import styles from "@/components/widgets/checkout/Checkout.module.scss";

type PaymentStatusResponse = {
    referenceId: string;
    paymentId?: string;
    orderKind?: "topup" | "coaching";
    state:
        | "CHECKOUT"
        | "PENDING"
        | "AUTHORIZED"
        | "CANCELLED"
        | "DECLINED"
        | "COMPLETED"
        | "AWAITING_APPROVAL";
    credited: boolean;
    amount: number;
    currency: string;
    tokens: number;
    planTitle: string;
    redirectAfterSuccess?: string;
    errorCode?: string;
    errorMessage?: string;
    message?: string;
};

const POLL_INTERVAL_MS = 2500;
const MAX_POLL_ATTEMPTS = 12;

function CheckoutResultContent() {
    const searchParams = useSearchParams();
    const referenceId = searchParams.get("referenceId");
    const { clearPlan } = useCheckoutStore();

    const [statusData, setStatusData] = useState<PaymentStatusResponse | null>(null);
    const [programOrderStatus, setProgramOrderStatus] = useState<"idle" | "creating" | "created" | "failed">("idle");
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const programOrderStartedRef = useRef(false);

    const finalizePendingProgramOrder = useCallback(async () => {
        if (programOrderStartedRef.current) return;
        const pendingRaw = localStorage.getItem("pendingProgramOrder");
        if (!pendingRaw) return;

        programOrderStartedRef.current = true;
        localStorage.removeItem("pendingProgramOrder");
        setProgramOrderStatus("creating");

        try {
            const res = await fetch("/api/universal/create-order", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: pendingRaw,
            });
            if (!res.ok) {
                throw new Error("Order creation failed");
            }
            setProgramOrderStatus("created");
        } catch {
            setProgramOrderStatus("failed");
        }
    }, []);

    const fetchStatus = useCallback(async () => {
        if (!referenceId) {
            setError("Missing payment reference.");
            setLoading(false);
            return null;
        }

        try {
            const res = await fetch(
                `/api/payments/pspy/status?referenceId=${encodeURIComponent(referenceId)}`,
                { cache: "no-store" }
            );
            const data = (await res.json()) as PaymentStatusResponse;

            if (!res.ok) {
                throw new Error(data?.message || "Failed to verify payment status.");
            }

            setStatusData(data);
            setError(null);

            if (data.state === "COMPLETED") {
                if (data.orderKind === "coaching") {
                    clearOrderDraft();
                    localStorage.removeItem("terafit_quiz");
                } else {
                    localStorage.removeItem("selectedPlan");
                    clearPlan();
                    void finalizePendingProgramOrder();
                }
            }

            return data;
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : "Failed to verify payment status.";
            setError(message);
            return null;
        } finally {
            setLoading(false);
        }
    }, [referenceId, clearPlan, finalizePendingProgramOrder]);

    useEffect(() => {
        let active = true;
        let attempts = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;

        const poll = async () => {
            const data = await fetchStatus();
            if (!active || !data) return;

            const isPending =
                data.state === "CHECKOUT" ||
                data.state === "PENDING" ||
                data.state === "AWAITING_APPROVAL";

            if (isPending && attempts < MAX_POLL_ATTEMPTS) {
                attempts += 1;
                timer = setTimeout(poll, POLL_INTERVAL_MS);
            }
        };

        poll();

        return () => {
            active = false;
            if (timer) clearTimeout(timer);
        };
    }, [fetchStatus]);

    const state = statusData?.state;

    return (
        <div className={styles.checkout}>
            <div className={styles.header}>
                <h1>Payment Status</h1>
                <p>{referenceId ? `Ref: ${referenceId}` : "Checkout Result"}</p>
            </div>

            <div className={styles.main} style={{ justifyContent: "center" }}>
                <div className={styles.summary} style={{ maxWidth: "560px", width: "100%" }}>
                    {loading && !statusData ? (
                        <div>
                            <h2>Verifying payment...</h2>
                            <p>Please wait while we confirm your transaction with the payment gateway.</p>
                        </div>
                    ) : error ? (
                        <div>
                            <h2>Unable to verify payment</h2>
                            <p style={{ margin: "12px 0 20px" }}>{error}</p>
                            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                                <button
                                    type="button"
                                    className={styles.payButton}
                                    onClick={() => {
                                        setLoading(true);
                                        fetchStatus();
                                    }}
                                >
                                    Retry Check
                                </button>
                                <Link href="/checkout" className={styles.payButton} style={{ textAlign: "center", textDecoration: "none" }}>
                                    Back to Checkout
                                </Link>
                            </div>
                        </div>
                    ) : state === "COMPLETED" ? (
                        <div>
                            <h2>Payment Successful</h2>
                            {statusData?.orderKind === "coaching" ? (
                                <p style={{ margin: "12px 0" }}>
                                    Your payment for <strong>{statusData?.planTitle}</strong> has been completed
                                    and your coaching enrollment is now active!
                                </p>
                            ) : (
                                <p style={{ margin: "12px 0" }}>
                                    Your payment for <strong>{statusData?.planTitle}</strong> has been completed
                                    and <strong>{statusData?.tokens} tokens</strong> have been added to your balance.
                                </p>
                            )}
                            {programOrderStatus === "creating" && (
                                <p style={{ margin: "8px 0" }}>
                                    Submitting your training program order...
                                </p>
                            )}
                            {programOrderStatus === "created" && (
                                <p style={{ margin: "8px 0" }}>
                                    Your training program order has been placed and is now available in your profile!
                                </p>
                            )}
                            {programOrderStatus === "failed" && (
                                <p style={{ margin: "8px 0" }}>
                                    Your tokens were added to your balance, but we could not submit the program order automatically. You can place it from the Plans page.
                                </p>
                            )}
                            <div className={styles.line} />
                            <div className={styles.itemRow}>
                                <p>Amount Paid</p>
                                <span>
                                    {statusData?.amount.toFixed(2)} {statusData?.currency}
                                </span>
                            </div>
                            <div className={styles.itemRow}>
                                <p>Status</p>
                                <span>{statusData?.state}</span>
                            </div>
                            <div style={{ display: "flex", gap: "12px", marginTop: "24px", flexWrap: "wrap" }}>
                                {statusData?.orderKind === "coaching" ? (
                                    <a
                                        href={statusData.redirectAfterSuccess || "/my-program?welcome=1"}
                                        className={styles.payButton}
                                        style={{ textAlign: "center", textDecoration: "none" }}
                                    >
                                        Continue to Program
                                    </a>
                                ) : (
                                    <>
                                        <Link href="/profile" className={styles.payButton} style={{ textAlign: "center", textDecoration: "none" }}>
                                            Go to Profile
                                        </Link>
                                        <Link href="/dashboard" className={styles.payButton} style={{ textAlign: "center", textDecoration: "none" }}>
                                            Go to Dashboard
                                        </Link>
                                    </>
                                )}
                            </div>
                        </div>
                    ) : state === "DECLINED" || state === "CANCELLED" ? (
                        <div>
                            <h2>{state === "CANCELLED" ? "Payment Cancelled" : "Payment Declined"}</h2>
                            <p style={{ margin: "12px 0 20px" }}>
                                {statusData?.errorMessage ||
                                    "Your payment was not completed. No funds were added to your balance."}
                            </p>
                            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                                <Link
                                    href={statusData?.orderKind === "coaching" ? "/checkout/coaching" : "/checkout"}
                                    className={styles.payButton}
                                    style={{ textAlign: "center", textDecoration: "none" }}
                                >
                                    Try Again
                                </Link>
                                <Link href="/pricing" className={styles.payButton} style={{ textAlign: "center", textDecoration: "none" }}>
                                    Back to Pricing
                                </Link>
                            </div>
                        </div>
                    ) : (
                        <div>
                            <h2>Payment {state === "AUTHORIZED" ? "Authorized" : "Pending"}</h2>
                            <p style={{ margin: "12px 0 20px" }}>
                                Your payment is currently being processed ({state}). Your balance will be
                                updated automatically once final confirmation is received.
                            </p>
                            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                                <button
                                    type="button"
                                    className={styles.payButton}
                                    onClick={() => {
                                        setLoading(true);
                                        fetchStatus();
                                    }}
                                >
                                    Refresh Status
                                </button>
                                <Link href="/profile" className={styles.payButton} style={{ textAlign: "center", textDecoration: "none" }}>
                                    Go to Profile
                                </Link>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function CheckoutResultPage() {
    return (
        <Suspense
            fallback={
                <div className={styles.checkout}>
                    <div className={styles.header}>
                        <h1>Payment Status</h1>
                        <p>Verifying...</p>
                    </div>
                </div>
            }
        >
            <CheckoutResultContent />
        </Suspense>
    );
}
