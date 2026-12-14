import { media } from "@/resources/media";

export type ExpertProfile = {
    headline: string;
    about: string[];
    philosophy: string;
    achievements: string[];
};

export type Expert = {
    id: string;
    slug: string;
    avatar: keyof typeof media;
    username: string;
    rating: number;
    subtitle: string;
    experience: string;
    education: string;
    experienceLevel: "beginner" | "intermediate" | "advanced";
    itemsCount: number;
    bio: string;
    categories: string[];
    specialties: string[];
    profile: ExpertProfile;
    /** Pricing level: Standard ×1, Senior ×1.4, Elite ×2 (see src/data/coaching.ts). */
    level?: "standard" | "senior" | "elite";
    /** Max coaching clients per month; spots left = clientLimit − activeClients. */
    clientLimit?: number;
    activeClients?: number;
};