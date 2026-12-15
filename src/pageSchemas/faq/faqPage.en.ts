import { PageSchema } from "@/components/constructor/page-render/types";
import { COMPANY_NAME, COMPANY_EMAIL } from "@/resources/constants";

const faqSchema: PageSchema = {
    meta: {
        title: `FAQ — ${COMPANY_NAME} Training Platform`,
        description: `Frequently asked questions about coaching packages with ${COMPANY_NAME} — coaches, plan updates, check-ins, payments and guarantees.`,
        keywords: [
            "fitness program FAQ",
            "personal training program online",
            "coach-made workout program",
            "fitness PDF program",
            "specialist training plan",
        ],
        canonical: "/faq",
        ogImage: {
            title: `${COMPANY_NAME} — Training FAQ`,
            description:
                "Answers to common questions about coaching packages, coaches and payments.",
            bg: "#111827",
            color: "#ffffff",
        },
    },

    blocks: [
        {
            type: "faq",
            items: [
                {
                    question: `What is ${COMPANY_NAME}?`,
                    answer: `${COMPANY_NAME} is an online coaching platform. You choose a coaching package and a certified coach, and your coach guides you for 3, 6 or 12 months: training plan, nutrition, weekly check-ins and plan updates every 4 weeks. One-time PDF plans are available too.`,
                },
                {
                    question: "What's included in a coaching package?",
                    answer:
                        "Coaching 3 includes an intake questionnaire and a 30-minute onboarding call, a training plan reviewed every 4 weeks, a nutrition plan with macros, weekly check-ins with coach feedback and chat with your coach. Transformation 6 adds technique video reviews (up to 4 a month) and a monthly call. Elite 12 adds Elite coaches only, calls twice a month and priority chat.",
                },
                {
                    question: "How does it work?",
                    answer:
                        "Choose a program (or take the 2-minute quiz), pick a coach, fill in a short questionnaire and pay. Your account is created at payment. Your coach contacts you within 24 hours to book the onboarding call, and then you train with weekly check-ins.",
                },
                {
                    question: "How often will my plan be updated?",
                    answer:
                        "Every 4 weeks. Your coach reviews your check-ins and builds the next 4-week block. You can always see the current block and the archive in your coaching cabinet.",
                },
                {
                    question: "How fast does my coach reply?",
                    answer:
                        "Chat messages: within 24 hours (within 12 hours with Elite coaches). Weekly check-ins: within 48 hours.",
                },
                {
                    question: "Can I pay in installments?",
                    answer:
                        "For packages from €400 you can pay in 3 monthly installments when this option is shown at checkout. We remind you 3 days before each payment. You can also use your account balance and pay the rest by card in one payment.",
                },
                {
                    question: "What is the results guarantee?",
                    answer:
                        "If you submit at least 80% of your weekly check-ins and don't reach the progress agreed with your coach, your coach works with you for an extra month free of charge.",
                },
                {
                    question: "Can I pause my program?",
                    answer:
                        "Yes — for a vacation or illness you can pause for up to 4 weeks per package, right from your coaching cabinet. Your end date moves by the length of the pause.",
                },
                {
                    question: "Can I switch coaches?",
                    answer:
                        "Yes. One coach switch per package is free — just contact support and we'll move you to another coach of the same level.",
                },
                {
                    question: "What happens when my package ends?",
                    answer:
                        "There's no automatic renewal. 14 days before the end you get an offer to continue with 10% off your next package. Your plans and progress history stay in your account.",
                },
                {
                    question: "Can I choose a specific trainer?",
                    answer:
                        "Yes. Browse our coaches by specialty, level (Standard, Senior, Elite) and rating, and start with the one that fits your goals.",
                },
                {
                    question: "Can the program be adapted for injuries or limitations?",
                    answer:
                        "Yes. Add your limitations in the questionnaire and your coach adapts exercise selection, with joint-friendly swaps where needed.",
                },
                {
                    question: "What is my account balance for?",
                    answer:
                        "Your balance is an optional way to pay. You can top up in your profile and use it for any package, alone or together with a card payment.",
                },
                {
                    question: "How can I contact support?",
                    answer:
                        `You can reach our support team anytime via the contact page or by email at ${COMPANY_EMAIL}. We reply within 48 hours, usually much sooner.`,
                },
            ],
        },

        {
            type: "custom",
            component: "TextWithButton",
            title: "Still Have Questions?",
            description:
                "Our support team is happy to help you choose the right specialist and plan for your goals.",
            buttonText: "Contact Support",
            buttonLink: "/contact-us",
        },
    ],
};

export default faqSchema;
