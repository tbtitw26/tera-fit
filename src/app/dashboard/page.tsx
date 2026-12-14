import { Suspense } from "react";
import type { Metadata } from "next";
import OrderForm from "@/components/widgets/order-form/OrderForm";

export const metadata: Metadata = {
    title: "Start your program",
    description: "Choose a coaching package and a coach, tell us about your goal and pay in one step.",
    alternates: { canonical: "/dashboard" },
};

export default function Page() {
    return (
        <Suspense fallback={null}>
            <OrderForm />
        </Suspense>
    );
}
