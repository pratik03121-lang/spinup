import "server-only";
import nodemailer from "nodemailer";
import { SITE_NAME, SITE_URL } from "@/lib/site";

type ClientWelcomeEmail = {
  email: string;
  siteName: string;
  password: string;
};

function smtpConfiguration() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT);
  const from = process.env.SMTP_FROM?.trim();
  const user = process.env.SMTP_USER?.trim();
  const password = process.env.SMTP_PASSWORD;
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE.trim().toLowerCase() === "true"
    : port === 465;

  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !from) {
    throw new Error("SMTP is not configured. Set SMTP_HOST, SMTP_PORT, and SMTP_FROM.");
  }
  if ((user && !password) || (!user && password)) {
    throw new Error("Set both SMTP_USER and SMTP_PASSWORD, or leave both blank for an unauthenticated relay.");
  }

  return {
    host,
    port,
    secure,
    requireTLS: !secure,
    tls: { minVersion: "TLSv1.2" as const },
    auth: user ? { user, pass: password } : undefined,
    from,
  };
}

export function isSmtpConfigured(): boolean {
  try {
    smtpConfiguration();
    return true;
  } catch {
    return false;
  }
}

export async function sendClientWelcomeEmail({
  email,
  siteName,
  password,
}: ClientWelcomeEmail): Promise<void> {
  const config = smtpConfiguration();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: config.requireTLS,
    tls: config.tls,
    auth: config.auth,
  });
  const loginUrl = `${SITE_URL}/client/login`;

  await transporter.sendMail({
    from: config.from,
    to: email,
    subject: `Your ${SITE_NAME} client report access`,
    text: [
      `Hello,`,
      ``,
      `Your client report account for ${siteName} is ready.`,
      ``,
      `Client login: ${loginUrl}`,
      `Username: ${email}`,
      `Password: ${password}`,
      ``,
      `This account provides read-only access to the SEO report for ${siteName}.`,
      `If you did not expect this message, please contact the site administrator.`,
    ].join("\n"),
  });
}

export async function sendLeadNotificationEmail({
  to,
  siteName,
  inboxUrl,
  lead,
}: {
  to: string;
  siteName: string;
  inboxUrl: string;
  lead: { kind: string; name?: string; email: string; phone?: string; message?: string; service?: string; preferredDate?: string; preferredTime?: string; page: string };
}): Promise<void> {
  const config = smtpConfiguration();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: config.requireTLS,
    tls: config.tls,
    auth: config.auth,
  });
  await transporter.sendMail({
    from: config.from,
    to,
    subject: `New ${lead.kind === "subscribe" ? "subscriber" : "message"} for ${siteName}`,
    text: [
      `A new ${lead.kind === "subscribe" ? "subscriber" : "inquiry"} arrived for ${siteName} (page: ${lead.page}).`,
      ``,
      lead.name ? `Name: ${lead.name}` : null,
      `Email: ${lead.email}`,
      lead.phone ? `Phone: ${lead.phone}` : null,
      lead.service ? `Service: ${lead.service}` : null,
      lead.preferredDate ? `Preferred date: ${lead.preferredDate}${lead.preferredTime ? ` at ${lead.preferredTime}` : ""}` : null,
      lead.message ? `` : null,
      lead.message ?? "",
      ``,
      `Review it in the inbox: ${inboxUrl}`,
    ].filter((line) => line !== null).join("\n"),
  });
}

export async function sendEmployeePasswordResetEmail({
  email,
  resetUrl,
}: {
  email: string;
  resetUrl: string;
}): Promise<void> {
  const config = smtpConfiguration();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: config.requireTLS,
    tls: config.tls,
    auth: config.auth,
  });

  await transporter.sendMail({
    from: config.from,
    to: email,
    subject: `Reset your ${SITE_NAME} employee password`,
    text: [
      `Hello,`,
      ``,
      `We received a request to reset your employee workspace password.`,
      ``,
      `Reset your password: ${resetUrl}`,
      ``,
      `This link expires in 1 hour and can only be used once.`,
      `If you did not request this, you can safely ignore this email.`,
    ].join("\n"),
  });
}

function supportInboxEmail(): string {
  return process.env.SUPPORT_NOTIFICATION_EMAIL?.trim() || process.env.SMTP_FROM?.trim() || "";
}

async function sendSupportMail(to: string, subject: string, lines: string[]): Promise<void> {
  const config = smtpConfiguration();
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: config.requireTLS,
    tls: config.tls,
    auth: config.auth,
  });
  await transporter.sendMail({ from: config.from, to, subject, text: lines.join("\n") });
}

export async function sendSupportTicketCreatedEmail(input: {
  ticketId: string;
  siteName: string;
  subject: string;
  category: string;
  priority: string;
  clientEmail: string;
  message: string;
  adminUrl: string;
}): Promise<void> {
  const to = supportInboxEmail();
  if (!to) return;
  await sendSupportMail(to, `Support: [${input.siteName}] ${input.subject}`, [
    `A new support ticket was created.`,
    ``,
    `Ticket: ${input.ticketId}`,
    `Site: ${input.siteName}`,
    `Client: ${input.clientEmail}`,
    `Category: ${input.category}`,
    `Priority: ${input.priority}`,
    ``,
    `Message:`,
    input.message,
    ``,
    `Review it in the admin: ${input.adminUrl}`,
  ]);
}

export async function sendSupportReplyToClientEmail(input: {
  to: string;
  ticketId: string;
  siteName: string;
  subject: string;
  reply: string;
  portalUrl: string;
}): Promise<void> {
  await sendSupportMail(input.to, `Support reply: ${input.subject}`, [
    `Hello,`,
    ``,
    `You have a new support reply for ${input.siteName}.`,
    ``,
    `Ticket: ${input.ticketId}`,
    `Subject: ${input.subject}`,
    ``,
    `Reply:`,
    input.reply,
    ``,
    `View the full thread: ${input.portalUrl}`,
  ]);
}

export async function sendSupportClientReplyEmail(input: {
  ticketId: string;
  siteName: string;
  subject: string;
  clientEmail: string;
  reply: string;
  adminUrl: string;
  assignedEmployeeEmail?: string | null;
}): Promise<void> {
  const recipients = [supportInboxEmail(), input.assignedEmployeeEmail?.trim() || ""].filter(Boolean);
  const unique = [...new Set(recipients)];
  if (!unique.length) return;
  for (const to of unique) {
    await sendSupportMail(to, `Support client reply: [${input.siteName}] ${input.subject}`, [
      `A client replied to a support ticket.`,
      ``,
      `Ticket: ${input.ticketId}`,
      `Site: ${input.siteName}`,
      `Client: ${input.clientEmail}`,
      ``,
      `Reply:`,
      input.reply,
      ``,
      `Review it in the admin: ${input.adminUrl}`,
    ]);
  }
}
