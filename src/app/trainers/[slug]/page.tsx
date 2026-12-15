import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { experts, getExpertBySlug } from "@/data/experts";
import ExpertProfile from "@/components/extra/experts/expert-profile/ExpertProfile";
import { COMPANY_NAME } from "@/resources/constants";

type PageProps = {
    params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
    return experts.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug } = await params;
    const expert = getExpertBySlug(slug);
    const brand = COMPANY_NAME || "Tera Fit";

    if (!expert) {
        return { title: `Coach not found | ${brand}` };
    }

    return {
        title: `${expert.username} — ${expert.subtitle} coach | ${brand}`,
        description: `${expert.bio} Start a coaching package with ${expert.username} on ${brand}.`,
    };
}

export default async function Page({ params }: PageProps) {
    const { slug } = await params;
    const expert = getExpertBySlug(slug);

    if (!expert) {
        notFound();
    }

    return <ExpertProfile expert={expert} />;
}
