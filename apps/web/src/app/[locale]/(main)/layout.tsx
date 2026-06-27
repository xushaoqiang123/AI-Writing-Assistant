import { AuthGuard } from '@/components/auth-guard'
import { Navbar } from '@/components/layout/navbar'
import { SidebarLeft } from '@/components/layout/sidebar-left'
import { SidebarRight } from '@/components/layout/sidebar-right'

export default function MainLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthGuard>
      <div className="flex h-screen flex-col">
        <Navbar />

        <div className="flex flex-1 overflow-hidden">
          <SidebarLeft />

          <main className="flex-1 overflow-auto bg-background">
            {children}
          </main>

          <SidebarRight />
        </div>
      </div>
    </AuthGuard>
  )
}
