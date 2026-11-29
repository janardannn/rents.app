import { z } from "zod";

export const registerUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8).max(128),
    phone: z
      .string()
      .transform(s => s.replace(/[\s-]/g, ""))
      .pipe(z.string().regex(/^(\+91)?[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number")),
    role: z.enum(["USER", "OWNER"]).default("USER"),
    ownerType: z.enum(["INDIVIDUAL", "BROKER"]).optional(),
  })
  .refine(d => d.role !== "OWNER" || d.ownerType, {
    message: "Tell us if you are the owner or a broker",
    path: ["ownerType"],
  });

export const loginUserSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export type RegisterUserInput = z.infer<typeof registerUserSchema>;
export type LoginUserInput = z.infer<typeof loginUserSchema>;
