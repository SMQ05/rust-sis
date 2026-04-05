import type { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";

interface SISUser {
  id: string;
  email: string;
  name: string;
  role: string;
  tenantId: string;
  accessToken: string;
}

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "SIS Login",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;

        const res = await fetch(`${API_BASE}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: credentials.email,
            password: credentials.password,
          }),
        });

        if (!res.ok) return null;

        const data = await res.json();
        return {
          id: data.user_id,
          email: credentials.email,
          name: `${data.first_name} ${data.last_name}`,
          role: data.role,
          tenantId: data.tenant_id,
          accessToken: data.token,
        } as SISUser;
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        const sisUser = user as unknown as SISUser;
        token.role = sisUser.role;
        token.tenantId = sisUser.tenantId;
        token.accessToken = sisUser.accessToken;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        const extUser = session.user as unknown as SISUser;
        extUser.role = token.role as string;
        extUser.tenantId = token.tenantId as string;
        extUser.accessToken = token.accessToken as string;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
    maxAge: 24 * 60 * 60, // 24 hours
  },
};
