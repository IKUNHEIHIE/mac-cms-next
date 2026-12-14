'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAdminContext } from '@/context/admin-path-provider'
import { ConfirmDialog } from '@/components/confirm-dialog'

interface SignOutDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function SignOutDialog({ open, onOpenChange }: SignOutDialogProps) {
  const router = useRouter()
  const { href } = useAdminContext()
  const [busy, setBusy] = useState(false)

  const handleSignOut = async () => {
    setBusy(true)
    try {
      await fetch('/api/admin/logout', { method: 'POST' })
      onOpenChange(false)
      router.push(href('/login'))
      router.refresh()
    } finally {
      setBusy(false)
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title='退出登录'
      desc='确定要退出当前管理员登录吗？退出后需要重新输入账号和密码。'
      confirmText='确认退出'
      cancelBtnText='取消'
      destructive
      isLoading={busy}
      handleConfirm={handleSignOut}
      className='sm:max-w-sm'
    />
  )
}
