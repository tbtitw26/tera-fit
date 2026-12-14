"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "./MyProgram.module.scss";

import { useAlert } from "@/context/AlertContext";
import { downloadUniversalPDF } from "@/pdf-creator/PdfCreator";
import { getPackage, TRAINER_LEVELS } from "@/data/coaching";
import { experts } from "@/data/experts";
import type { UniversalOrderUI } from "@/types/universal-order";
import {
    EnrollmentUI,
    fmtDate,
    fmtDateTime,
    STATUS_LABEL,
    useEnrollments,
} from "@/components/features/my-program/useEnrollments";

type Tab = "plan" | "nutrition" | "checkin" | "chat" | "calls" | "technique" | "progress";

type Item = {
    _id: string;
    kind: "checkin" | "message" | "call" | "video";
    author: "client" | "coach";
    text?: string;
    checkin?: {
        weight?: number; waist?: number; chest?: number; hips?: number; sleepHours?: number; stress?: number;
        workoutsDone?: number; workoutsPlanned?: number; mainLift?: string; mainLiftKg?: number; photoUrl?: string;
    };
    call?: { type: "onboarding" | "monthly" | "extra"; scheduledAt: string; durationMin: number; meetingUrl: string; status: string };
    video?: { url: string; exercise?: string };
    coachReply?: string;
    coachReplyAt?: string;
    replyDueAt?: string;
    createdAt: string;
};

const TABS: Array<{ id: Tab; label: string }> = [
    { id: "plan", label: "Plan" },
    { id: "nutrition", label: "Nutrition" },
    { id: "checkin", label: "Weekly check-in" },
    { id: "chat", label: "Chat" },
    { id: "calls", label: "Calls" },
    { id: "technique", label: "Technique" },
    { id: "progress", label: "Progress" },
];

