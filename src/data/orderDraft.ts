import type { PackageId, UpsellId } from "@/data/coaching";

/** Order form → checkout hand-off, kept in localStorage so a guest can sign up on the payment step. */
export type OrderDraft = {
    packageId: PackageId;
    trainerId: string;
    upsells: UpsellId[];
    partner?: { name?: string; email?: string };
    intake: {
        goal: string;
        experience: string;
        currentWeight?: number;
        targetWeight?: number;
        targetTimeline?: string;
        focusAreas: string[];
        daysPerWeek: string;
        sessionMinutes: string;
        equipment: string;
        limitations?: string;
        comment?: string;
    };
    renewFromId?: string;
    upgradeFromId?: string;
    quizId?: string;
    savedAt: string;
};

export const ORDER_DRAFT_KEY = "terafit_order_draft";
export const QUIZ_STORAGE_KEY = "terafit_quiz";

export function saveOrderDraft(draft: OrderDraft) {
    localStorage.setItem(ORDER_DRAFT_KEY, JSON.stringify(draft));
}

export function loadOrderDraft(): OrderDraft | null {
    try {
        const raw = localStorage.getItem(ORDER_DRAFT_KEY);
        return raw ? (JSON.parse(raw) as OrderDraft) : null;
    } catch {
        return null;
    }
}

export function clearOrderDraft() {
    localStorage.removeItem(ORDER_DRAFT_KEY);
}
