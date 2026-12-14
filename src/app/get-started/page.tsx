import type { Metadata } from "next";
import { COMPANY_NAME } from "@/resources/constants";
import ProgramQuiz from "@/components/widgets/quiz/ProgramQuiz";

export const metadata: Metadata = {
    title: `Find your program — 2-minute quiz | ${COMPANY_NAME}`,
    description:
        "Answer 7 quick questions about your goal, experience and schedule. Get a coaching package and trainers matched to you — no sign-up needed.",
    alternates: { canonical: "/get-started" },
};

export default function GetStartedPage() {
    return <ProgramQuiz />;
}
