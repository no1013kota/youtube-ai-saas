import NextAuth, { NextAuthOptions } from 'next-auth'
import { PrismaClient } from '@prisma/client'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { NextRequest } from 'next/server'
import { getRateLimiter, getClientIP } from '@/src/lib/middleware/rateLimiter'

const prisma = new PrismaClient()

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials, req) {
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        // Apply rate limiting for authentication attempts
        // Note: req object might not contain IP directly in NextAuth context
        // In production, you might need to implement rate limiting at middleware level
        try {
          const rateLimiter = getRateLimiter();
          // Use email as identifier for auth rate limiting (5 attempts per minute)
          const rateLimit = await rateLimiter.checkRateLimit(`auth_email:${credentials.email}`, 60, 5);
          
          if (!rateLimit.allowed) {
            console.log(`Authentication rate limit exceeded for ${credentials.email}`);
            return null; // Fail authentication due to rate limit
          }
        } catch (error) {
          console.error('Rate limiting error during auth:', error);
          // Continue with authentication if rate limiting fails
        }

        const user = await prisma.user.findUnique({
          where: {
            email: credentials.email
          }
        })

        if (!user) {
          return null
        }

        const isPasswordValid = await bcrypt.compare(
          credentials.password,
          user.password_hash
        )

        if (!isPasswordValid) {
          return null
        }

        return {
          id: user.id,
          email: user.email,
          plan_type: user.plan_type,
        }
      }
    })
  ],
  session: {
    strategy: 'jwt'
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.plan_type = (user as any).plan_type
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string
        session.user.plan_type = token.plan_type as string
      }
      return session
    }
  },
  pages: {
    signIn: '/auth/signin',
  },
}

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }