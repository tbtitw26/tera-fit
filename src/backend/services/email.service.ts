import { sendEmail } from "@/backend/utils/sendEmail";
import { ENV } from "@/backend/config/env";

import {
    COMPANY_NAME,
    COMPANY_ADDRESS,
    COMPANY_PHONE,
    COMPANY_LEGAL_NAME,
    COMPANY_NUMBER,
    COMPANY_EMAIL,
} from "@/resources/constants";

export const emailService = {
    async sendWelcomeEmail(data: {
        email: string;
        firstName: string;
    }) {
        const companyName = COMPANY_NAME || "Website";
        const appUrl = ENV.APP_URL || "http://localhost:3000";

        const subject = `Welcome to ${companyName} 🎉`;

        const text = `
Hi ${data.firstName},

Thank you for registering at ${companyName}.
Your account has been successfully created.

You can now sign in and start using the platform.

${COMPANY_EMAIL ? `Support email: ${COMPANY_EMAIL}` : ""}
${COMPANY_PHONE ? `Phone: ${COMPANY_PHONE}` : ""}
${COMPANY_ADDRESS ? `Address: ${COMPANY_ADDRESS}` : ""}

Best regards,
${companyName} Team
        `.trim();

        const html = `
        <div style="font-family: Arial, sans-serif; background:#f4faff; padding:20px; color:#333;">
          <div style="max-width:600px; margin:auto; background:#fff; border-radius:8px; padding:30px; box-shadow:0 4px 10px rgba(0,0,0,0.05);">
            
            <h2 style="color:#007BFF; text-align:center; margin-bottom:24px;">
              Welcome to ${escapeHtml(companyName)} 🎉
            </h2>

            <p style="font-size:16px; line-height:1.6;">
              Hi <strong>${escapeHtml(data.firstName)}</strong>,
            </p>

            <p style="font-size:16px; line-height:1.6;">
              Thank you for registering at <strong>${escapeHtml(companyName)}</strong>.
              Your account has been successfully created.
            </p>

            <p style="font-size:16px; line-height:1.6;">
              You can now sign in and start using the platform.
            </p>

            <div style="text-align:center; margin:30px 0;">
              <a
                href="${escapeHtml(appUrl)}"
                style="background:#007BFF; color:#fff; text-decoration:none; padding:12px 24px; border-radius:6px; font-weight:bold; display:inline-block;"
              >
                Open ${escapeHtml(companyName)}
              </a>
            </div>

            ${
            COMPANY_EMAIL || COMPANY_PHONE || COMPANY_ADDRESS
                ? `
            <div style="margin-top:24px; padding:16px; background:#f8fbff; border-radius:8px;">
              <p style="margin:0 0 10px; font-size:14px; font-weight:bold;">
                Contact details
              </p>

              ${
                    COMPANY_EMAIL
                        ? `<p style="margin:4px 0; font-size:14px;">Email: ${escapeHtml(COMPANY_EMAIL)}</p>`
                        : ""
                }

              ${
                    COMPANY_PHONE
                        ? `<p style="margin:4px 0; font-size:14px;">Phone: ${escapeHtml(COMPANY_PHONE)}</p>`
                        : ""
                }

              ${
                    COMPANY_ADDRESS
                        ? `<p style="margin:4px 0; font-size:14px;">Address: ${escapeHtml(COMPANY_ADDRESS)}</p>`
                        : ""
                }
            </div>
            `
                : ""
        }

            <hr style="margin:20px 0; border:none; border-top:1px solid #eee;" />

            <p style="font-size:14px; color:#777; text-align:center; margin:0 0 8px;">
              © ${new Date().getFullYear()} ${escapeHtml(companyName)} – All rights reserved.
            </p>

            ${
            COMPANY_LEGAL_NAME || COMPANY_NUMBER
                ? `
            <p style="font-size:13px; color:#999; text-align:center; margin:0;">
              ${COMPANY_LEGAL_NAME ? escapeHtml(COMPANY_LEGAL_NAME) : ""}
              ${
                    COMPANY_LEGAL_NAME && COMPANY_NUMBER
                        ? " · "
                        : ""
                }
              ${
                    COMPANY_NUMBER
                        ? `Company No. ${escapeHtml(COMPANY_NUMBER)}`
                        : ""
                }
            </p>
            `
                : ""
        }

          </div>
        </div>
        `;

        return await sendEmail(data.email, subject, text, html);
    },

    async sendOrderConfirmationEmail(data: {
        email: string;
        firstName?: string;
        subject: string;
        summaryTitle?: string;
        summaryLines: string[];
        amountLabel: string;
        amountValue: string;
        transactionDate: Date | string;
    }) {
        const companyName = COMPANY_NAME || "Website";
        const customerName = data.firstName?.trim() || "there";
        const formattedDate = new Date(data.transactionDate).toLocaleString("en-GB", {
            year: "numeric",
            month: "short",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
        });

        const text = `
Hi ${customerName},

Your transaction with ${companyName} was completed successfully.

${data.summaryLines.join("\n")}
${data.amountLabel}: ${data.amountValue}
Transaction date: ${formattedDate}

${COMPANY_EMAIL ? `Support email: ${COMPANY_EMAIL}` : ""}
${COMPANY_PHONE ? `Phone: ${COMPANY_PHONE}` : ""}

Best regards,
${companyName} Team
        `.trim();

        const html = `
        <div style="font-family: Arial, sans-serif; background:#f4faff; padding:20px; color:#333;">
          <div style="max-width:600px; margin:auto; background:#fff; border-radius:8px; padding:30px; box-shadow:0 4px 10px rgba(0,0,0,0.05);">
            <h2 style="color:#007BFF; text-align:center; margin-bottom:24px;">
              ${escapeHtml(data.subject)}
            </h2>

            <p style="font-size:16px; line-height:1.6;">
              Hi <strong>${escapeHtml(customerName)}</strong>,
            </p>

            <p style="font-size:16px; line-height:1.6;">
              Your transaction with <strong>${escapeHtml(companyName)}</strong> was completed successfully.
            </p>

            <div style="margin:24px 0; padding:18px; background:#f8fbff; border-radius:8px;">
              <p style="margin:0 0 12px; font-size:15px; font-weight:700;">
                ${escapeHtml(data.summaryTitle || "Order summary")}
              </p>
              <ul style="margin:0; padding-left:18px;">
                ${data.summaryLines
                    .map(
                        (line) =>
                            `<li style="margin:0 0 8px; font-size:14px; line-height:1.5;">${escapeHtml(line)}</li>`
                    )
                    .join("")}
              </ul>
            </div>

            <table style="width:100%; border-collapse:collapse; margin-bottom:24px;">
              <tbody>
                <tr>
                  <td style="padding:8px 0; font-size:14px; color:#666;">${escapeHtml(data.amountLabel)}</td>
                  <td style="padding:8px 0; font-size:14px; text-align:right; font-weight:700;">${escapeHtml(data.amountValue)}</td>
                </tr>
                <tr>
                  <td style="padding:8px 0; font-size:14px; color:#666;">Transaction date</td>
                  <td style="padding:8px 0; font-size:14px; text-align:right;">${escapeHtml(formattedDate)}</td>
                </tr>
              </tbody>
            </table>

            ${
                COMPANY_EMAIL || COMPANY_PHONE || COMPANY_ADDRESS
                    ? `
            <div style="margin-top:24px; padding:16px; background:#f8fbff; border-radius:8px;">
              <p style="margin:0 0 10px; font-size:14px; font-weight:bold;">Support</p>
              ${COMPANY_EMAIL ? `<p style="margin:4px 0; font-size:14px;">Email: ${escapeHtml(COMPANY_EMAIL)}</p>` : ""}
              ${COMPANY_PHONE ? `<p style="margin:4px 0; font-size:14px;">Phone: ${escapeHtml(COMPANY_PHONE)}</p>` : ""}
              ${COMPANY_ADDRESS ? `<p style="margin:4px 0; font-size:14px;">Address: ${escapeHtml(COMPANY_ADDRESS)}</p>` : ""}
            </div>
            `
                    : ""
            }

            <hr style="margin:20px 0; border:none; border-top:1px solid #eee;" />
            <p style="font-size:14px; color:#777; text-align:center; margin:0 0 8px;">
              © ${new Date().getFullYear()} ${escapeHtml(companyName)} – All rights reserved.
            </p>
            ${
                COMPANY_LEGAL_NAME || COMPANY_NUMBER
                    ? `
            <p style="font-size:13px; color:#999; text-align:center; margin:0;">
              ${COMPANY_LEGAL_NAME ? escapeHtml(COMPANY_LEGAL_NAME) : ""}
              ${COMPANY_LEGAL_NAME && COMPANY_NUMBER ? " · " : ""}
              ${COMPANY_NUMBER ? `Company No. ${escapeHtml(COMPANY_NUMBER)}` : ""}
            </p>
            `
                    : ""
            }
          </div>
        </div>
        `;

        return await sendEmail(data.email, data.subject, text, html);
    },
    async sendPlanReadyEmail(data: {
        email: string;
        firstName?: string;
        orderId: string;
        category: string;
    }) {
        const companyName = COMPANY_NAME || "Website";
        const appUrl = ENV.APP_URL || "http://localhost:3000";
        const customerName = data.firstName?.trim() || "there";

        const subject = `Your training program is ready!`;

        const text = `
Hi ${customerName},

Great news! Your ${data.category} program has been completed by your trainer and is now ready to download.

Log in to your dashboard to download your PDF:
${appUrl}/dashboard

Order ID: #${data.orderId.slice(-6)}

${COMPANY_EMAIL ? `Support email: ${COMPANY_EMAIL}` : ""}
${COMPANY_PHONE ? `Phone: ${COMPANY_PHONE}` : ""}

Best regards,
${companyName} Team
        `.trim();

        const html = `
        <div style="font-family: Arial, sans-serif; background:#f4faff; padding:20px; color:#333;">
          <div style="max-width:600px; margin:auto; background:#fff; border-radius:8px; padding:30px; box-shadow:0 4px 10px rgba(0,0,0,0.05);">
            <h2 style="color:#007BFF; text-align:center; margin-bottom:24px;">
              Your Program Is Ready!
            </h2>

            <p style="font-size:16px; line-height:1.6;">
              Hi <strong>${escapeHtml(customerName)}</strong>,
            </p>

            <p style="font-size:16px; line-height:1.6;">
              Great news! Your <strong>${escapeHtml(data.category)}</strong> program has been completed by your trainer and is now ready to download.
            </p>

            <div style="text-align:center; margin:30px 0;">
              <a
                href="${escapeHtml(appUrl)}/dashboard"
                style="background:#007BFF; color:#fff; text-decoration:none; padding:14px 28px; border-radius:6px; font-weight:bold; display:inline-block; font-size:16px;"
              >
                Download Your Program
              </a>
            </div>

            <div style="margin:24px 0; padding:16px; background:#f0f9f0; border-radius:8px; border-left:4px solid #28a745;">
              <p style="margin:0; font-size:14px; color:#333;">
                <strong>Order ID:</strong> #${escapeHtml(data.orderId.slice(-6))}
              </p>
            </div>

            ${
            COMPANY_EMAIL || COMPANY_PHONE
                ? `
            <div style="margin-top:24px; padding:16px; background:#f8fbff; border-radius:8px;">
              <p style="margin:0 0 10px; font-size:14px; font-weight:bold;">Support</p>
              ${COMPANY_EMAIL ? `<p style="margin:4px 0; font-size:14px;">Email: ${escapeHtml(COMPANY_EMAIL)}</p>` : ""}
              ${COMPANY_PHONE ? `<p style="margin:4px 0; font-size:14px;">Phone: ${escapeHtml(COMPANY_PHONE)}</p>` : ""}
            </div>
            `
                : ""
        }

            <hr style="margin:20px 0; border:none; border-top:1px solid #eee;" />
            <p style="font-size:14px; color:#777; text-align:center; margin:0 0 8px;">
              &copy; ${new Date().getFullYear()} ${escapeHtml(companyName)} &ndash; All rights reserved.
            </p>
            ${
            COMPANY_LEGAL_NAME || COMPANY_NUMBER
                ? `
            <p style="font-size:13px; color:#999; text-align:center; margin:0;">
              ${COMPANY_LEGAL_NAME ? escapeHtml(COMPANY_LEGAL_NAME) : ""}
              ${COMPANY_LEGAL_NAME && COMPANY_NUMBER ? " &middot; " : ""}
              ${COMPANY_NUMBER ? `Company No. ${escapeHtml(COMPANY_NUMBER)}` : ""}
            </p>
            `
                : ""
        }
          </div>
        </div>
        `;

        return await sendEmail(data.email, subject, text, html);
    },

    /* =========================================================
       COACHING EMAILS
    ========================================================= */

    /** After payment: receipt, package contents, onboarding call booking. */
    async sendPackageWelcomeEmail(data: {
        email: string;
        firstName?: string;
        packageTitle: string;
        packageType: "one_time" | "coaching";
        trainerName: string;
        features: string[];
        startDate: Date;
        endDate: Date;
        receipt: Array<{ label: string; value: string }>;
        total: string;
        rushStart?: boolean;
    }) {
        const appUrl = ENV.APP_URL || "http://localhost:3000";
        const isCoaching = data.packageType === "coaching";
        const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

        return sendTemplate(data.email, `Your ${data.packageTitle} with ${data.trainerName} is confirmed`, {
            title: `Welcome to ${data.packageTitle}`,
            greeting: data.firstName,
            paragraphs: isCoaching
                ? [
                    `Your payment went through and ${data.trainerName} is now your coach. Your program runs from ${fmt(data.startDate)} to ${fmt(data.endDate)}.`,
                    `Next step: book your 30-minute onboarding call. Your coach will also contact you within ${data.rushStart ? "6" : "24"} hours.`,
                ]
                : [
                    `Your payment went through. ${data.trainerName} is preparing your plan; it will be ready in your account within 24 hours and we'll email you when it is.`,
                ],
            listTitle: "What's included",
            list: data.features,
            table: [...data.receipt, { label: "Total paid", value: data.total, strong: true }],
            cta: isCoaching
                ? { text: "Book onboarding call", href: `${appUrl}/my-program?tab=calls` }
                : { text: "Open my account", href: `${appUrl}/profile` },
        });
    },

    /** Weekly reminder to submit the check-in. */
    async sendCheckinReminderEmail(data: { email: string; firstName?: string; trainerName: string; week: number }) {
        const appUrl = ENV.APP_URL || "http://localhost:3000";
        return sendTemplate(data.email, `Week ${data.week} check-in: 3 minutes for ${data.trainerName}`, {
            title: "Time for your weekly check-in",
            greeting: data.firstName,
            paragraphs: [
                `${data.trainerName} is waiting for your week ${data.week} report: weight, measurements, sleep, stress and workouts done.`,
                "It takes about 3 minutes, and your coach replies within 48 hours. Regular check-ins also keep your results guarantee active (at least 80% of weeks submitted).",
            ],
            cta: { text: "Submit check-in", href: `${appUrl}/my-program?tab=checkin` },
        });
    },

    /** 3 days before an installment is charged. */
    async sendInstallmentReminderEmail(data: {
        email: string;
        firstName?: string;
        packageTitle: string;
        amount: string;
        dueAt: Date;
        index: number;
        count: number;
    }) {
        const appUrl = ENV.APP_URL || "http://localhost:3000";
        const due = data.dueAt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
        return sendTemplate(data.email, `Upcoming payment for ${data.packageTitle} on ${due}`, {
            title: "Upcoming installment",
            greeting: data.firstName,
            paragraphs: [
                `This is a reminder that installment ${data.index} of ${data.count} for ${data.packageTitle} (${data.amount}) will be charged to your saved card on ${due}.`,
                "Please make sure your card has enough funds. If a payment fails we'll let you know and retry; your coaching continues in the meantime.",
            ],
            cta: { text: "View my program", href: `${appUrl}/profile` },
        });
    },

    /** 14 days before the package ends: renewal with 10% off. */
    async sendRenewalOfferEmail(data: {
        email: string;
        firstName?: string;
        packageTitle: string;
        trainerName: string;
        endDate: Date;
        offerTitle: string;
        offerPrice: string;
        offerOldPrice: string;
        renewUrl: string;
    }) {
        const end = data.endDate.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
        return sendTemplate(data.email, `Keep going with ${data.trainerName}: 10% off your next package`, {
            title: "Your package ends soon",
            greeting: data.firstName,
            paragraphs: [
                `Your ${data.packageTitle} ends on ${end}. Look at how far you've come — the next block is where results stick.`,
                `As a current client, you get 10% off your next package with ${data.trainerName}: ${data.offerTitle} for ${data.offerPrice} instead of ${data.offerOldPrice}. The offer is valid until your package ends.`,
            ],
            cta: { text: "Renew with 10% off", href: data.renewUrl },
        });
    },

    /** Abandoned quiz / checkout: 3 emails over 7 days. */
    async sendFollowUpEmail(data: {
        email: string;
        stage: 1 | 2 | 3;
        source: "quiz" | "checkout";
        packageTitle: string;
        packagePrice: string;
        forecast?: string;
        startUrl: string;
        unsubscribeUrl: string;
    }) {
        const footerNote = `You're receiving this because you used the ${data.source === "quiz" ? "program quiz" : "checkout"} on our site. <a href="${escapeHtml(data.unsubscribeUrl)}" style="color:#777;">Unsubscribe</a>`;

        if (data.stage === 1) {
            return sendTemplate(data.email, data.source === "quiz" ? "Your program quiz result" : `Your ${data.packageTitle} is waiting`, {
                title: data.source === "quiz" ? "Your personal plan" : "You were almost there",
                paragraphs: data.source === "quiz"
                    ? [
                        data.forecast ? `Your forecast: ${data.forecast} (estimate — results vary).` : "Here's the program we matched to your answers.",
                        `Recommended: ${data.packageTitle} — ${data.packagePrice}. Your answers are saved, so the order form is already filled in.`,
                    ]
                    : [
                        `You started checking out ${data.packageTitle} (${data.packagePrice}) but didn't finish. Your choices are saved.`,
                        "If something stopped you — price, timing or questions about the coach — just reply to this email.",
                    ],
                cta: { text: "Start my program", href: data.startUrl },
                footerNote,
            });
        }

        if (data.stage === 2) {
            // Client case: replace this composite example with a real, consented client story before launch.
            return sendTemplate(data.email, "What 16 weeks with a coach looks like", {
                title: "A typical client case",
                paragraphs: [
                    "Most of our clients come to us after trying apps and gym memberships on their own. What changes with coaching is simple: a plan built around your schedule, a weekly check-in, and a coach who adjusts the plan every 4 weeks when progress slows.",
                    "Weeks 1–4: onboarding call, first plan, nutrition targets. Weeks 5–8: first plan update based on your check-ins. Weeks 9–16: steady progress, technique fixes, new goals.",
                    `Your recommended program: ${data.packageTitle} — ${data.packagePrice}.`,
                ],
                cta: { text: "Start my program", href: data.startUrl },
                footerNote,
            });
        }

        return sendTemplate(data.email, "Last reminder: your coach spot", {
            title: "Still thinking it over?",
            paragraphs: [
                `Coaches take a limited number of clients each month, and spots fill up. Your saved ${data.packageTitle} (${data.packagePrice}) is ready whenever you are.`,
                "Not ready for full coaching? Start with a one-time Starter Plan for €49 and upgrade within 14 days — we'll credit what you paid.",
            ],
            cta: { text: "Claim my spot", href: data.startUrl },
            footerNote,
        });
    },
};