/* ---------- tiny, safe markdown → HTML for the web version of the plan ---------- */
function esc(s: string) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function inline(s: string) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");
}
function mdToHtml(md: string) {
    const out: string[] = [];
    let list = false;
    for (const raw of md.split("\n")) {
        const line = raw.trimEnd();
        const li = line.match(/^\s*(?:[-*]|\d+[.)])\s+(.*)$/);
        if (li) {
            if (!list) { out.push("<ul>"); list = true; }
            out.push(`<li>${inline(li[1])}</li>`);
            continue;
        }
        if (list) { out.push("</ul>"); list = false; }
        const h = line.match(/^(#{1,4})\s+(.*)$/);
        if (h) out.push(`<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`);
        else if (/^\|.*\|$/.test(line)) {
            if (/^\|[\s:|-]+\|$/.test(line)) {
                // separator under a header row: turn the previous row into a header
                const last = out.length - 1;
                if (last >= 0 && out[last].startsWith("<table>")) out[last] = out[last].replace(/<(\/?)td>/g, "<$1th>");
                continue;
            }
            const cells = line.slice(1, -1).split("|").map((c) => `<td>${inline(c.trim())}</td>`).join("");
            out.push(`<table><tbody><tr>${cells}</tr></tbody></table>`);
        } else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
    }
    if (list) out.push("</ul>");
    return out.join("").replace(/<\/tbody><\/table><table><tbody>/g, "");
}

export default function MyProgram() {
    const params = useSearchParams();
    const router = useRouter();
    const { showAlert } = useAlert();
    const { enrollments, loading, setEnrollments } = useEnrollments();

    const coachingList = enrollments.filter((e) => e.packageType === "coaching");
    const [selectedId, setSelectedId] = useState<string>("");
    const enr: EnrollmentUI | undefined =
        coachingList.find((e) => e._id === selectedId) ||
        coachingList.find((e) => e.status === "active" || e.status === "paused") ||
        coachingList[0];

    const initialTab = (params.get("tab") as Tab) || "plan";
    const [tab, setTab] = useState<Tab>(TABS.some((t) => t.id === initialTab) ? initialTab : "plan");
    const [items, setItems] = useState<Item[]>([]);
    const [orders, setOrders] = useState<UniversalOrderUI[]>([]);

    const loadItems = useCallback(async () => {
        if (!enr) return;
        const res = await fetch(`/api/coaching/items?enrollmentId=${enr._id}`, { credentials: "include", cache: "no-store" });
        const data = res.ok ? await res.json() : { items: [] };
        setItems(data.items || []);
    }, [enr?._id]); // eslint-disable-line react-hooks/exhaustive-deps

    const loadOrders = useCallback(async () => {
        if (!enr) return;
        const res = await fetch("/api/universal/get-orders", { credentials: "include", cache: "no-store" });
        const data = res.ok ? await res.json() : { orders: [] };
        setOrders(((data.orders || []) as UniversalOrderUI[]).filter((o) => o.fields?.enrollmentId === enr._id));
    }, [enr?._id]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        void loadItems();
        void loadOrders();
    }, [loadItems, loadOrders]);

    const selectTab = (t: Tab) => {
        setTab(t);
        router.replace(`/my-program?tab=${t}`, { scroll: false });
    };

    const updateEnrollment = (next: EnrollmentUI) =>
        setEnrollments((list) => list.map((e) => (e._id === next._id ? { ...e, ...next } : e)));

    if (loading) return <div className={styles.page}><p className={styles.muted}>Loading your program…</p></div>;

    if (!enr) {
        return (
            <div className={styles.page}>
                <div className={styles.empty}>
                    <h1>Your coaching cabinet</h1>
                    <p>The cabinet is available with a coaching package (Coaching 3, Transformation 6 or Elite 12): plan, nutrition, weekly check-ins, chat and calls with your coach.</p>
                    <div className={styles.actions}>
                        <Link href="/pricing" className={styles.primary}>See coaching packages</Link>
                        <Link href="/profile" className={styles.secondary}>Back to profile</Link>
                    </div>
                </div>
            </div>
        );
    }

    const pkg = getPackage(enr.packageId)!;
    const trainer = experts.find((e) => e.id === enr.trainerId);
    const readOnly = enr.status !== "active";
    const hasTechnique = pkg.limits.videoReviewsPerMonth > 0 || enr.videoReviewsRemaining > 0 || items.some((i) => i.kind === "video");
    const chatHours = pkg.limits.priorityChat || enr.trainerLevel === "elite" ? 12 : TRAINER_LEVELS[enr.trainerLevel].chatReplyHours;

    async function post(kind: Item["kind"], payload: Record<string, unknown>) {
        const res = await fetch("/api/coaching/items", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ enrollmentId: enr!._id, kind, ...payload }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            showAlert("Couldn't save", data?.message || "Please try again", "error");
            return null;
        }
        await loadItems();
        return data.item as Item;
    }

    return (
        <div className={styles.page}>
            {params.get("welcome") && (
                <div className={styles.welcome} role="status">
                    Welcome aboard! {enr.trainerName} will contact you within 24 hours. Start by booking your onboarding call.
                </div>
            )}

            <header className={styles.header}>
                <div>
                    <p className={styles.kicker}>COACHING CABINET</p>
                    <h1>{enr.packageTitle} with {enr.trainerName}</h1>
                    <p className={styles.muted}>
                        {fmtDate(enr.startDate)} – {fmtDate(enr.endDate)} · {TRAINER_LEVELS[enr.trainerLevel].label} coach ·{" "}
                        <span className={`${styles.status} ${styles[`status_${enr.status}`]}`}>{STATUS_LABEL[enr.status]}</span>
                    </p>
                </div>
                <div className={styles.headerSide}>
                    {coachingList.length > 1 && (
                        <select className={styles.select} value={enr._id} onChange={(e) => setSelectedId(e.target.value)} aria-label="Program">
                            {coachingList.map((e) => (
                                <option key={e._id} value={e._id}>{e.packageTitle} · {fmtDate(e.startDate)} · {STATUS_LABEL[e.status]}</option>
                            ))}
                        </select>
                    )}
                    <PauseControl enr={enr} onChange={updateEnrollment} />
                </div>
            </header>

            <dl className={styles.stats}>
                <div><dt>Next plan update</dt><dd>{fmtDate(enr.nextRevisionAt)}</dd></div>
                <div><dt>Calls left</dt><dd>{enr.callsRemaining + enr.extraCallsRemaining}</dd></div>
                {hasTechnique && <div><dt>Video reviews left</dt><dd>{enr.videoReviewsRemaining}</dd></div>}
                <div><dt>Chat reply</dt><dd>within {chatHours}h</dd></div>
            </dl>

            {readOnly && (
                <p className={styles.notice}>
                    {enr.status === "paused"
                        ? "Your program is paused. Resume it to send check-ins, messages and book calls."
                        : "This program has ended. You can still read your plans and history."}
                </p>
            )}

            <nav className={styles.tabs} role="tablist" aria-label="Coaching cabinet">
                {TABS.filter((t) => t.id !== "technique" || hasTechnique).map((t) => (
                    <button key={t.id} type="button" role="tab" aria-selected={tab === t.id}
                            className={tab === t.id ? styles.tabActive : styles.tab} onClick={() => selectTab(t.id)}>
                        {t.label}
                    </button>
                ))}
            </nav>

            <div className={styles.panel} role="tabpanel">
                {tab === "plan" && <PlanTab orders={orders} trainerName={enr.trainerName} />}
                {tab === "nutrition" && <NutritionTab orders={orders} />}
                {tab === "checkin" && <CheckinTab items={items.filter((i) => i.kind === "checkin")} readOnly={readOnly} post={post} trainerName={enr.trainerName} />}
                {tab === "chat" && <ChatTab items={items.filter((i) => i.kind === "message")} readOnly={readOnly} post={post} trainerName={enr.trainerName} hours={chatHours} />}
                {tab === "calls" && (
                    <CallsTab enr={enr} items={items.filter((i) => i.kind === "call")} readOnly={readOnly}
                              post={async (p) => { const r = await post("call", p); if (r) refreshEnrollment(); return r; }} />
                )}
                {tab === "technique" && hasTechnique && (
                    <TechniqueTab enr={enr} items={items.filter((i) => i.kind === "video")} readOnly={readOnly}
                                  post={async (p) => { const r = await post("video", p); if (r) refreshEnrollment(); return r; }} />
                )}
                {tab === "progress" && <ProgressTab items={items.filter((i) => i.kind === "checkin")} />}
            </div>

            {trainer && (
                <p className={styles.footerNote}>
                    Your coach: <Link href={`/trainers/${trainer.slug}`}>{trainer.username}</Link> · {trainer.subtitle}.
                    Need to switch coach or have a problem? <Link href="/contact-us">Contact support</Link>.
                </p>
            )}
        </div>
    );

    async function refreshEnrollment() {
        const res = await fetch("/api/coaching/enrollments", { credentials: "include", cache: "no-store" });
        if (res.ok) setEnrollments((await res.json()).enrollments || []);
    }
}

/* =========================================================
   PAUSE
========================================================= */

function PauseControl({ enr, onChange }: { enr: EnrollmentUI; onChange: (e: EnrollmentUI) => void }) {
    const { showAlert } = useAlert();
    const [open, setOpen] = useState(false);
    const [weeks, setWeeks] = useState(1);
    const [reason, setReason] = useState("");
    const used = enr.pauses.reduce((s, p) => s + ((p.to ? new Date(p.to).getTime() : Date.now()) - new Date(p.from).getTime()) / (7 * 864e5), 0);
    const left = Math.max(0, Math.floor(4 - used + 0.01));

    async function act(action: "pause" | "resume") {
        const res = await fetch("/api/coaching/enrollments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ action, id: enr._id, weeks, reason }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) return showAlert("Couldn't update", data?.message || "Please try again", "error");
        onChange(data.enrollment);
        setOpen(false);
        showAlert(action === "pause" ? "Program paused" : "Program resumed",
            action === "pause" ? "Your end date has moved by the pause length." : "Welcome back!", "success");
    }

    if (enr.status === "paused") return <button type="button" className={styles.secondary} onClick={() => act("resume")}>Resume program</button>;
    if (enr.status !== "active" || left === 0) return null;

    return open ? (
        <div className={styles.pauseBox}>
            <label>
                Pause for{" "}
                <select className={styles.select} value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
                    {Array.from({ length: left }, (_, i) => i + 1).map((w) => <option key={w} value={w}>{w} week{w > 1 ? "s" : ""}</option>)}
                </select>
            </label>
            <input className={styles.input} placeholder="Reason (vacation, illness…)" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
            <div className={styles.actions}>
                <button type="button" className={styles.primary} onClick={() => act("pause")}>Pause</button>
                <button type="button" className={styles.secondary} onClick={() => setOpen(false)}>Cancel</button>
            </div>
        </div>
    ) : (
        <button type="button" className={styles.secondary} onClick={() => setOpen(true)}>Pause program ({left} wk left)</button>
    );
}

/* =========================================================
   PLAN & NUTRITION
========================================================= */

function sortedBlocks(orders: UniversalOrderUI[]) {
    return [...orders].sort((a, b) => (Number(b.fields?.block) || 0) - (Number(a.fields?.block) || 0));
}

function PendingPlan({ order, trainerName }: { order?: UniversalOrderUI; trainerName?: string }) {
    return (
        <div className={styles.emptyPanel}>
            <h3>Your plan is being prepared</h3>
            <p>
                {trainerName ?? "Your coach"} is building your first 4-week block from your questionnaire
                {order?.readyAt ? ` — expected by ${fmtDateTime(order.readyAt)}` : ""}. We&apos;ll email you when it&apos;s ready.
            </p>
        </div>
    );
}

function PlanTab({ orders, trainerName }: { orders: UniversalOrderUI[]; trainerName: string }) {
    const blocks = sortedBlocks(orders);
    const ready = blocks.filter((o) => o.status === "ready");
    const current = ready[0];
    const [openId, setOpenId] = useState<string | null>(null);
    const shown = ready.find((o) => o._id === openId) || current;

    if (!current) return <PendingPlan order={blocks[0]} trainerName={trainerName} />;

    return (
        <div className={styles.planLayout}>
            <article className={styles.planDoc}>
                <div className={styles.planHead}>
                    <h3>Block {shown.fields?.block ?? 1}{shown === current ? " · current" : ""}</h3>
                    <button type="button" className={styles.primary} onClick={() => downloadUniversalPDF(shown as any)}>Download PDF</button>
                </div>
                <div className={styles.markdown} dangerouslySetInnerHTML={{ __html: mdToHtml(shown.response || "") }} />
            </article>
            <aside className={styles.archive}>
                <h4>All blocks</h4>
                {blocks.map((o) => (
                    <button key={o._id} type="button" disabled={o.status !== "ready"}
                            className={o._id === shown._id ? styles.archiveItemActive : styles.archiveItem}
                            onClick={() => setOpenId(o._id)}>
                        Block {o.fields?.block ?? 1}
                        <span>{o.status === "ready" ? fmtDate(o.createdAt) : "in preparation"}</span>
                    </button>
                ))}
                <p className={styles.muted}>Your coach reviews the plan every 4 weeks based on your check-ins.</p>
            </aside>
        </div>
    );
}

function NutritionTab({ orders }: { orders: UniversalOrderUI[] }) {
    const ready = sortedBlocks(orders).filter((o) => o.status === "ready");
    const withNutrition = ready.find((o) => o.extrasData?.nutritionMacros);
    if (!withNutrition) return <PendingPlan order={sortedBlocks(orders)[0]} />;
    return (
        <article className={styles.planDoc}>
            <div className={styles.planHead}>
                <h3>Nutrition · updated with block {withNutrition.fields?.block ?? 1}</h3>
            </div>
            <div className={styles.markdown} dangerouslySetInnerHTML={{ __html: mdToHtml(withNutrition.extrasData!.nutritionMacros) }} />
        </article>
    );
}

/* =========================================================
   CHECK-IN
========================================================= */

type PostFn = (kind: Item["kind"], payload: Record<string, unknown>) => Promise<Item | null>;

function CoachReply({ item, trainerName }: { item: Item; trainerName: string }) {
    if (item.coachReply)
        return <div className={styles.reply}><strong>{trainerName}:</strong> {item.coachReply}<span>{fmtDateTime(item.coachReplyAt)}</span></div>;
    return <div className={styles.replyPending}>Awaiting coach reply{item.replyDueAt ? ` · by ${fmtDateTime(item.replyDueAt)}` : ""}</div>;
}

function CheckinTab({ items, readOnly, post, trainerName }: { items: Item[]; readOnly: boolean; post: PostFn; trainerName: string }) {
    const empty = { weight: "", waist: "", chest: "", hips: "", sleepHours: "", stress: "5", workoutsDone: "", workoutsPlanned: "", mainLift: "", mainLiftKg: "", photoUrl: "" };
    const [f, setF] = useState(empty);
    const [notes, setNotes] = useState("");
    const [saving, setSaving] = useState(false);
    const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setSaving(true);
        const ok = await post("checkin", { checkin: f, text: notes });
        setSaving(false);
        if (ok) { setF(empty); setNotes(""); }
    }

    const field = (k: keyof typeof empty, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
        <label className={styles.field}>
            <span>{label}</span>
            <input className={styles.input} type="number" step="0.1" value={f[k]} onChange={set(k)} {...props} />
        </label>
    );

    return (
        <div className={styles.twoCol}>
            {!readOnly && (
                <form className={styles.card} onSubmit={submit}>
                    <h3>This week&apos;s check-in</h3>
                    <p className={styles.muted}>Takes 3 minutes. {trainerName} replies within 48 hours.</p>
                    <div className={styles.fieldGrid}>
                        {field("weight", "Weight, kg")}
                        {field("waist", "Waist, cm")}
                        {field("chest", "Chest, cm")}
                        {field("hips", "Hips, cm")}
                        {field("sleepHours", "Sleep, h/night")}
                        {field("stress", "Stress, 1–10", { min: 1, max: 10, step: 1 })}
                        {field("workoutsDone", "Workouts done", { step: 1 })}
                        {field("workoutsPlanned", "Workouts planned", { step: 1 })}
                        <label className={styles.field}>
                            <span>Main lift</span>
                            <input className={styles.input} value={f.mainLift} onChange={set("mainLift")} placeholder="e.g. Squat" />
                        </label>
                        {field("mainLiftKg", "Working weight, kg")}
                    </div>
                    <label className={styles.field}>
                        <span>Progress photo link (optional)</span>
                        <input className={styles.input} type="url" value={f.photoUrl} onChange={set("photoUrl")} placeholder="https://… (Google Drive, iCloud, Dropbox)" />
                    </label>
                    <label className={styles.field}>
                        <span>How did the week go?</span>
                        <textarea className={styles.input} rows={3} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} />
                    </label>
                    <button type="submit" className={styles.primary} disabled={saving}>{saving ? "Sending…" : "Send check-in"}</button>
                </form>
            )}
            <div className={styles.history}>
                <h3>History</h3>
                {!items.length && <p className={styles.muted}>No check-ins yet. Submitting at least 80% of weeks keeps your results guarantee active.</p>}
                {items.map((i) => (
                    <div key={i._id} className={styles.card}>
                        <div className={styles.itemHead}><strong>{fmtDate(i.createdAt)}</strong></div>
                        <p className={styles.muted}>
                            {[
                                i.checkin?.weight != null && `${i.checkin.weight} kg`,
                                i.checkin?.waist != null && `waist ${i.checkin.waist} cm`,
                                i.checkin?.sleepHours != null && `sleep ${i.checkin.sleepHours} h`,
                                i.checkin?.stress != null && `stress ${i.checkin.stress}/10`,
                                i.checkin?.workoutsDone != null && `${i.checkin.workoutsDone}${i.checkin.workoutsPlanned ? `/${i.checkin.workoutsPlanned}` : ""} workouts`,
                                i.checkin?.mainLift && i.checkin?.mainLiftKg != null && `${i.checkin.mainLift} ${i.checkin.mainLiftKg} kg`,
                            ].filter(Boolean).join(" · ")}
                        </p>
                        {i.text && <p>{i.text}</p>}
                        <CoachReply item={i} trainerName={trainerName} />
                    </div>
                ))}
            </div>
        </div>
    );
}

