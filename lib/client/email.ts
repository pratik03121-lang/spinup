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
