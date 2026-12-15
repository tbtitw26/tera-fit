import type { media } from "@/resources/media";

export type ClientReview = {
    name: string;
    image: keyof typeof media;
    text: string;
    rating?: number;
};

/**
 * Client reviews shown on the Plans page (TestimonialsSlider).
 *
 * Add only real reviews from coaching clients, with their consent. The section stays
 * hidden while this list is empty. Photos: review1..review13 in src/resources/media.ts.
 */
export const CLIENT_REVIEWS: ClientReview[] = [];