/* =========================================================
   CHAT
========================================================= */

function ChatTab({ items, readOnly, post, trainerName, hours }: { items: Item[]; readOnly: boolean; post: PostFn; trainerName: string; hours: number }) {
    const [text, setText] = useState("");
    const [sending, setSending] = useState(false);

    // Coach answers are stored on the client's message (coachReply); show both in order.
    const thread = items.flatMap((m) => [
        { id: m._id, mine: m.author === "client", text: m.text || "", at: m.createdAt },
        ...(m.coachReply ? [{ id: `${m._id}-r`, mine: false, text: m.coachReply, at: m.coachReplyAt || m.createdAt }] : []),
    ]);
    const waiting = items.length > 0 && !items[items.length - 1].coachReply && items[items.length - 1].author === "client";

    async function send(e: React.FormEvent) {
        e.preventDefault();
        if (!text.trim()) return;
        setSending(true);
        const ok = await post("message", { text });
        setSending(false);
        if (ok) setText("");
    }

    return (
        <div className={styles.chat}>
            <div className={styles.chatList}>
                {!thread.length && <p className={styles.muted}>Say hi to {trainerName}! Replies within {hours} hours.</p>}
                {thread.map((m) => (
                    <div key={m.id} className={m.mine ? styles.msgMine : styles.msgCoach}>
                        <p>{m.text}</p>
                        <span>{m.mine ? "You" : trainerName} · {fmtDateTime(m.at)}</span>
                    </div>
                ))}
                {waiting && <p className={styles.replyPending}>{trainerName} usually replies within {hours} hours.</p>}
            </div>
            {!readOnly && (
                <form className={styles.chatForm} onSubmit={send}>
                    <textarea className={styles.input} rows={2} value={text} maxLength={4000} placeholder={`Message ${trainerName}…`}
                              onChange={(e) => setText(e.target.value)}
                              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(e); } }} />
                    <button type="submit" className={styles.primary} disabled={sending || !text.trim()}>Send</button>
                </form>
            )}
        </div>
    );
}

