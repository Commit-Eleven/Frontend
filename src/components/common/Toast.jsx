import { MaterialIcon } from './MaterialIcon.jsx';
import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { ToastContext } from './ToastContext.js'
import './Toast.css'

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id)
    if (timer) window.clearTimeout(timer)
    timers.current.delete(id)
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  const notify = useCallback((message, { tone = 'success', scope = 'global', duration = 3200 } = {}) => {
    const text = String(message || '').trim()
    if (!text) return
    const id = JSON.stringify([scope, tone, text])
    window.clearTimeout(timers.current.get(id))
    setItems((current) => [...current.filter((item) => item.id !== id).slice(-2), { id, message: text, tone, scope }])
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
  if (!context) return null
  const { items, dismiss } = context
  const visible = items.filter((item) => item.scope === scope)
  if (!visible.length) return null

  return (
    <div className={`toast-viewport${scope === 'global' ? '' : ' is-scoped'}`} aria-live="polite" aria-relevant="additions text">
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
