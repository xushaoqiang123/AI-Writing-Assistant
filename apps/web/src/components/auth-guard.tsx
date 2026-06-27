'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/stores/auth-store'

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const { isAuthenticated } = useAuthStore()
  const [mounted, setMounted] = useState(false)

  // SSR 阶段跳过验证，避免 hydration 不匹配
  // 客户端挂载后再检查登录态
  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (mounted && !isAuthenticated) {
      router.push('/zh-CN/login')
    }
  }, [mounted, isAuthenticated, router])

  // SSR 时直接渲染子节点，不显示 loading 状态
  if (!mounted) {
    return <>{children}</>
  }

  // 客户端：未登录时显示 loading 并跳转
  if (!isAuthenticated) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-sm text-muted-foreground">检查登录状态...</div>
      </div>
    )
  }

  return <>{children}</>
}
