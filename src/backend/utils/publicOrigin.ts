import type { NextRequest } from "next/server";

/**
 * Public origin of the site, used for payment return and webhook URLs.
 *
 * Behind a reverse proxy (self-hosted `next start`) req.nextUrl.origin is the internal
 * address (https://localhost:3000), which the payment provider cannot reach,
 * so the configured APP_URL wins in production.
 */
export function getPublicOrigin(req: NextRequest): string {
    const configured = process.env.APP_URL?.trim().replace(/\/+$/, "");
    if (process.env.NODE_ENV === "production" && configured) return configured;
    return req.nextUrl.origin;
}