/* =========================================================
   CALLS
========================================================= */

/** Bookable slots: weekdays, 09:00–18:00 UTC on the hour, 12h to 14 days ahead. */
function buildSlots(busy: string[]) {
    const taken = new Set(busy.map((b) => new Date(b).getTime()));
    const days: Array<{ day: Date; slots: Date[] }> = [];
    const start = Date.now() + 12 * 3600_000;
    for (let d = 0; d < 15; d++) {
        const day = new Date();
        day.setUTCDate(day.getUTCDate() + d);
        day.setUTCHours(0, 0, 0, 0);
        const wd = day.getUTCDay();
        if (wd === 0 || wd === 6) continue;
        const slots: Date[] = [];
        for (let h = 9; h <= 17; h++) {
            const t = new Date(day);
            t.setUTCHours(h);
            if (t.getTime() > start && !taken.has(t.getTime())) slots.push(t);
        }
        if (slots.length) days.push({ day, slots });
    }
    return days;
}

function CallsTab({ enr, items, readOnly, post }: { enr: EnrollmentUI; items: Item[]; readOnly: boolean; post: (p: Record<string, unknown>) => Promise<Item | null> }) {
    const [busy, setBusy] = useState<string[]>([]);
    const [picked, setPicked] = useState<string>("");
    const [type, setType] = useState<"regular" | "extra">(enr.callsRemaining > 0 ? "regular" : "extra");
    const [note, setNote] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        fetch(`/api/coaching/slots?enrollmentId=${enr._id}`, { credentials: "include", cache: "no-store" })
            .then((r) => (r.ok ? r.json() : { busy: [] }))
            .then((d) => setBusy(d.busy || []))
            .catch(() => {});
    }, [enr._id, items.length]);

    const days = useMemo(() => buildSlots(busy), [busy]);
    const hasOnboarding = items.some((i) => i.call?.type === "onboarding" && i.call.status !== "cancelled");
    const left = enr.callsRemaining + enr.extraCallsRemaining;
    const upcoming = items.filter((i) => i.call && new Date(i.call.scheduledAt).getTime() > Date.now() - 3600_000 && i.call.status === "booked");
    const past = items.filter((i) => !upcoming.includes(i));

    async function book() {
        if (!picked) return;
        setSaving(true);
        const ok = await post({ scheduledAt: picked, type: type === "extra" ? "extra" : "regular", text: note });
        setSaving(false);
        if (ok) { setPicked(""); setNote(""); }
    }

    const callTitle = (i: Item) =>
        i.call?.type === "onboarding" ? "Onboarding call" : i.call?.type === "extra" ? "Extra call" : "Coach call";

    return (
        <div className={styles.twoCol}>
            <div className={styles.card}>
                <h3>Book a call</h3>
                <p className={styles.muted}>
                    {left} call{left === 1 ? "" : "s"} left
                    {enr.extraCallsRemaining ? ` (incl. ${enr.extraCallsRemaining} extra 45-min)` : ""}.
                    {!hasOnboarding && enr.callsRemaining > 0 && " Your first call is the 30-min onboarding."}
                    {" "}Times are shown in your local time zone.
                </p>
                {readOnly || left === 0 ? (
                    <p className={styles.notice}>{left === 0 ? "No calls left in your package. You can add an extra call when you renew." : "Booking is unavailable while the program isn't active."}</p>
                ) : (
                    <>
                        {enr.callsRemaining > 0 && enr.extraCallsRemaining > 0 && (
                            <div className={styles.segment}>
                                <button type="button" aria-pressed={type === "regular"} className={type === "regular" ? styles.segActive : styles.seg} onClick={() => setType("regular")}>
                                    {hasOnboarding ? "Coach call (30 min)" : "Onboarding (30 min)"}
                                </button>
                                <button type="button" aria-pressed={type === "extra"} className={type === "extra" ? styles.segActive : styles.seg} onClick={() => setType("extra")}>
                                    Extra call (45 min)
                                </button>
                            </div>
                        )}
                        <div className={styles.slotDays}>
                            {days.map(({ day, slots }) => (
                                <div key={day.toISOString()} className={styles.slotDay}>
                                    <strong>{day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</strong>
                                    <div className={styles.slotRow}>
                                        {slots.map((s) => (
                                            <button key={s.toISOString()} type="button" aria-pressed={picked === s.toISOString()}
                                                    className={picked === s.toISOString() ? styles.slotActive : styles.slot}
                                                    onClick={() => setPicked(s.toISOString())}>
                                                {s.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                        <input className={styles.input} placeholder="What would you like to discuss? (optional)" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} />
                        <button type="button" className={styles.primary} disabled={!picked || saving} onClick={book}>
                            {saving ? "Booking…" : picked ? `Book ${fmtDateTime(picked)}` : "Pick a time"}
                        </button>
                    </>
                )}
            </div>
            <div className={styles.history}>
                <h3>Upcoming</h3>
                {!upcoming.length && <p className={styles.muted}>No calls booked.</p>}
                {upcoming.map((i) => (
                    <div key={i._id} className={styles.card}>
                        <div className={styles.itemHead}><strong>{callTitle(i)}</strong><span>{i.call!.durationMin} min</span></div>
                        <p>{fmtDateTime(i.call!.scheduledAt)}</p>
                        <a className={styles.primary} href={i.call!.meetingUrl} target="_blank" rel="noreferrer">Join video call</a>
                    </div>
                ))}
                {past.length > 0 && <h3>Past</h3>}
                {past.map((i) => (
                    <div key={i._id} className={styles.cardMuted}>
                        <strong>{callTitle(i)}</strong> · {fmtDateTime(i.call?.scheduledAt)}
                    </div>
                ))}
            </div>
        </div>
    );
}

/* =========================================================
   TECHNIQUE
========================================================= */

function TechniqueTab({ enr, items, readOnly, post }: { enr: EnrollmentUI; items: Item[]; readOnly: boolean; post: (p: Record<string, unknown>) => Promise<Item | null> }) {
    const [url, setUrl] = useState("");
    const [exercise, setExercise] = useState("");
    const [text, setText] = useState("");
    const [saving, setSaving] = useState(false);

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setSaving(true);
        const ok = await post({ url, exercise, text });
        setSaving(false);
        if (ok) { setUrl(""); setExercise(""); setText(""); }
    }

    return (
        <div className={styles.twoCol}>
            {!readOnly && (
                <form className={styles.card} onSubmit={submit}>
                    <h3>Send a technique video</h3>
                    <p className={styles.muted}>
                        {enr.videoReviewsRemaining} review{enr.videoReviewsRemaining === 1 ? "" : "s"} left. Upload the video to Google Drive,
                        YouTube (unlisted) or Dropbox and paste the share link. Your coach replies within 48 hours.
                    </p>
                    <label className={styles.field}><span>Exercise</span>
                        <input className={styles.input} value={exercise} maxLength={80} onChange={(e) => setExercise(e.target.value)} placeholder="e.g. Back squat" />
                    </label>
                    <label className={styles.field}><span>Video link</span>
                        <input className={styles.input} type="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
                    </label>
                    <label className={styles.field}><span>What should your coach look at? (optional)</span>
                        <textarea className={styles.input} rows={3} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} />
                    </label>
                    <button type="submit" className={styles.primary} disabled={saving || enr.videoReviewsRemaining <= 0}>
                        {saving ? "Sending…" : "Send for review"}
                    </button>
                </form>
            )}
            <div className={styles.history}>
                <h3>Reviews</h3>
                {!items.length && <p className={styles.muted}>No videos yet.</p>}
                {items.map((i) => (
                    <div key={i._id} className={styles.card}>
                        <div className={styles.itemHead}>
                            <strong>{i.video?.exercise || "Exercise video"}</strong><span>{fmtDate(i.createdAt)}</span>
                        </div>
                        <a href={i.video?.url} target="_blank" rel="noreferrer" className={styles.link}>Open video</a>
                        {i.text && <p>{i.text}</p>}
                        <CoachReply item={i} trainerName={enr.trainerName} />
                    </div>
                ))}
            </div>
        </div>
    );
}

/* =========================================================
   PROGRESS
========================================================= */

function LineChart({ points, unit, label }: { points: Array<{ x: string; y: number }>; unit: string; label: string }) {
    if (points.length < 2)
        return <p className={styles.muted}>{label}: the chart appears after two check-ins with this value.</p>;
    const W = 560, H = 180, P = 28;
    const ys = points.map((p) => p.y);
    const min = Math.min(...ys), max = Math.max(...ys);
    const span = max - min || 1;
    const xy = points.map((p, i) => [P + (i * (W - 2 * P)) / (points.length - 1), H - P - ((p.y - min) / span) * (H - 2 * P)]);
    const diff = Math.round((ys[ys.length - 1] - ys[0]) * 10) / 10;
    return (
        <figure className={styles.chart}>
            <figcaption><strong>{label}</strong> {diff > 0 ? "+" : ""}{diff} {unit} since first check-in</figcaption>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label} over time`}>
                <polyline fill="none" stroke="var(--primary-color)" strokeWidth="2.5" points={xy.map((p) => p.join(",")).join(" ")} />
                {xy.map(([x, y], i) => (
                    <g key={i}>
                        <circle cx={x} cy={y} r="4" fill="var(--primary-color)" />
                        <text x={x} y={y - 9} fontSize="11" textAnchor="middle" fill="#334155">{points[i].y}</text>
                        <text x={x} y={H - 6} fontSize="10" textAnchor="middle" fill="#94A3B8">{points[i].x}</text>
                    </g>
                ))}
            </svg>
        </figure>
    );
}

function ProgressTab({ items }: { items: Item[] }) {
    const chrono = [...items].reverse();
    const label = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
    const weight = chrono.filter((i) => i.checkin?.weight != null).map((i) => ({ x: label(i.createdAt), y: i.checkin!.weight! }));
    const lift = chrono.filter((i) => i.checkin?.mainLiftKg != null).map((i) => ({ x: label(i.createdAt), y: i.checkin!.mainLiftKg! }));
    const waist = chrono.filter((i) => i.checkin?.waist != null).map((i) => ({ x: label(i.createdAt), y: i.checkin!.waist! }));
    const photos = chrono.filter((i) => i.checkin?.photoUrl);
    const liftName = chrono.find((i) => i.checkin?.mainLift)?.checkin?.mainLift;

    if (!items.length) return <p className={styles.muted}>Your progress charts are built from weekly check-ins. Send your first one to start.</p>;

    return (
        <div className={styles.progress}>
            <LineChart points={weight} unit="kg" label="Body weight" />
            <LineChart points={waist} unit="cm" label="Waist" />
            <LineChart points={lift} unit="kg" label={liftName ? `Working weight · ${liftName}` : "Working weight"} />
            <div className={styles.card}>
                <h3>Before / after</h3>
                {photos.length ? (
                    <div className={styles.photos}>
                        <a href={photos[0].checkin!.photoUrl} target="_blank" rel="noreferrer">Before · {fmtDate(photos[0].createdAt)}</a>
                        {photos.length > 1 && (
                            <a href={photos[photos.length - 1].checkin!.photoUrl} target="_blank" rel="noreferrer">
                                Latest · {fmtDate(photos[photos.length - 1].createdAt)}
                            </a>
                        )}
                    </div>
                ) : (
                    <p className={styles.muted}>Add a photo link to your check-ins to compare before and after.</p>
                )}
            </div>
        </div>
    );
}
