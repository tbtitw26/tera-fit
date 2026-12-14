import type { Metadata } from "next";
import { COMPANY_NAME } from "@/resources/constants";

import HeroSection from "@/components/constructor/hero/Hero";
import ValuesIcons from "@/components/constructor/values-icons/ValuesIcons";
import Grid from "@/components/constructor/grid/Grid";
import FAQ from "@/components/constructor/faq/FAQ";
import PromoFeatureCard from "@/components/features/promo-card/PromoFeatureCard";
import InfoBlock from "@/components/constructor/Info-block/InfoBlock";
import Cta from "@/components/constructor/cta/Cta";
import HowItWorksSection from "@/components/sections/how-it-works-section/HowItWorksSection";
import PackagesPreview from "@/components/sections/packages-preview/PackagesPreview";
import EliteTrainers from "@/components/sections/elite-trainers/EliteTrainers";
import PdfVsCoaching from "@/components/sections/pdf-vs-coaching/PdfVsCoaching";

export const metadata: Metadata = {
    title: `${COMPANY_NAME} — Personal Coaching Programs`,
    description:
        "Coaching packages for 3, 6 or 12 months with a personal trainer: training plan, nutrition, weekly check-ins and plan updates every 4 weeks.",
    alternates: { canonical: "/" },
};

export default function HomePage() {
    return (
        <>
            {/* HERO */}
            <HeroSection
                title={
                    <>
                        Your Coach for the Next 12 Weeks — <span>plan, check-ins, results</span>
                    </>
                }
                description="Personal trainer guides you: training plan, nutrition, weekly check-ins, plan updates every 4 weeks"
                primaryCta={{ text: "Choose Your Program", link: "/pricing" }}
                secondaryCta={{ text: "Take the 2-min Quiz", link: "/get-started" }}
                image="image1"
                badge={{
                    label: "Coach-Led",
                    title: "Weekly Check-ins With Your Coach",
                }}
            />

            {/* WHY CHOOSE US */}
            <ValuesIcons
                tagline="WHY FIT PLATFORM"
                title="Coaching That Keeps You on Track"
                description="A real coach, a plan that changes with you, and clear accountability."
                values={[
                    {
                        title: "Coach Support",
                        description: "Chat with your coach and get feedback on every weekly check-in.",
                        icon: "community",
                    },
                    {
                        title: "Plan Updates",
                        description: "Your coach reviews and adjusts your training plan every 4 weeks.",
                        icon: "path",
                    },
                    {
                        title: "Nutrition Included",
                        description: "A nutrition plan and macros built around your goal and routine.",
                        icon: "chef",
                    },
                    {
                        title: "Results Guarantee",
                        description: "Stick to your check-ins and miss the agreed progress — get an extra month free.",
                        icon: "shield",
                    },
                ]}
            />

            {/* PACKAGES PREVIEW */}
            <PackagesPreview
                eyebrow="COACHING PLANS"
                title="Choose Your Coaching Plan"
                description="Three, six or twelve months with a personal coach. Prices include VAT."
                packageIds={["coaching3", "transformation6", "elite12"]}
            />

            <HowItWorksSection
                label="PROCESS"
                title="How It Works"
                description="From choosing a plan to your first check-in in a few days."
                steps={[
                    {
                        icon: "priceTag",
                        title: "Choose a Program",
                        description: "Pick a 3, 6 or 12-month coaching plan, or take the quiz for a recommendation.",
                    },
                    {
                        icon: "community",
                        title: "Pick a Trainer",
                        description: "Choose a coach by specialty, level and rating — or let us match you.",
                    },
                    {
                        icon: "call",
                        title: "Onboarding Call",
                        description: "Fill out the intake form and meet your coach on a 30-minute call.",
                    },
                    {
                        icon: "calendar",
                        title: "Train With Weekly Check-ins",
                        description: "Follow your plan, send weekly check-ins, and get it updated every 4 weeks.",
                    },
                ]}
            />

            {/* WHAT YOU GET */}
            <Grid columns={2} gap="2rem">
                <InfoBlock
                    variant="dark"
                    title="Your Personal Coach"
                    badge="COACH-LED"
                    icon="community"
                    description="One certified coach works with you for the whole package."
                    bullets={[
                        "Intake questionnaire and onboarding call",
                        "Feedback on every weekly check-in",
                        "Chat with replies within 24 hours",
                    ]}
                    buttonText="Meet the Trainers"
                    buttonLink="/trainers"
                />
                <InfoBlock
                    variant="light"
                    title="A Plan That Adapts"
                    badge="UPDATED EVERY 4 WEEKS"
                    icon="path"
                    description="Your plan changes as you progress, not when you get stuck."
                    bullets={[
                        "Exercises, sets, reps and rest times",
                        "Nutrition plan and macros",
                        "Joint-friendly swaps when something hurts",
                    ]}
                    buttonText="Choose a Plan"
                    buttonLink="/pricing"
                />
            </Grid>

            <EliteTrainers />

            <PromoFeatureCard
                icon="community"
                title="Certified Trainers, Real Accountability"
                description="Every coach reviews your goals, limitations, equipment and schedule before building your plan. Each week they read your check-in, answer your questions and adjust the plan when progress stalls."
                actionText="Meet Trainers"
                actionLink="/trainers"
                image="image2"
                imagePosition="right"
            />

            <PdfVsCoaching />

            {/* FINAL CTA */}
            <Cta
                title="Start Training With a Coach"
                description="Choose a plan, pick your trainer and book your onboarding call this week."
                buttonText="Choose Your Program"
                link="/pricing"
            />

            {/* FAQ */}
            <FAQ
                items={[
                    {
                        question: "What's included in a coaching package?",
                        answer:
                            "A personal training plan, a nutrition plan with macros, an onboarding call, weekly check-ins with coach feedback, chat with your coach and plan updates every 4 weeks. Longer packages add technique video reviews and regular calls.",
                    },
                    {
                        question: "What is the results guarantee?",
                        answer:
                            "Submit at least 80% of your weekly check-ins and don't hit the agreed progress — your coach works with you for an extra month free.",
                    },
                    {
                        question: "How fast does my coach reply?",
                        answer:
                            "Within 24 hours on every coaching package. Elite coaches and the Elite 12 package include priority chat with replies within 12 hours.",
                    },
                    {
                        question: "Can I choose a specific trainer?",
                        answer:
                            "Yes. Browse our trainers, compare specialties, experience and ratings, and pick the one you want. If you prefer, we'll match you based on your goal.",
                    },
                    {
                        question: "Do I need an account to start?",
                        answer:
                            "No. Choose a plan and a trainer first — your account is created when you pay.",
                    },
                ]}
            />
        </>
    );
}
