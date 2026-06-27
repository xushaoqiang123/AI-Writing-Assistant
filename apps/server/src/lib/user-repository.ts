import { prisma } from './prisma.js'
import bcrypt from 'bcryptjs'
import type { User } from '@prisma/client'

export type PublicUser = Pick<User, 'id' | 'email' | 'name' | 'avatarUrl' | 'locale' | 'createdAt'>

export class UserExistsError extends Error {
  constructor(email: string) {
    super(`User with email ${email} already exists`)
    this.name = 'UserExistsError'
  }
}

function toPublic(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    locale: user.locale,
    createdAt: user.createdAt,
  }
}

export const userRepository = {
  async create(params: { email: string; password: string; name?: string }): Promise<PublicUser> {
    const existing = await prisma.user.findUnique({
      where: { email: params.email.toLowerCase() },
    })
    if (existing) {
      throw new UserExistsError(params.email)
    }

    const passwordHash = await bcrypt.hash(params.password, 12)

    const user = await prisma.user.create({
      data: {
        email: params.email.toLowerCase(),
        passwordHash,
        name: params.name ?? null,
      },
    })

    return toPublic(user)
  },

  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    })
  },

  async findById(id: string): Promise<PublicUser | null> {
    const user = await prisma.user.findUnique({ where: { id } })
    return user ? toPublic(user) : null
  },

  async verifyPassword(user: User, password: string): Promise<boolean> {
    return bcrypt.compare(password, user.passwordHash)
  },
}
