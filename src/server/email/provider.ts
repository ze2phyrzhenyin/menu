import { db } from "@/lib/db";

type EmailDeliveryStatus = "QUEUED" | "SENT" | "FAILED" | "SKIPPED";

export type AppEmail = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  restaurantId?: string | null;
  userId?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
};

function getProvider() {
  return process.env.EMAIL_PROVIDER ?? "console";
}

function getFromAddress() {
  return process.env.EMAIL_FROM ?? "Smart Menu <no-reply@example.invalid>";
}

async function sendWithResend(email: AppEmail) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { status: "FAILED" as const, error: "RESEND_API_KEY is not configured" };
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      from: getFromAddress(),
      to: email.to,
      subject: email.subject,
      text: email.text,
      html: email.html
    })
  });
  if (!response.ok) {
    return { status: "FAILED" as const, error: `Resend returned ${response.status}` };
  }
  return { status: "SENT" as const };
}

async function deliver(email: AppEmail): Promise<{ status: EmailDeliveryStatus; error?: string | null }> {
  const provider = getProvider();
  if (provider === "resend") {
    return sendWithResend(email);
  }
  if (provider === "console" || provider === "outbox") {
    return { status: "SKIPPED" };
  }
  return { status: "FAILED", error: `Unsupported email provider: ${provider}` };
}

export async function sendAppEmail(email: AppEmail) {
  const provider = getProvider();
  const result = await deliver(email);
  await db.emailDelivery.create({
    data: {
      restaurantId: email.restaurantId ?? null,
      userId: email.userId ?? null,
      toEmail: email.to,
      subject: email.subject,
      provider,
      status: result.status,
      error: result.error,
      metadata: email.metadata,
      sentAt: result.status === "SENT" ? new Date() : null
    }
  });
  return { provider, ...result };
}
