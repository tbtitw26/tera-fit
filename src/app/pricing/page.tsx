"use client";

import FAQ from "@/components/constructor/faq/FAQ";
import TestimonialsSlider from "@/components/constructor/testimonials-slider/TestimonialsSlider";
import PromoSection from "@/components/sections/promo-section/PromoSection";
import PackagesGrid from "@/components/features/packages/PackagesGrid";
import PackageComparison from "@/components/features/packages/PackageComparison";
import GuaranteeBlock from "@/components/features/packages/GuaranteeBlock";
import { CLIENT_REVIEWS } from "@/components/features/packages/clientReviews";
import {
    INSTALLMENTS_COUNT,
    INSTALLMENTS_ENABLED,
    INSTALLMENTS_MIN_PRICE,
    RENEWAL_DISCOUNT,
    RENEWAL_WINDOW_DAYS,
    TRAINER_LEVELS,
} from "@/data/coaching";
import { useFormatPrice } from "@/components/features/packages/useFormatPrice";

export default function PricingPage() {
    const formatPrice = useFormatPrice();

    const faq = [
        {
            question: "What's included in a coaching package?",
            answer:
                "Every coaching package includes an intake questionnaire and onboarding call, a personal training plan, a nutrition plan with macros, weekly check-ins with coach feedback and chat with your coach. Transformation 6 adds technique video reviews and a monthly call; Elite 12 adds calls twice a month and priority chat.",
        },
        {
            question: "How often is my plan updated?",
            answer:
                "Your coach reviews and updates your training plan every 4 weeks, based on your check-ins. Smaller adjustments can happen in between if something isn't working.",
        },
        {
            question: "How fast does my coach reply?",
            answer: `Within ${TRAINER_LEVELS.standard.chatReplyHours} hours on every coaching package. Elite coaches and Elite 12 include priority chat with replies within ${TRAINER_LEVELS.elite.chatReplyHours} hours.`,
        },
        {
            question: "Can I pay in installments?",
            answer: INSTALLMENTS_ENABLED
                ? `Yes. Plans from ${formatPrice(INSTALLMENTS_MIN_PRICE)} can be paid in ${INSTALLMENTS_COUNT} installments. The option is shown at checkout.`
                : "Not yet — packages are paid in full at checkout. We'll show the installment option on eligible plans once it's available.",
        },
        {
            question: "Can I pause my package?",
            answer:
                "Yes — for holidays, illness or injury you can pause for up to 4 weeks per package. Your remaining weeks are kept for when you return.",
        },
        {
            question: "Can I switch coaches?",
            answer:
                "Yes. One coach switch per package is free. Contact support and we'll move you to another coach of the same level; your plan and check-in history move with you.",
        },
        {
            question: "What happens when my package ends?",
            answer: `Coaching stops automatically — there's no auto-renewal. ${RENEWAL_WINDOW_DAYS} days before the end you'll get an offer to continue with ${Math.round(
                RENEWAL_DISCOUNT * 100
            )}% off your next package, and you keep your plan to train on your own.`,
        },
        {
            question: "Which currencies can I pay in?",
            answer: "EUR, GBP and USD. Switch the currency in the header — prices update everywhere on the site.",
        },
    ];

    return (
        <>
            <PromoSection
                eyebrow="Plans"
                title="Coaching Packages With a"
                highlight="Personal Trainer"
                description="Three, six or twelve months with a coach who builds your plan, reads your weekly check-ins and updates the plan every 4 weeks. Prices include VAT."
            />

            <PackagesGrid showLevelToggle />

            <GuaranteeBlock />

            {CLIENT_REVIEWS.length > 0 && (
                <TestimonialsSlider
                    label="Reviews"
                    title="What Our Clients Say"
                    description="Feedback from people who trained with our coaches."
                    testimonials={CLIENT_REVIEWS}
                />
            )}

            <PackageComparison />

            <FAQ title="Questions About Plans" items={faq} />
        </>
    );
}
