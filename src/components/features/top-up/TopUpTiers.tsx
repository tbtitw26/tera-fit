"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./TopUpTiers.module.scss";
import { useCurrency } from "@/context/CurrencyContext";
import { useCheckoutStore } from "@/utils/store";
import { useAlert } from "@/context/AlertContext";
import { TOP_UP_DEFAULT_CUSTOM, TOP_UP_MIN, TOP_UP_TIERS } from "@/data/coaching";

/** Balance top-ups (profile only). Amounts in EUR; shown in the selected currency. */
export default function TopUpTiers() {
    const router = useRouter();
    const { sign, convertFromBase, convertToBase, currency } = useCurrency();
    const { setPlan } = useCheckoutStore();
    const { showAlert } = useAlert();
    const [custom, setCustom] = useState(String(Math.round(convertFromBase(TOP_UP_DEFAULT_CUSTOM))));

    const fmt = (eur: number) => `${sign}${Math.round(convertFromBase(eur)).toLocaleString("en-US")}`;

    function buy(eur: number, title: string, variant: string) {
        const plan = { title, price: eur, tokens: Math.round(eur * 100), variant, currency };
        setPlan(plan);
        localStorage.setItem("selectedPlan", JSON.stringify(plan));
        router.push("/checkout");
    }

    function buyCustom() {
        const eur = Math.round(convertToBase(parseFloat(custom) || 0) * 100) / 100;
        if (eur < TOP_UP_MIN) {
            showAlert("Minimum amount", `Please enter at least ${fmt(TOP_UP_MIN)}`, "warning");
            return;
        }
        buy(eur, "Custom top-up", "custom");
    }

    return (
        <section className={styles.section} id="top-up">
            <div className={styles.header}>
                <h3>Top up your balance</h3>
                <p>Use your balance for any package, alone or together with a card payment.</p>
            </div>
            <div className={styles.grid}>
                {TOP_UP_TIERS.map((t) => (
                    <button key={t.amount} type="button" className={styles.tier} onClick={() => buy(t.amount, `Top-up ${fmt(t.amount)}`, "tier")}>
                        <span className={styles.amount}>{fmt(t.amount)}</span>
                        <span className={styles.covers}>Covers {t.covers}</span>
                        <span className={styles.cta}>Top up</span>
                    </button>
                ))}
                <div className={styles.tier}>
                    <label className={styles.customLabel} htmlFor="custom-top-up">Custom amount ({sign})</label>
                    <input
                        id="custom-top-up"
                        className={styles.input}
                        type="number"
                        min={Math.ceil(convertFromBase(TOP_UP_MIN))}
                        step={1}
                        value={custom}
                        onChange={(e) => setCustom(e.target.value)}
                    />
                    <span className={styles.covers}>Minimum {fmt(TOP_UP_MIN)}</span>
                    <button type="button" className={styles.cta} onClick={buyCustom}>Top up</button>
                </div>
            </div>
        </section>
    );
}
