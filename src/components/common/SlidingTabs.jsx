import { useLayoutEffect, useRef } from 'react'
import './SlidingTabs.css'

export function SlidingTabs({ children, className, label, selected, appearance }) {
  const tabsRef = useRef(null)
  const previousTab = useRef(null)

  useLayoutEffect(() => {
    const tabs = tabsRef.current
    const active = tabs.querySelector('[role="tab"][aria-selected="true"]')
    if (!active) {
      previousTab.current = null
      tabs.removeAttribute('data-slide-indicator')
      tabs.style.removeProperty('--tab-indicator-width')
      return undefined
    }

    const updateIndicator = () => {
      const frame = tabs.getBoundingClientRect()
      const button = active.getBoundingClientRect()
      tabs.style.setProperty('--tab-indicator-x', `${button.left - frame.left - tabs.clientLeft}px`)
      tabs.style.setProperty('--tab-indicator-y', `${button.top - frame.top - tabs.clientTop}px`)
      tabs.style.setProperty('--tab-indicator-width', `${button.width}px`)
      tabs.style.setProperty('--tab-indicator-height', `${button.height}px`)
    }

    const previous = previousTab.current
    if (previous !== active) {
      tabs.toggleAttribute('data-slide-indicator', previous !== null)
      previousTab.current = active
    }
    updateIndicator()
    const observer = new ResizeObserver(updateIndicator)
    observer.observe(tabs)
    for (const button of tabs.querySelectorAll('[role="tab"]')) observer.observe(button)
    return () => observer.disconnect()
  }, [selected])

  return (
    <div className={`sliding-tabs${appearance === 'segmented' ? ' sliding-tabs--segmented' : ''} ${className}`} ref={tabsRef} role="tablist" aria-label={label}>
      {children}
    </div>
  )
}
