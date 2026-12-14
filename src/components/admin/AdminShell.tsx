'use client'

import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AdminContextProvider } from '@/context/admin-path-provider'
import { LayoutProvider } from '@/context/layout-provider'
import { SearchProvider } from '@/context/search-provider'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { Header } from '@/components/layout/header'
import { Main } from '@/components/layout/main'
import { ConfigDrawer } from '@/components/config-drawer'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Search } from '@/components/search'
import { SkipToMain } from '@/components/skip-to-main'
import { ThemeSwitch } from '@/components/theme-switch'

export default function AdminShell({
  children,
  adminPath = '/admin',
  adminName = 'admin',
  siteName = 'MAC CMS',
}: {
  children: React.ReactNode
  adminPath?: string
  adminName?: string
  siteName?: string
}) {
  return (
    <AdminContextProvider adminPath={adminPath} adminName={adminName} siteName={siteName}>
      <SearchProvider>
        <LayoutProvider>
          <SidebarProvider defaultOpen>
            <SkipToMain />
            <AppSidebar />
            <SidebarInset
              className={cn(
                '@container/content',
                'has-data-[layout=fixed]:h-svh',
                'peer-data-[variant=inset]:has-data-[layout=fixed]:h-[calc(100svh-(var(--spacing)*4))]'
              )}
            >
              <Header fixed>
                <Search />
                <div className='ms-auto flex items-center space-x-2'>
                  <Button variant='ghost' size='sm' asChild className='hidden sm:inline-flex'>
                    <Link href='/' target='_blank'>
                      <ExternalLink className='size-4' />
                      前台首页
                    </Link>
                  </Button>
                  <ThemeSwitch />
                  <ConfigDrawer />
                  <ProfileDropdown />
                </div>
              </Header>
              <Main>{children}</Main>
            </SidebarInset>
          </SidebarProvider>
        </LayoutProvider>
      </SearchProvider>
    </AdminContextProvider>
  )
}
