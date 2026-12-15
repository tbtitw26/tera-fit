"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import base from "./Checkout.module.scss";
import styles from "./CoachingCheckout.module.scss";

import { useUser } from "@/context/UserContext";
import { useCurrency } from "@/context/CurrencyContext";
import { experts } from "@/data/experts";
import {
    getPackage,
    getTrainerLevel,
    installmentsAvailable,
    INSTALLMENTS_COUNT,
    quoteOrder,
    TRAINER_LEVELS,
} from "@/data/coaching";
import { clearOrderDraft, loadOrderDraft, type OrderDraft } from "@/data/orderDraft";
import { getAllowedCountries } from "@/utils/countries";
import {
    COMPANY_ADDRESS,
    COMPANY_EMAIL,
    COMPANY_LEGAL_NAME,
    COMPANY_NAME,
    COMPANY_NUMBER,
} from "@/resources/constants";
import visa from "@/assets/cards/visa.png";
import mastercard from "@/assets/cards/mastercard.png";
import pciDss from "@/assets/cards/pci-dss-compliant-logo-vector.svg";

const IMMEDIATE_START_TEXT =
    "I request that my program starts immediately. I understand that if I cancel within the 14-day withdrawal period, the value of services already provided (such as my first plan and calls held) will be deducted from my refund.";
const HEALTH_CONSENT_TEXT =
    "I explicitly consent to Tera Fit and my coach processing the health-related information I entered (limitations or injuries) to adapt my program. I may withdraw this consent at any time.";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Account = {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    confirmPassword: string;
    phoneNumber: string;
    dateOfBirth: string;
};

type Billing = { street: string; city: string; postCode: string; country: string };

