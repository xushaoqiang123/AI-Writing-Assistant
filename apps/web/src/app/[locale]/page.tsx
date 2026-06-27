import { useTranslations } from 'next-intl'
import Link from 'next/link'

export default function HomePage() {
  const t = useTranslations('common')

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 px-4">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          {t('appName')}
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          {t('appDescription')}
        </p>
      </div>
      <div className="flex gap-4">
        <Link
          href="/zh-CN/login"
          className="rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          开始使用
        </Link>
      </div>
    </div>
  )
}
