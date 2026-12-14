import { Suspense } from "react";
import type { Metadata } from "next";
import MyProgram from "@/components/widgets/my-program/MyProgram";

export const metadata: Metadata = {
    title: "My program",
    robots: { index: false },
};

export default function Page() {
    return (
        <Suspense fallback={null}>
            <MyProgram />
        </Suspense>
    );
}
