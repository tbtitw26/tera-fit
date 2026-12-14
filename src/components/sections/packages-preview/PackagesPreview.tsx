import React from "react";
import Link from "next/link";
import styles from "./PackagesPreview.module.scss";
import PackagesGrid from "@/components/features/packages/PackagesGrid";
import type { PackageId } from "@/data/coaching";

interface PackagesPreviewProps {
    eyebrow?: string;
    title: string;
    description?: string;
    packageIds?: PackageId[];
    linkText?: string;
    link?: string;
}

export default function PackagesPreview({
    eyebrow,
    title,
    description,
    packageIds,
    linkText = "See all plans",
    link = "/pricing",
}: PackagesPreviewProps) {
    return (
        <section className={styles.section}>
            <div className={styles.header}>
                {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
                <h2 className={styles.title}>{title}</h2>
                {description && <p className={styles.description}>{description}</p>}
            </div>

            <PackagesGrid packageIds={packageIds} />

            <div className={styles.more}>
                <Link href={link} className={styles.moreLink}>
                    {linkText}
                </Link>
            </div>
        </section>
    );
}
