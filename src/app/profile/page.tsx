import { Suspense } from "react";
import Profile from "@/components/widgets/profile/Profile";

export default function AccountPage() {
    return (
        <Suspense fallback={null}>
            <Profile />
        </Suspense>
    );
}
