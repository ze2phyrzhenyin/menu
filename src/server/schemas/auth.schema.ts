import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(10).max(256)
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(10).max(256),
  newPassword: z.string().min(12).max(256)
});

export const invitationCreateSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(120),
  role: z.enum(["OWNER", "MANAGER", "WAITER", "KITCHEN", "ADMIN", "SUPER_ADMIN"])
});

export const invitationAcceptSchema = z.object({
  token: z.string().min(32).max(256),
  name: z.string().min(1).max(120).optional(),
  password: z.string().min(12).max(256)
});

export const passwordResetRequestSchema = z.object({
  email: z.string().email()
});

export const passwordResetConfirmSchema = z.object({
  token: z.string().min(32).max(256),
  newPassword: z.string().min(12).max(256)
});

export const mfaTotpSetupConfirmSchema = z.object({
  factorId: z.string().min(1),
  code: z.string().regex(/^\d{6}$/)
});

export const mfaChallengeSchema = z.object({
  challengeToken: z.string().min(32).max(256),
  code: z.string().trim().min(6).max(32).regex(/^[A-Za-z0-9-]+$/)
});

export const mfaFactorDeleteSchema = z.object({
  factorId: z.string().min(1)
});
