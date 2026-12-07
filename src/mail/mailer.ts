import { env } from "../config/env.js";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/**
 * Sends an email through Brevo's API (Plan/02 §6.2), like FiCo. Without BREVO_API_KEY (development) the
 * email is written to the console instead, so the links can still be followed.
 */
export async function sendMail(mail: Mail): Promise<void> {
  if (!env.BREVO_API_KEY || !env.MAIL_FROM_EMAIL) {
    console.log(`\n--- Email (not sent: no BREVO_API_KEY) ---\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n------\n`);
    return;
  }
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { email: env.MAIL_FROM_EMAIL, name: env.MAIL_FROM_NAME },
      to: [{ email: mail.to }],
      subject: mail.subject,
      textContent: mail.text,
      htmlContent: mail.html,
    }),
  });
  if (!response.ok) {
    console.error("Brevo refused the email:", response.status, await response.text().catch(() => ""));
    throw new Error("The email could not be sent.");
  }
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** A short email with one button, in BEYA's pink. */
export function linkMail(to: string, subject: string, intro: string, button: string, url: string, outro: string): Mail {
  return {
    to,
    subject,
    text: `${intro}\n\n${button}: ${url}\n\n${outro}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#3B1A27">
<p style="font-size:20px;font-weight:bold;letter-spacing:2px">BEYA</p>
<p>${escape(intro)}</p>
<p><a href="${escape(url)}" style="display:inline-block;background:#F7A1C4;color:#5A1436;padding:12px 20px;border-radius:12px;font-weight:bold;text-decoration:none">${escape(button)}</a></p>
<p style="color:#876574;font-size:13px">${escape(outro)}</p></div>`,
  };
}
