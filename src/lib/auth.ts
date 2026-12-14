import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { emailOTP } from "better-auth/plugins";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mail";

// The code is digits only and nothing user-supplied goes into the email,
// so the HTML below cannot be tampered with by whoever signs up.
function otpEmail(type: string, otp: string) {
  const reset = type === "forget-password";
  const subject = reset ? "Your NexusGraph password reset code" : "Your NexusGraph verification code";
  const heading = reset ? "Reset your password" : "Verify your email";
  const intro = reset
    ? "Use this code to reset your NexusGraph password."
    : "Use this code to verify your email and finish setting up your NexusGraph account.";
  const text = `${heading}\n\n${intro}\n\nYour code: ${otp}\n\nIt expires in 10 minutes. If you did not request this, you can ignore this email.`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px">
    <h2 style="margin:0 0 8px">${heading}</h2>
    <p style="color:#444;margin:0 0 20px">${intro}</p>
    <div style="font-size:32px;font-weight:700;letter-spacing:8px;background:#f0fdf4;border:1px solid #bbf7d0;color:#065f46;border-radius:12px;padding:16px;text-align:center">${otp}</div>
    <p style="color:#666;font-size:12px;margin:20px 0 0">This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>
  </div>`;
  return { subject, text, html };
}

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 64,
    requireEmailVerification: true,
  },
  // With overrideDefaultEmailVerification below, these send a 6-digit code instead of a link.
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
  },
  // Limit how often one client can ask for emails to be sent (applies in production).
  rateLimit: {
    customRules: {
      "/email-otp/send-verification-otp": { window: 60, max: 3 },
      "/email-otp/request-password-reset": { window: 60, max: 3 },
    },
  },
  plugins: [
    emailOTP({
      overrideDefaultEmailVerification: true,
      disableSignUp: true, // the code-based sign-in endpoint must not create accounts
      otpLength: 6,
      expiresIn: 600, // 10 minutes
      allowedAttempts: 5,
      async sendVerificationOTP({ email, otp, type }) {
        // not awaited on purpose, so response timing does not reveal whether an account exists
        void sendMail({ to: email, ...otpEmail(type, otp) }).catch((e) =>
          console.error("[mail] code email failed:", e)
        );
      },
    }),
    nextCookies(), // keep this last
  ],
});