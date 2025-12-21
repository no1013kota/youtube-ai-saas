import NextAuth from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      email: string
      plan_type: string
    }
  }

  interface User {
    id: string
    email: string
    plan_type: string
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string
    plan_type: string
  }
}