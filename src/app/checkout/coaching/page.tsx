import type { Metadata } from "next";
import CoachingCheckout from "@/components/widgets/checkout/CoachingCheckout";

export const metadata: Metadata = {
    title: "Checkout",
    robots: { index: false },
};

export default function Page() {
    return <CoachingCheckout />;
}
