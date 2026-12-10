import { useEffect, useState } from 'react'
import { beginGoogleLogin } from '../../api/auth.js'
import {
  NOTIFICATION_TYPES,
  fetchNotificationSettings,
  fetchNotifications,
  markNotificationRead,
  relativeTime,
  updateNotificationSettings,
} from '../../api/notifications.js'
import { LoadingSkeleton } from '../common/LoadingSkeleton.jsx'
import { LoadingTransition } from '../common/LoadingTransition.jsx'
import { DashboardPageHeader } from './DashboardPageHeader.jsx'
import { useToast } from '../common/ToastContext.js'
import './NotificationsPage.css'

const PAGE_SIZE = 20
const isAbort = (error) => error?.name === 'CanceledError' || error?.name === 'AbortError'

export function NotificationSettings() {
  const notify = useToast()
  const [settings, setSettings] = useState(null)
  const [error, setError] = useState('')
  const [savingType, setSavingType] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchNotificationSettings({ signal: controller.signal })
      .then(setSettings)
      .catch((err) => { if (!isAbort(err)) { setError(err.message); notify(err.message, { tone: 'error' }) } })
    return () => controller.abort()
  }, [notify])

  async function toggle(type) {
    if (!settings || savingType) return
    const enabled = !settings[type]
    setSavingType(type); setError('')
    setSettings((current) => ({ ...current, [type]: enabled }))
    try {
      await updateNotificationSettings([{ type, enabled }])
      notify('알림 설정을 저장했어요.')
    } catch (err) {
      setSettings((current) => ({ ...current, [type]: !enabled }))
      notify(err.message || '알림 설정을 저장하지 못했어요.', { tone: 'error' })
    } finally {
      setSavingType('')
    }
  }

  return (
    <article className="notice-card">
      <h2>알림 설정</h2>
      <p className="notice-muted">받고 싶은 알림만 켜 두세요.</p>
      <LoadingTransition loading={!settings && !error} skeleton={<LoadingSkeleton variant="settings" label="알림 설정을 불러오는 중" />}>
      {settings && (
        <ul className="notice-settings">
          {NOTIFICATION_TYPES.map(({ type, label, description }) => (
            <li key={type}>
              <span><b>{label}</b><small>{description}</small></span>
              <button
                type="button"
                role="switch"
                aria-checked={settings[type]}
                aria-label={label + ' 알림'}
                className={'notice-switch' + (settings[type] ? ' is-on' : '')}
                disabled={savingType === type}
                onClick={() => toggle(type)}
              />
            </li>
          ))}
        </ul>
      )}
      </LoadingTransition>
    </article>
  )
}

/** GET /notifications — 알림 목록과 알림 설정 */
/** 알림을 누르면 이동할 메뉴입니다. 그룹 초대는 그룹 화면의 '받은 초대'에서 수락·거절합니다. */
const notificationTargets = {
  group_invite: '그룹',
  group_joined: '그룹',
  friend_request: '친구',
  friend_accepted: '친구',
}

export function NotificationsPage({ onNavigate }) {
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [state, setState] = useState({ loading: true, items: [], total: 0, error: null })

  useEffect(() => {
    const controller = new AbortController()
    fetchNotifications({ page, limit: PAGE_SIZE, unreadOnly }, { signal: controller.signal })
      .then((data) => setState((current) => ({
        loading: false,
        items: page === 1 ? data.items : [...current.items, ...data.items.filter((item) => !current.items.some((old) => old.id === item.id))],
        total: data.total,
        error: null,
      })))
      .catch((error) => { if (!isAbort(error)) setState((current) => ({ ...current, loading: false, error })) })
    return () => controller.abort()
  }, [page, unreadOnly, reloadKey])

  function retry() {
    setState((current) => ({ ...current, loading: true, error: null }))
    setReloadKey((key) => key + 1)
  }

  function changeFilter(next) {
    if (next === unreadOnly) return
    setState({ loading: true, items: [], total: 0, error: null })
    setPage(1)
    setUnreadOnly(next)
  }

  function loadMore() {
    setState((current) => ({ ...current, loading: true }))
    setPage((current) => current + 1)
  }

  async function open(item) {
    const target = notificationTargets[item.type]
    if (item.isRead) {
      if (target) onNavigate?.(target)
      return
    }
    setState((current) => ({ ...current, items: current.items.map((row) => (row.id === item.id ? { ...row, isRead: true } : row)) }))
    const marking = markNotificationRead(item.id).catch(() => {
      // 읽음 처리 API가 아직 서버에 없어도 화면에서는 읽은 것으로 보여줍니다.
    })
    if (target) onNavigate?.(target)
    else await marking
  }

  const header = <DashboardPageHeader eyebrow="소식" title="알림" description="친구, 팀, 서비스 소식을 한곳에서 확인해요." />
  const { loading, items, total, error } = state

  if (error?.status === 401) {
    return (
      <section className="notice-page">
        {header}
        <div className="notice-card notice-login">
          <h2>로그인하면 알림이 보여요</h2>
          <p className="notice-muted">친구 요청과 팀 초대를 놓치지 마세요.</p>
          <button type="button" className="notice-primary" onClick={() => beginGoogleLogin()}>Google로 로그인</button>
        </div>
      </section>
    )
  }

  return (
    <section className="notice-page">
      {header}
      <div className="notice-tabs" role="tablist" aria-label="알림 보기">
        <button type="button" role="tab" aria-selected={!unreadOnly} className={!unreadOnly ? 'is-active' : ''} onClick={() => changeFilter(false)}>전체</button>
        <button type="button" role="tab" aria-selected={unreadOnly} className={unreadOnly ? 'is-active' : ''} onClick={() => changeFilter(true)}>안 읽은 알림</button>
      </div>

      <article className="notice-card">
        <LoadingTransition loading={loading && !items.length} skeleton={<LoadingSkeleton variant="notifications" label="알림을 불러오는 중" />}>
          {error && !items.length ? (
            <p className="notice-error" role="alert">
              알림을 불러오지 못했어요. {error.message}
              <button type="button" className="notice-text-button" onClick={retry}>다시 시도</button>
            </p>
          ) : items.length ? (
            <ul className="notice-list">
              {items.map((item) => (
                <li key={item.id}>
                  <button type="button" className={'notice-item' + (item.isRead ? '' : ' is-unread')} onClick={() => open(item)}>
                    <span className="notice-dot" aria-hidden="true" />
                    <span className="notice-body">
                      <b>{item.title}</b>
                      {item.message && <span>{item.message}</span>}
                    </span>
                    <time dateTime={item.createdAt ?? undefined}>{relativeTime(item.createdAt)}</time>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="notice-muted">{unreadOnly ? '안 읽은 알림이 없어요.' : '아직 받은 알림이 없어요.'}</p>}
        </LoadingTransition>
        {error && items.length > 0 && <p className="notice-error" role="alert">알림을 더 불러오지 못했어요. <button type="button" className="notice-text-button" onClick={retry}>다시 시도</button></p>}
        {!error && items.length < total && (
          <button type="button" className="notice-more" disabled={loading} onClick={loadMore}>{loading ? '불러오는 중…' : '더 보기'}</button>
        )}
      </article>

    </section>
  )
}
