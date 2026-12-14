'use client'

import Link from 'next/link'
import { Command, X } from 'lucide-react'
import { useAdminContext } from '@/context/admin-path-provider'
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'

export function AppTitle() {
  const { setOpenMobile } = useSidebar()
  const { href, siteName } = useAdminContext()
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton
          size='lg'
          className='gap-2 py-0 hover:bg-transparent active:bg-transparent'
          asChild
        >
          <div className='flex w-full items-center gap-2'>
            <Link
              href={href('')}
              onClick={() => setOpenMobile(false)}
              className='flex flex-1 items-center gap-2.5 overflow-hidden'
            >
              <div className='flex aspect-square size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground'>
                <Command className='size-4' />
              </div>
              <div className='grid flex-1 text-start text-sm leading-tight'>
                <span className='truncate font-bold'>{siteName || 'MAC CMS'}</span>
                <span className='truncate text-xs text-muted-foreground'>管理后台</span>
              </div>
            </Link>
            <Button
              variant='ghost'
              size='icon'
              className='aspect-square size-8 max-md:scale-110 md:hidden'
              onClick={() => setOpenMobile(false)}
            >
              <X className='size-4' />
              <span className='sr-only'>关闭侧边栏</span>
            </Button>
          </div>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
