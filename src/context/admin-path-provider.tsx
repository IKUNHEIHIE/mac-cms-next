'use client'

import { createContext, useContext } from 'react'
import { adminPathJoin } from '@/lib/adminPath'

type AdminContextValue = {
  adminPath: string
  adminName: string
  siteName: string
  href: (subPath?: string) => string
}

const AdminContext = createContext<AdminContextValue>({
  adminPath: '/admin',
  adminName: 'admin',
  siteName: 'MAC CMS',
  href: (subPath = '') => adminPathJoin('/admin', subPath),
})

export function AdminContextProvider({
  adminPath = '/admin',
  adminName = 'admin',
  siteName = 'MAC CMS',
  children,
}: {
  adminPath?: string
  adminName?: string
  siteName?: string
  children: React.ReactNode
}) {
  return (
    <AdminContext
      value={{
        adminPath,
        adminName,
        siteName,
        href: (subPath = '') => adminPathJoin(adminPath, subPath),
      }}
    >
      {children}
    </AdminContext>
  )
}

export function useAdminContext() {
  return useContext(AdminContext)
}
