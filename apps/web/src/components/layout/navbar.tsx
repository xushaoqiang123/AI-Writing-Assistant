'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { PenLine, LogOut } from 'lucide-react'
import { useAuthStore } from '@/stores/auth-store'

export function Navbar() {
  const t = useTranslations()
  const router = useRouter()
  const { user, isAuthenticated, logout } = useAuthStore()

  const handleLogout = () => {
    logout()
    router.push('/zh-CN/login')
  }

  return (
    <header className="flex h-14 items-center gap-4 border-b bg-background px-4">
      <Link href="/zh-CN/documents" className="flex items-center gap-2 font-semibold">
        <PenLine className="h-5 w-5 text-primary" />
        <span className="hidden sm:inline">{t('common.appName')}</span>
      </Link>

      <nav className="flex items-center gap-1">
        <Link
          href="/zh-CN/templates"
          className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          {t('nav.templates')}
        </Link>
        <Link
          href="/zh-CN/documents"
          className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          {t('nav.documents')}
        </Link>
        <Link
          href="/zh-CN/settings"
          className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          {t('nav.settings')}
        </Link>
      </nav>

      <div className="ml-auto flex items-center gap-3">
        {isAuthenticated && user ? (
          <>
            <span className="text-sm text-muted-foreground">
              {user.name ?? user.email}
            </span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              title={t('nav.logout')}
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">{t('nav.logout')}</span>
            </button>
          </>
        ) : (
          <Link
            href="/zh-CN/login"
            className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground"
          >
            {t('auth.login')}
          </Link>
        )}
      </div>
    </header>
  )
}
