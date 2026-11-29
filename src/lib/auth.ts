import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/db";
import { loginUserSchema } from "@/lib/validations/user";

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      credentials: {
        email: {},
        password: {},
      },
      async authorize(credentials) {
        const parsed = loginUserSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const prisma = await getPrisma();
        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });

        if (!user) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.password);
        if (!valid) return null;

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          ownerType: user.ownerType,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id as string;
        token.role = user.role ?? "USER";
        token.ownerType = user.ownerType ?? null;
      }
      // useSession().update() after becoming a host: re-read the role from the database.
      if (trigger === "update" && token.id) {
        const prisma = await getPrisma();
        const fresh = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { role: true, ownerType: true },
        });
        if (fresh) {
          token.role = fresh.role;
          token.ownerType = fresh.ownerType;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = token.role as string;
        session.user.ownerType = (token.ownerType as string | null | undefined) ?? null;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
});
