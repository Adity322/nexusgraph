import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { prisma } from "@/lib/db";
import { sendMail } from "@/lib/mail";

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
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    sendVerificationEmail: async ({ user, url }) => {
      void sendMail({
        to: user.email,
        subject: "Verify your NexusGraph email",
        text: `Hi ${user.name},\n\nConfirm your email to start using NexusGraph:\n${url}\n\nIf you did not create an account, ignore this email.`,
        html: `<div style="font-family:system-ui,sans-serif;max-width:480px">
          <h2>Verify your email</h2>
          <p>Hi ${user.name}, confirm your email to start using NexusGraph.</p>
          <p><a href="${url}" style="display:inline-block;padding:10px 18px;background:#6d5cff;color:#fff;border-radius:8px;text-decoration:none">Verify email</a></p>
          <p style="color:#666;font-size:12px">If you did not create an account, ignore this email.</p>
        </div>`,
      }).catch((e) => console.error("[mail] verification email failed:", e));
    },
  },
  plugins: [nextCookies()], // keep this last
});