'use client'

import { createContext, useContext, useSyncExternalStore } from 'react'
import { getCookie, setCookie } from '@/lib/cookies'

export type Collapsible = 'offcanvas' | 'icon' | 'none'
export type Variant = 'inset' | 'sidebar' | 'floating'

const LAYOUT_COLLAPSIBLE_COOKIE_NAME = 'layout_collapsible'
const LAYOUT_VARIANT_COOKIE_NAME = 'layout_variant'
const LAYOUT_COOKIE_MAX_AGE = 60 * 60 * 24 * 7

const DEFAULT_VARIANT: Variant = 'inset'
const DEFAULT_COLLAPSIBLE: Collapsible = 'icon'

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function emitChange() {
  for (const listener of listeners) listener()
}

function readCollapsible(): Collapsible {
  const saved = getCookie(LAYOUT_COLLAPSIBLE_COOKIE_NAME)
  if (saved === 'offcanvas' || saved === 'icon' || saved === 'none') return saved
  return DEFAULT_COLLAPSIBLE
}

function readVariant(): Variant {
  const saved = getCookie(LAYOUT_VARIANT_COOKIE_NAME)
  if (saved === 'inset' || saved === 'sidebar' || saved === 'floating') return saved
  return DEFAULT_VARIANT
}

type LayoutContextType = {
  resetLayout: () => void
  defaultCollapsible: Collapsible
  collapsible: Collapsible
  setCollapsible: (collapsible: Collapsible) => void
  defaultVariant: Variant
  variant: Variant
  setVariant: (variant: Variant) => void
}

const LayoutContext = createContext<LayoutContextType | null>(null)

export function LayoutProvider({ children }: { children: React.ReactNode }) {
  const collapsible = useSyncExternalStore(
    subscribe,
    readCollapsible,
    () => DEFAULT_COLLAPSIBLE
  )
  const variant = useSyncExternalStore(
    subscribe,
    readVariant,
    () => DEFAULT_VARIANT
  )

  const setCollapsible = (newCollapsible: Collapsible) => {
    setCookie(LAYOUT_COLLAPSIBLE_COOKIE_NAME, newCollapsible, LAYOUT_COOKIE_MAX_AGE)
    emitChange()
  }

  const setVariant = (newVariant: Variant) => {
    setCookie(LAYOUT_VARIANT_COOKIE_NAME, newVariant, LAYOUT_COOKIE_MAX_AGE)
    emitChange()
  }

  const resetLayout = () => {
    setCookie(LAYOUT_COLLAPSIBLE_COOKIE_NAME, DEFAULT_COLLAPSIBLE, LAYOUT_COOKIE_MAX_AGE)
    setCookie(LAYOUT_VARIANT_COOKIE_NAME, DEFAULT_VARIANT, LAYOUT_COOKIE_MAX_AGE)
    emitChange()
  }

  return (
    <LayoutContext
      value={{
        resetLayout,
        defaultCollapsible: DEFAULT_COLLAPSIBLE,
        collapsible,
        setCollapsible,
        defaultVariant: DEFAULT_VARIANT,
        variant,
        setVariant,
      }}
    >
      {children}
    </LayoutContext>
  )
}

export function useLayout() {
  const context = useContext(LayoutContext)
  if (!context) {
    throw new Error('useLayout must be used within a LayoutProvider')
  }
  return context
}