export default function CoachingCheckout() {
    const user = useUser();
    const { currency, sign, convertFromBase } = useCurrency();

    const [draft, setDraft] = useState<OrderDraft | null>(null);
    const [loaded, setLoaded] = useState(false);
    const [account, setAccount] = useState<Account>({
        firstName: "", lastName: "", email: "", password: "", confirmPassword: "", phoneNumber: "", dateOfBirth: "",
    });
    const [billing, setBilling] = useState<Billing>({ street: "", city: "", postCode: "", country: "" });
    const [useBalance, setUseBalance] = useState(true);
    const [installments, setInstallments] = useState(false);
    const [terms, setTerms] = useState(false);
    const [immediateStart, setImmediateStart] = useState(false);
    const [healthConsent, setHealthConsent] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [leadSentFor, setLeadSentFor] = useState("");

    const countries = useMemo(() => getAllowedCountries(), []);

    useEffect(() => {
        setDraft(loadOrderDraft());
        setLoaded(true);
        // the order form can be long on mobile; start the checkout from the top
        window.scrollTo(0, 0);
    }, []);

    useEffect(() => {
        if (!user) return;
        setBilling((b) => ({
            street: b.street || user.address?.street || "",
            city: b.city || user.address?.city || "",
            postCode: b.postCode || user.address?.postCode || "",
            country: b.country || countries.find((c) => c.name === user.address?.country)?.alpha2 || "",
        }));
    }, [user, countries]);

    const pkg = getPackage(draft?.packageId);
    const trainer = experts.find((e) => e.id === draft?.trainerId);
    const level = trainer ? getTrainerLevel(trainer) : "standard";

    // Renewal/upgrade discounts are applied and verified on the server; here we show the base quote.
    const quote = draft && pkg ? quoteOrder({ packageId: pkg.id, level, upsells: draft.upsells }) : null;
    const total = quote?.total ?? 0;
    const canInstall = installmentsAvailable(total);
    const dueNow = canInstall && installments ? Math.round((total / INSTALLMENTS_COUNT) * 100) / 100 : total;
    const balanceEur = (user?.tokens ?? 0) / 100;
    const fromBalance = user && useBalance ? Math.min(balanceEur, dueNow) : 0;
    const byCard = Math.max(0, dueNow - fromBalance);
    const vatIncluded = dueNow - dueNow / 1.2;
    const money = (eur: number) => `${sign}${convertFromBase(eur).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const hasLimitations = Boolean(draft?.intake.limitations);

    const email = user?.email || account.email.trim().toLowerCase();

    // Abandoned checkout follow-up: register the lead once we know the email.
    function sendLead(e: string) {
        if (!draft || !EMAIL_RE.test(e) || leadSentFor === e) return;
        setLeadSentFor(e);
        fetch("/api/quiz", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ source: "checkout", email: e, packageId: draft.packageId, trainerId: draft.trainerId }),
        }).catch(() => {});
    }

    useEffect(() => {
        if (user?.email && draft) sendLead(user.email);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.email, draft]);

    const accountErrors: Partial<Record<keyof Account, string>> = {};
    if (!user) {
        if (!account.firstName.trim()) accountErrors.firstName = "Required";
        if (!account.lastName.trim()) accountErrors.lastName = "Required";
        if (!EMAIL_RE.test(account.email.trim())) accountErrors.email = "Enter a valid email";
        if (account.password.length < 8) accountErrors.password = "At least 8 characters";
        if (account.confirmPassword !== account.password) accountErrors.confirmPassword = "Passwords do not match";
        if (!account.phoneNumber.trim()) accountErrors.phoneNumber = "Required";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(account.dateOfBirth)) accountErrors.dateOfBirth = "Required";
    }
    const billingMissing = !billing.street.trim() || !billing.city.trim() || !billing.postCode.trim() || !billing.country;
    const consentsMissing = !terms || !immediateStart || (hasLimitations && !healthConsent);
    const formInvalid = Object.keys(accountErrors).length > 0 || billingMissing || consentsMissing;

    async function handlePay(e: React.FormEvent) {
        e.preventDefault();
        setSubmitted(true);
        setError(null);
        if (!draft || !pkg || !trainer || formInvalid || loading) return;

        setLoading(true);
        try {
            if (!user) {
                const reg = await fetch("/api/auth/register", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    body: JSON.stringify({
                        ...account,
                        email: account.email.trim(),
                        street: billing.street,
                        city: billing.city,
                        postCode: billing.postCode,
                        country: billing.country,
                    }),
                });
                const regData = await reg.json().catch(() => ({}));
                if (!reg.ok) {
                    const msg: string = regData?.message || "Could not create your account";
                    throw new Error(
                        /registered/i.test(msg)
                            ? "This email already has an account. Please sign in to continue — your order is saved."
                            : msg
                    );
                }
            }

            const res = await fetch("/api/coaching/checkout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "include",
                body: JSON.stringify({
                    packageId: draft.packageId,
                    trainerId: draft.trainerId,
                    upsells: draft.upsells,
                    partner: draft.partner,
                    intake: draft.intake,
                    renewFromId: draft.renewFromId,
                    upgradeFromId: draft.upgradeFromId,
                    quizId: draft.quizId,
                    useBalance: Boolean(user) && useBalance,
                    installments: canInstall && installments,
                    currency,
                    consents: {
                        terms,
                        immediateStart: { given: immediateStart, wording: IMMEDIATE_START_TEXT },
                        ...(hasLimitations ? { healthData: { given: healthConsent, wording: HEALTH_CONSENT_TEXT } } : {}),
                    },
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data?.message || "Payment failed");

            clearOrderDraft();
            localStorage.removeItem("terafit_quiz");
            // Full reload so the header and profile pick up the new session and balance.
            window.location.href = pkg.type === "coaching" ? "/my-program?welcome=1" : "/profile?welcome=1";
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Payment failed");
            setLoading(false);
        }
    }

    if (!loaded) return null;

    if (!draft || !pkg || !trainer || !quote) {
        return (
            <div className={base.checkoutEmpty}>
                <p>
                    No program selected. Please <Link href="/pricing">choose a package</Link> first.
                </p>
            </div>
        );
    }

    const fieldErr = (k: keyof Account) =>
        submitted && accountErrors[k] ? <span className={styles.fieldError}>{accountErrors[k]}</span> : null;

    return (
        <div className={base.checkout}>
            <div className={base.header}>
                <h1>Checkout</h1>
                <p>Secure payment · one charge for the whole package</p>
            </div>

            <div className={base.main}>
                {/* SUMMARY */}
                <div className={base.summary}>
                    <h2>Order Summary</h2>

                    <div className={base.itemRow}>
                        <div className={base.itemInfo}>
                            <h3>{pkg.title}</h3>
                            <p>{pkg.termLabel} · {trainer.username} ({TRAINER_LEVELS[level].label} coach)</p>
                        </div>
                        <span>{money(quote.packagePrice)}</span>
                    </div>
                    {quote.upsells.map((u) => (
                        <div key={u.id} className={base.itemRow}>
                            <div className={base.itemInfo}><p>{u.title}</p></div>
                            <span>{money(u.price)}</span>
                        </div>
                    ))}
                    {(draft.renewFromId || draft.upgradeFromId) && (
                        <p className={styles.note}>
                            {draft.renewFromId ? "Your 10% renewal discount" : "The credit for your one-time plan"} is applied when you pay
                            (if still valid) and shown on your receipt.
                        </p>
                    )}

                    <div className={base.line} />

                    <div className={base.itemRow}><p>Package total</p><span>{money(total)}</span></div>
                    {canInstall && installments && (
                        <div className={base.itemRow}>
                            <p>Due today (1 of {INSTALLMENTS_COUNT})</p><span>{money(dueNow)}</span>
                        </div>
                    )}
                    {fromBalance > 0 && (
                        <div className={base.itemRow}><p>From your balance</p><span>−{money(fromBalance)}</span></div>
                    )}
                    <div className={base.itemRow}><p>incl. VAT (20%)</p><span>{money(vatIncluded)}</span></div>

                    <div className={base.totalRow}>
                        <h3>Pay by card</h3>
                        <h3>{money(byCard)} {currency}</h3>
                    </div>

                    <div className={styles.included}>
                        <strong>What&apos;s included</strong>
                        <ul>{pkg.features.map((f) => <li key={f}>{f}</li>)}</ul>
                        {pkg.type === "coaching" && (
                            <p>Results guarantee: submit at least 80% of weekly check-ins — if the agreed progress isn&apos;t there, your coach works with you an extra month free.</p>
                        )}
                    </div>

                    <div className={base.merchant}>
                        <h2>Merchant of Record</h2>
                        <dl>
                            <div><dt>Seller</dt><dd>{COMPANY_LEGAL_NAME || COMPANY_NAME || "Tera Fit"}</dd></div>
                            {COMPANY_NUMBER && <div><dt>Company number</dt><dd>{COMPANY_NUMBER}</dd></div>}
                            {COMPANY_ADDRESS && <div><dt>Address</dt><dd>{COMPANY_ADDRESS}</dd></div>}
                            {COMPANY_EMAIL && <div><dt>Email</dt><dd><a href={`mailto:${COMPANY_EMAIL}`}>{COMPANY_EMAIL}</a></dd></div>}
                        </dl>
                    </div>
                </div>

                {/* PAYMENT */}
                <div className={base.payment}>
                    <form onSubmit={handlePay} noValidate>
                        {!user && (
                            <div className={styles.section}>
                                <h2>Your account</h2>
                                <p className={styles.note}>
                                    We create your account with this payment so you can access your program.{" "}
                                    <Link href="/sign-in?next=/checkout/coaching">Already have an account? Sign in</Link>
                                </p>
                                <div className={base.row}>
                                    <label className={styles.label}>
                                        <input placeholder="First name" autoComplete="given-name" value={account.firstName}
                                               onChange={(e) => setAccount({ ...account, firstName: e.target.value })} />
                                        {fieldErr("firstName")}
                                    </label>
                                    <label className={styles.label}>
                                        <input placeholder="Last name" autoComplete="family-name" value={account.lastName}
                                               onChange={(e) => setAccount({ ...account, lastName: e.target.value })} />
                                        {fieldErr("lastName")}
                                    </label>
                                </div>
                                <label className={styles.label}>
                                    <input type="email" placeholder="Email" autoComplete="email" value={account.email}
                                           onChange={(e) => setAccount({ ...account, email: e.target.value })}
                                           onBlur={() => sendLead(account.email.trim().toLowerCase())} />
                                    {fieldErr("email")}
                                </label>
                                <div className={base.row}>
                                    <label className={styles.label}>
                                        <input type="password" placeholder="Password" autoComplete="new-password" value={account.password}
                                               onChange={(e) => setAccount({ ...account, password: e.target.value })} />
                                        {fieldErr("password")}
                                    </label>
                                    <label className={styles.label}>
                                        <input type="password" placeholder="Confirm password" autoComplete="new-password" value={account.confirmPassword}
                                               onChange={(e) => setAccount({ ...account, confirmPassword: e.target.value })} />
                                        {fieldErr("confirmPassword")}
                                    </label>
                                </div>
                                <div className={base.row}>
                                    <label className={styles.label}>
                                        <input type="tel" placeholder="Phone number" autoComplete="tel" value={account.phoneNumber}
                                               onChange={(e) => setAccount({ ...account, phoneNumber: e.target.value })} />
                                        {fieldErr("phoneNumber")}
                                    </label>
                                    <label className={styles.label}>
                                        <span className={styles.smallLabel}>Date of birth</span>
                                        <input type="date" autoComplete="bday" value={account.dateOfBirth}
                                               onChange={(e) => setAccount({ ...account, dateOfBirth: e.target.value })} />
                                        {fieldErr("dateOfBirth")}
                                    </label>
                                </div>
                            </div>
                        )}

                        {user && balanceEur > 0 && (
                            <label className={styles.optionRow}>
                                <input type="checkbox" checked={useBalance} onChange={(e) => setUseBalance(e.target.checked)} />
                                <span>
                                    Use my balance ({money(balanceEur)}) and pay the rest by card
                                    {useBalance && byCard === 0 && " — your balance covers it all"}
                                </span>
                            </label>
                        )}

                        {canInstall && (
                            <label className={styles.optionRow}>
                                <input type="checkbox" checked={installments} onChange={(e) => setInstallments(e.target.checked)} />
                                <span>
                                    Pay in {INSTALLMENTS_COUNT} monthly installments of {money(total / INSTALLMENTS_COUNT)}.
                                    The next payments are charged automatically to this card; we remind you 3 days before each one.
                                </span>
                            </label>
                        )}

                        <h2>Payment Details</h2>
                        {byCard > 0 ? (
                            <>
                                <input type="text" placeholder="Card number" autoComplete="cc-number" inputMode="numeric" />
                                <div className={base.row}>
                                    <input type="text" placeholder="MM/YY" autoComplete="cc-exp" />
                                    <input type="text" placeholder="CVV" autoComplete="cc-csc" inputMode="numeric" />
                                </div>
                                <input type="text" placeholder="Cardholder name" autoComplete="cc-name" />
                            </>
                        ) : (
                            <p className={styles.note}>Your balance covers this payment — no card needed.</p>
                        )}

                        <div className={base.billingDetails}>
                            <h3>Billing Address</h3>
                            <input placeholder="Address" autoComplete="street-address" value={billing.street}
                                   onChange={(e) => setBilling({ ...billing, street: e.target.value })} />
                            <div className={base.row}>
                                <input placeholder="City" autoComplete="address-level2" value={billing.city}
                                       onChange={(e) => setBilling({ ...billing, city: e.target.value })} />
                                <input placeholder="Postal code" autoComplete="postal-code" value={billing.postCode}
                                       onChange={(e) => setBilling({ ...billing, postCode: e.target.value })} />
                            </div>
                            <select className={styles.select} value={billing.country} autoComplete="country"
                                    onChange={(e) => setBilling({ ...billing, country: e.target.value })}>
                                <option value="" disabled>Country</option>
                                {countries.map((c) => <option key={c.alpha2} value={c.alpha2}>{c.name}</option>)}
                            </select>
                            {submitted && billingMissing && <span className={styles.fieldError}>Please complete your billing address.</span>}
                        </div>

                        <div className={base.agreement}>
                            <label className={base.agreementLabel}>
                                <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />{" "}
                                I agree to the <a href="/terms-and-conditions" target="_blank" rel="noreferrer">Terms & Conditions</a> and the{" "}
                                <a href="/refund-policy" target="_blank" rel="noreferrer">Refund Policy</a>
                            </label>
                            {submitted && !terms && <p className={base.agreementError}>Please accept the terms.</p>}
                        </div>

                        <div className={base.agreement}>
                            <label className={base.agreementLabel}>
                                <input type="checkbox" checked={immediateStart} onChange={(e) => setImmediateStart(e.target.checked)} />{" "}
                                <span>{IMMEDIATE_START_TEXT}</span>
                            </label>
                            {submitted && !immediateStart && <p className={base.agreementError}>Please confirm to start your program.</p>}
                        </div>

                        {hasLimitations && (
                            <div className={base.agreement}>
                                <label className={base.agreementLabel}>
                                    <input type="checkbox" checked={healthConsent} onChange={(e) => setHealthConsent(e.target.checked)} />{" "}
                                    <span>{HEALTH_CONSENT_TEXT} <a href="/privacy-policy" target="_blank" rel="noreferrer">Privacy Policy</a></span>
                                </label>
                                {submitted && !healthConsent && (
                                    <p className={base.agreementError}>Needed to use the limitations you entered. You can also remove them in the order form.</p>
                                )}
                            </div>
                        )}

                        {error && (
                            <p className={styles.formError} role="alert">
                                {error}{" "}
                                {/sign in/i.test(error) && <Link href="/sign-in?next=/checkout/coaching">Sign in</Link>}
                            </p>
                        )}

                        <button type="submit" disabled={loading} className={base.payButton}>
                            {loading
                                ? "Processing..."
                                : byCard > 0
                                    ? `Pay ${money(byCard)} ${currency}`
                                    : "Confirm and pay from balance"}
                        </button>

                        <p className={styles.note}>
                            <Link href={`/dashboard?package=${draft.packageId}&trainer=${draft.trainerId}`}>← Back to the order form</Link>
                        </p>

                        <div className={base.paymentSecurity} aria-label="Accepted cards and PCI DSS compliance">
                            <Image src={visa} alt="Visa" placeholder="blur" className={base.paymentLogo} />
                            <Image src={mastercard} alt="Mastercard" placeholder="blur" className={base.paymentLogo} />
                            <Image src={pciDss} alt="PCI DSS compliant" className={base.paymentLogo} />
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
