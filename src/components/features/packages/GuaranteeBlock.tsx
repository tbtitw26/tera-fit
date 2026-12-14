import React from "react";
import Link from "next/link";
import { FiShield, FiRotateCcw } from "react-icons/fi";
import styles from "./GuaranteeBlock.module.scss";

export default function GuaranteeBlock() {
    return (
        <section className={styles.section}>
            <div className={styles.card}>
                <div className={styles.main}>
                    <span className={styles.iconWrap} aria-hidden>
                        <FiShield />
                    </span>
                    <div>
                        <span className={styles.eyebrow}>Results guarantee</span>
                        <h2 className={styles.title}>An extra month free if the progress isn&apos;t there</h2>
                        <p className={styles.text}>
                            Submit at least 80% of your weekly check-ins and don&apos;t hit the agreed progress — your
                            coach works with you for an extra month free.
                        </p>
                    </div>
                </div>

                <div className={styles.side}>
                    <FiRotateCcw className={styles.sideIcon} aria-hidden />
                    <p className={styles.sideText}>
                        14-day cancellation under EU law.{" "}
                        <Link href="/refund-policy" className={styles.link}>
                            Refund policy
                        </Link>
                    </p>
                </div>
            </div>
        </section>
    );
}
