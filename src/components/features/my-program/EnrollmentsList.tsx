"use client";

import Link from "next/link";
import styles from "./EnrollmentsList.module.scss";
import { EnrollmentUI, fmtDate, STATUS_LABEL } from "./useEnrollments";
import { useCurrency } from "@/context/CurrencyContext";

/** Packages in the Orders tab, with status Active / Paused / Completed. */
export default function EnrollmentsList({ enrollments }: { enrollments: EnrollmentUI[] }) {
    const { sign, convertFromBase } = useCurrency();
    if (!enrollments.length) return null;

    return (
        <section className={styles.section}>
            <h3>Your packages</h3>
            <div className={styles.list}>
                {enrollments.map((e) => (
                    <div key={e._id} className={styles.row}>
                        <div className={styles.main}>
                            <strong>{e.packageTitle}</strong>
                            <span>{e.trainerName} · {fmtDate(e.startDate)} – {fmtDate(e.endDate)}</span>
                        </div>
                        <span className={styles.price}>
                            {sign}{convertFromBase(e.pricing?.total ?? 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className={`${styles.status} ${styles[`status_${e.status}`]}`}>{STATUS_LABEL[e.status]}</span>
                        {e.packageType === "coaching" && e.status !== "cancelled" ? (
                            <Link href="/my-program" className={styles.link}>Open</Link>
                        ) : (
                            <span className={styles.linkMuted}>{e.packageType === "one_time" ? ((e.planOrderIds?.length ?? 0) > 0 ? "Plan below" : "Preparing…") : ""}</span>
                        )}
                    </div>
                ))}
            </div>
        </section>
    );
}
