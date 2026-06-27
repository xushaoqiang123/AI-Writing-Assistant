'use client'

import { create } from 'zustand'

interface AuthUser {
  id: string
  email: string
  name: string | null
  avatarUrl: string | null
}

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  user: AuthUser | null
  isAuthenticated: boolean
  hydrated: boolean // 是否已从 localStorage 恢复

  login: (accessToken: string, refreshToken: string, user: AuthUser) => void
  logout: () => void
  setAccessToken: (token: string) => void
}

function loadInitialState(): {
  accessToken: string | null
  refreshToken: string | null
  user: AuthUser | null
  isAuthenticated: boolean
} {
  if (typeof window === 'undefined') {
    return { accessToken: null, refreshToken: null, user: null, isAuthenticated: false }
  }

  const accessToken = localStorage.getItem('accessToken')
  const refreshToken = localStorage.getItem('refreshToken')
  const userStr = localStorage.getItem('user')

  if (accessToken && userStr) {
    try {
      const user = JSON.parse(userStr) as AuthUser
      return { accessToken, refreshToken, user, isAuthenticated: true }
    } catch {
      localStorage.clear()
    }
  }

  return { accessToken: null, refreshToken: null, user: null, isAuthenticated: false }
}

const initialState = loadInitialState()

export const useAuthStore = create<AuthState>((set) => ({
  ...initialState,
  hydrated: true,

  login: (accessToken, refreshToken, user) => {
    localStorage.setItem('accessToken', accessToken)
    localStorage.setItem('refreshToken', refreshToken)
    localStorage.setItem('user', JSON.stringify(user))
    set({ accessToken, refreshToken, user, isAuthenticated: true })
  },

  logout: () => {
    localStorage.removeItem('accessToken')
    localStorage.removeItem('refreshToken')
    localStorage.removeItem('user')
    set({ accessToken: null, refreshToken: null, user: null, isAuthenticated: false })
  },

  setAccessToken: (token) => {
    localStorage.setItem('accessToken', token)
    set({ accessToken: token })
  },
}))
