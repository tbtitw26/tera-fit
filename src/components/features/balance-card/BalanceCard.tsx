"use client";

import Link from "next/link";
import { useUser } from "@/context/UserContext";
import { useCurrency } from "@/context/CurrencyContext";
import styles from "./BalanceCard.module.scss";
import ButtonUI from "@/components/ui/button/ButtonUI";
import { balanceHint } from "@/data/coaching";

export default function BalanceCard() {
    const user = useUser();
    const { sign, convertFromBase } = useCurrency();

    if (!user) return null;

    const balanceEur = user.tokens / 100;
    const balanceConverted = convertFromBase(balanceEur).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const hint = balanceHint(balanceEur);
    const fmt = (eur: number) => `${sign}${Math.ceil(convertFromBase(eur)).toLocaleString("en-US")}`;

    return (
        <section className={styles.card}>
            <div className={styles.top}>
                <p className={styles.label}>YOUR BALANCE</p>
                <div className={styles.badge}>Available</div>
            </div>

            <div className={styles.amountRow}>
                <h3 className={styles.amount}>{sign}{balanceConverted}</h3>
            </div>

            <p className={styles.desc}>
                {hint.enoughFor ? <>Enough for <strong>{hint.enoughFor.title}</strong>. </> : null}
                {hint.next && hint.missing ? <>{fmt(hint.missing)} more for <strong>{hint.next.title}</strong>.</> : null}
                {!hint.next && "Enough for any package."}
            </p>

            <div className={styles.actions}>
                <Link href="#top-up">
                    <ButtonUI variant="solid" color="primary" size="lg">
                        Top up
                    </ButtonUI>
                </Link>
                <div className={styles.hint}>Pay for a package with balance + card in one go.</div>
            </div>

            <div className={styles.icon} aria-hidden>
                €
            </div>
        </section>
    );
}