type TemplateInput = {
    title: string;
    greeting?: string;
    paragraphs: string[];
    listTitle?: string;
    list?: string[];
    table?: Array<{ label: string; value: string; strong?: boolean }>;
    cta?: { text: string; href: string };
    /** Trusted HTML (built here, not from user input). */
    footerNote?: string;
};

/** Shared layout for coaching emails, matching the existing templates. */
async function sendTemplate(to: string, subject: string, t: TemplateInput) {
    const companyName = COMPANY_NAME || "Tera Fit";
    const name = t.greeting?.trim() || "there";

    const text = [
        `Hi ${name},`,
        "",
        ...t.paragraphs.flatMap((p) => [p, ""]),
        ...(t.list?.length ? [t.listTitle || "", ...t.list.map((l) => `- ${l}`), ""] : []),
        ...(t.table?.length ? [...t.table.map((r) => `${r.label}: ${r.value}`), ""] : []),
        ...(t.cta ? [`${t.cta.text}: ${t.cta.href}`, ""] : []),
        COMPANY_EMAIL ? `Support: ${COMPANY_EMAIL}` : "",
        "",
        `${companyName} Team`,
    ].join("\n").trim();

    const html = `
    <div style="font-family: Arial, sans-serif; background:#f4faff; padding:20px; color:#333;">
      <div style="max-width:600px; margin:auto; background:#fff; border-radius:8px; padding:30px; box-shadow:0 4px 10px rgba(0,0,0,0.05);">
        <h2 style="color:#2563EB; text-align:center; margin-bottom:24px;">${escapeHtml(t.title)}</h2>
        <p style="font-size:16px; line-height:1.6;">Hi <strong>${escapeHtml(name)}</strong>,</p>
        ${t.paragraphs.map((p) => `<p style="font-size:16px; line-height:1.6;">${escapeHtml(p)}</p>`).join("")}
        ${t.list?.length ? `
        <div style="margin:24px 0; padding:18px; background:#f8fbff; border-radius:8px;">
          ${t.listTitle ? `<p style="margin:0 0 12px; font-size:15px; font-weight:700;">${escapeHtml(t.listTitle)}</p>` : ""}
          <ul style="margin:0; padding-left:18px;">
            ${t.list.map((l) => `<li style="margin:0 0 8px; font-size:14px; line-height:1.5;">${escapeHtml(l)}</li>`).join("")}
          </ul>
        </div>` : ""}
        ${t.table?.length ? `
        <table style="width:100%; border-collapse:collapse; margin-bottom:24px;"><tbody>
          ${t.table.map((r) => `<tr>
            <td style="padding:8px 0; font-size:14px; color:#666; border-bottom:1px solid #f0f0f0;">${escapeHtml(r.label)}</td>
            <td style="padding:8px 0; font-size:14px; text-align:right; border-bottom:1px solid #f0f0f0;${r.strong ? " font-weight:700;" : ""}">${escapeHtml(r.value)}</td>
          </tr>`).join("")}
        </tbody></table>` : ""}
        ${t.cta ? `
        <div style="text-align:center; margin:30px 0;">
          <a href="${escapeHtml(t.cta.href)}" style="background:#2563EB; color:#fff; text-decoration:none; padding:14px 28px; border-radius:6px; font-weight:bold; display:inline-block; font-size:16px;">${escapeHtml(t.cta.text)}</a>
        </div>` : ""}
        ${COMPANY_EMAIL ? `<p style="font-size:14px; color:#555;">Questions? Reply to this email or write to ${escapeHtml(COMPANY_EMAIL)}.</p>` : ""}
        <hr style="margin:20px 0; border:none; border-top:1px solid #eee;" />
        ${t.footerNote ? `<p style="font-size:12px; color:#777; text-align:center; margin:0 0 8px;">${t.footerNote}</p>` : ""}
        <p style="font-size:13px; color:#999; text-align:center; margin:0;">
          © ${new Date().getFullYear()} ${escapeHtml(companyName)}${COMPANY_LEGAL_NAME ? ` · ${escapeHtml(COMPANY_LEGAL_NAME)}` : ""}${COMPANY_NUMBER ? ` · Company No. ${escapeHtml(COMPANY_NUMBER)}` : ""}
        </p>
      </div>
    </div>`;

    return await sendEmail(to, subject, text, html);
}

function escapeHtml(value: string) {
    return String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
