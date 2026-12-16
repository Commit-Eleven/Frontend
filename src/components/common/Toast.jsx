import { MaterialIcon } from './MaterialIcon.jsx';
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { ToastContext } from './ToastContext.js'
import './Toast.css'

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const itemsRef = useRef([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id)
    if (timer) window.clearTimeout(timer)
    timers.current.delete(id)
    const next = itemsRef.current.filter((item) => item.id !== id)
    itemsRef.current = next
    setItems(next)
  }, [])

  const notify = useCallback((message, { tone = 'success', scope = 'global', duration = 3200 } = {}) => {
    const text = String(message || '').trim()
    if (!text) return
    const id = JSON.stringify([scope, tone, text])
    const existingTimer = timers.current.get(id)
    if (existingTimer) window.clearTimeout(existingTimer)

    const current = itemsRef.current
    const scopeItems = current.filter((item) => item.scope === scope && item.id !== id)
    const retained = scopeItems.slice(-1)
    scopeItems.slice(0, -1).forEach((item) => {
      const timer = timers.current.get(item.id)
      if (timer) window.clearTimeout(timer)
      timers.current.delete(item.id)
    })
    const next = [
      ...current.filter((item) => item.scope !== scope && item.id !== id),
      ...retained,
      { id, message: text, tone, scope },
    ]
    itemsRef.current = next
    setItems(next)
    timers.current.set(id, window.setTimeout(() => dismiss(id), duration))
  }, [dismiss])

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer))
    timers.current.clear()
  }, [])

  return (
    <ToastContext.Provider value={{ items, notify, dismiss }}>
      {children}
      <ToastViewport />
    </ToastContext.Provider>
  )
}

export function ToastViewport({ scope = 'global' }) {
  const context = useContext(ToastContext)
  const viewportRef = useRef(null)
  const items = context?.items ?? []
  const dismiss = context?.dismiss
  const visible = items.filter((item) => item.scope === scope)
  const hasVisible = visible.length > 0

  useEffect(() => {
    if (scope === 'global' || !hasVisible) return undefined
    const viewport = viewportRef.current
    if (!viewport || typeof viewport.showPopover !== 'function') return undefined
    viewport.showPopover()
    return () => {
      if (viewport.matches(':popover-open')) viewport.hidePopover()
    }
  }, [scope, hasVisible])

  if (!context || !hasVisible) return null

  return (
    <div ref={viewportRef} popover={scope === 'global' ? undefined : 'manual'} className={`toast-viewport${scope === 'global' ? '' : ' is-scoped'}`} aria-live="polite" aria-relevant="additions text">
      {visible.map((item) => (
        <div className={`app-toast is-${item.tone}`} key={item.id} role={item.tone === 'error' ? 'alert' : 'status'}>
          <span className="app-toast-icon" aria-hidden="true"><MaterialIcon name={item.tone === "error" ? "error" : "check"} size={18} /></span>
          <span>{item.message}</span>
          <button type="button" aria-label="알림 닫기" onClick={() => dismiss(item.id)}><MaterialIcon name="close" size={18} /></button>
        </div>
      ))}
    </div>
  )
}
