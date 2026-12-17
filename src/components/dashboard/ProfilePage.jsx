import { BounceLoader } from '../common/BounceLoader.jsx';
import { formatDate } from '../../lib/formatDate.js';
import { localDateKey } from '../../lib/studyActivity.js';
import { AvatarCropEditor } from './AvatarCropEditor.jsx'
import { pathForHomeItem } from '../../app/routes.js'
import { StandardModal } from '../common/StandardModal.jsx';
import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { LoadingSkeleton } from '../common/LoadingSkeleton.jsx'
import { LoadingTransition } from '../common/LoadingTransition.jsx'
import { useEffect, useRef, useState } from 'react'
import { authorizationHeaders, beginGoogleLogin } from '../../api/auth.js'
import { fetchMyProfile, fetchMyStats, resetMyAvatar, updateMyAvatar, updateMyNickname } from '../../api/community.js'
import { expSummary, fetchMyExp, fetchMySubmissions } from '../../api/learning.js'
import { DashboardPageHeader } from './DashboardPageHeader.jsx'
import { LocalPreviewNotice } from '../common/LocalPreviewNotice.jsx'
import { isAnonymousUiPreview } from '../../lib/uiPreview.js'
import { ToastViewport } from '../common/Toast.jsx'
import { useToast } from '../common/ToastContext.js'
import '../common/StudyCalendarModal.css'
import './ProfilePage.css'

const languageNames = {
  html: 'HTML',
  html_css: 'HTML · CSS',
  js: 'JavaScript',
  javascript: 'JavaScript',
  python: 'Python',
  java: 'Java',
  css: 'CSS',
}

const avatarMaxBytes = 2 * 1024 * 1024

const levelNames = { beginner: '초급', intermediate: '중급', advanced: '고급' }
const typeNames = { mcq: '선택형', blank: '빈칸 채우기', parsons: '순서 맞추기', short: '단답형', code: '코드 작성', coding: '코드 작성', coding_problem: '코드 작성' }
const tierNames = { creator: '크리에이터', admin: '관리자' }

function HistoryList({ items, kind, showDate = true }) {
  const isXp = kind === 'xp'
  return (
    <ul className={`profile-history-list${showDate ? '' : ' is-grouped'}`}>
      {items.map((item, index) => (
        <li key={item.id ?? `${item.createdAt}-${index}`}>
          {isXp
            ? <span>{item.problemTitle || item.reason || '학습 보상'}</span>
            : <span>{item.title || item.problemId}<small> · {typeNames[item.type] || item.type || '문제'}{item.language ? ' · ' + (languageNames[item.language] || item.language) : ''}</small></span>}
          {showDate && <small>{formatDate(item.createdAt)}</small>}
          {isXp
            ? <b className="is-plus">+{item.amount}</b>
            : <b className={item.isCorrect ? 'is-correct' : 'is-wrong'}>{item.isCorrect ? '정답' : '오답'}</b>}
        </li>
      ))}
    </ul>
  )
}

function historyDateKey(item) {
  const value = item?.createdAt
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : localDateKey(date)
}

function HistoryModal({ title, items, kind, onClose, children }) {
  const [selectedDate, setSelectedDate] = useState(() => historyDateKey(items[0]))
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [month, setMonth] = useState(null)
  const dateButtonRef = useRef(null)
  const today = new Date()
  const todayKey = localDateKey(today)
  const year = month?.getFullYear()
  const monthIndex = month?.getMonth()
  const selectedDay = selectedDate ? new Date(selectedDate + 'T00:00:00') : null

  function toggleCalendar() {
    const initialDay = selectedDay ?? today
    setMonth(new Date(initialDay.getFullYear(), initialDay.getMonth(), 1))
    setCalendarOpen(!calendarOpen)
  }

  function pickDate(key) {
    setSelectedDate(key)
    setCalendarOpen(false)
    dateButtonRef.current?.focus()
  }
  const byDate = new Map()
  for (const item of items) {
    const key = historyDateKey(item)
    if (selectedDate && key !== selectedDate) continue
    const group = byDate.get(key) ?? []
    group.push(item)
    byDate.set(key, group)
  }
  return (
    <StandardModal title={title} className="profile-history-modal" onClose={onClose} initialFocusRef={dateButtonRef}>
      <div className="profile-history-filter">
        <span>날짜 선택</span>
        <button type="button" className="profile-history-date-trigger" ref={dateButtonRef}
          aria-label={selectedDay ? `날짜 선택, ${formatDate(selectedDay)}` : '날짜 선택'}
          aria-expanded={calendarOpen} aria-controls={calendarOpen ? 'profile-history-calendar' : undefined}
          onClick={toggleCalendar}>
          {formatDate(selectedDay) || '날짜 선택'}
          <MaterialIcon name="calendar_today" size={18} />
        </button>
      </div>
      {calendarOpen && (
        <div id="profile-history-calendar" className="profile-history-calendar">
          <div className="study-calendar-heading">
            <button type="button" aria-label="이전 달" onClick={() => setMonth(new Date(year, monthIndex - 1, 1))}>
              <MaterialIcon name="chevron_left" size={22} />
            </button>
            <strong aria-live="polite">{year}년 {monthIndex + 1}월</strong>
            <button type="button" aria-label="다음 달"
              disabled={year === today.getFullYear() && monthIndex === today.getMonth()}
              onClick={() => setMonth(new Date(year, monthIndex + 1, 1))}>
              <MaterialIcon name="chevron_right" size={22} />
            </button>
          </div>
          <div className="study-calendar-grid" role="group" aria-label="날짜 선택">
            {['일', '월', '화', '수', '목', '금', '토'].map((day) => <span className="study-calendar-weekday" key={day}>{day}</span>)}
            {Array.from({ length: month.getDay() }, (_, index) => <span key={index} aria-hidden="true" />)}
            {Array.from({ length: new Date(year, monthIndex + 1, 0).getDate() }, (_, index) => {
              const day = new Date(year, monthIndex, index + 1)
              const key = localDateKey(day)
              return (
                <button type="button" key={key} className="study-calendar-date"
                  aria-label={formatDate(day)} aria-current={key === todayKey ? 'date' : undefined}
                  aria-pressed={key === selectedDate} disabled={key > todayKey} onClick={() => pickDate(key)}>
                  {index + 1}
                </button>
              )
            })}
          </div>
        </div>
      )}
      {[...byDate].map(([key, group]) => (
        <section className="profile-history-day" key={key}>
          <h3>{formatDate(group[0].createdAt) || '날짜 미상'}</h3>
          <HistoryList items={group} kind={kind} showDate={false} />
        </section>
      ))}
      {byDate.size === 0 && <p className="profile-no-history">이 날짜에 표시할 기록이 없어요.</p>}
      {children}
    </StandardModal>
  )
}

/** GET /users/me/exp — 최근에 얻은 경험치 */
function ExpHistory() {
  const preview = isAnonymousUiPreview()
  const [exp, setExp] = useState(null)
  const [failed, setFailed] = useState(preview)
  const [showHistory, setShowHistory] = useState(false)

  useEffect(() => {
    if (preview) return undefined
    const controller = new AbortController()
    fetchMyExp({ signal: controller.signal })
      .then((data) => setExp(expSummary(data)))
      .catch((requestError) => {
        if (requestError.name !== 'CanceledError' && requestError.name !== 'AbortError') setFailed(true)
      })
    return () => controller.abort()
  }, [preview])

  const rows = exp?.recent.slice(0, 5) ?? []
  return (
    <article className="profile-type-card">
      <div className="profile-section-heading">
        <div><h3>최근 획득 XP</h3><p>문제를 맞혀 얻은 경험치예요.</p></div>
        <button type="button" className="profile-section-link" disabled={!rows.length} onClick={() => setShowHistory(true)}>더보기</button>
      </div>
      <LoadingTransition loading={!failed && !exp} skeleton={<LoadingSkeleton variant="history" label="경험치 기록을 불러오는 중" />}>
        {rows.length ? (
        <>
          <p className="profile-history-total">총 {exp.totalExp.toLocaleString()} XP</p>
          <HistoryList items={rows} kind="xp" />
        </>
        ) : <p className="profile-no-history">{preview ? '로그인하면 경험치 기록이 표시돼요.' : failed ? '경험치 기록을 불러오지 못했어요.' : '아직 얻은 경험치가 없어요.'}</p>}
      </LoadingTransition>
      {showHistory && (
        <HistoryModal title="획득 XP 기록" items={exp.recent} kind="xp" onClose={() => setShowHistory(false)}>
          <p className="profile-history-total">총 {exp.totalExp.toLocaleString()} XP</p>
        </HistoryModal>
      )}
    </article>
  )
}

/** GET /users/me/submissions — 내 제출 이력 */
function SubmissionHistory() {
  const preview = isAnonymousUiPreview()
  const [items, setItems] = useState([])
  const [nextCursor, setNextCursor] = useState(null)
  const [loading, setLoading] = useState(!preview)
  const [failed, setFailed] = useState(preview)

  const [showHistory, setShowHistory] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [olderError, setOlderError] = useState('')
  const olderRequest = useRef(null)

  useEffect(() => () => olderRequest.current?.abort(), [])

  async function loadOlder() {
    if (!nextCursor || olderRequest.current) return
    const controller = new AbortController()
    olderRequest.current = controller
    setLoadingOlder(true)
    setOlderError('')
    try {
      const page = await fetchMySubmissions({ cursor: nextCursor, limit: 10 }, { signal: controller.signal })
      if (controller.signal.aborted) return
      setItems((current) => {
        const ids = new Set(current.map((item) => item.id))
        return [...current, ...page.items.filter((item) => !ids.has(item.id))]
      })
      setNextCursor(page.nextCursor === nextCursor ? null : page.nextCursor)
    } catch {
      if (!controller.signal.aborted) setOlderError('이전 기록을 불러오지 못했어요.')
    } finally {
      olderRequest.current = null
      if (!controller.signal.aborted) setLoadingOlder(false)
    }
  }

  useEffect(() => {
    if (preview) return undefined
    const controller = new AbortController()
    fetchMySubmissions({ limit: 10 }, { signal: controller.signal })
      .then((page) => { setItems(page.items); setNextCursor(page.nextCursor); setLoading(false) })
      .catch((requestError) => {
        if (requestError.name === 'CanceledError' || requestError.name === 'AbortError') return
        setFailed(true); setLoading(false)
      })
    return () => controller.abort()
  }, [preview])

  return (
    <article className="profile-type-card">
      <div className="profile-section-heading">
        <div><h3>제출 기록</h3><p>최근에 제출한 답안이에요.</p></div>
        <button type="button" className="profile-section-link" disabled={!items.length} onClick={() => setShowHistory(true)}>더보기</button>
      </div>
      <LoadingTransition loading={loading && !items.length} skeleton={<LoadingSkeleton variant="history" label="제출 기록을 불러오는 중" />}>
        {items.length ? (
        <HistoryList items={items.slice(0, 10)} />
        ) : !loading ? <p className="profile-no-history">{preview ? '로그인하면 제출 기록이 표시돼요.' : failed ? '제출 기록을 불러오지 못했어요.' : '아직 제출한 답안이 없어요.'}</p> : null}
      </LoadingTransition>
      {showHistory && (
        <HistoryModal title="제출 기록" items={items} onClose={() => setShowHistory(false)}>
          {olderError && <p className="profile-no-history" role="alert">{olderError}</p>}
          {nextCursor && (
            <button type="button" className="profile-more-button" onClick={loadOlder} disabled={loadingOlder}>
              {loadingOlder ? <BounceLoader label="불러오는 중…" /> : olderError ? '다시 시도하기' : '이전 기록 더 보기'}
            </button>
          )}
        </HistoryModal>
      )}
    </article>
  )
}

export function ProfilePage({ onNavigate, languageCode, journey, completed = [] }) {
  const learningPath = pathForHomeItem('학습', languageCode)

  function navigateFromLink(event, item) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(item)
  }

  const anonymousPreview = isAnonymousUiPreview()
  const loggedIn = Boolean(authorizationHeaders().Authorization)
  const notify = useToast()
  const [profile, setProfile] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(!anonymousPreview)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState('')
  const [avatarDraft, setAvatarDraft] = useState(null)
  const [useDefaultAvatar, setUseDefaultAvatar] = useState(false)
  const [cropSource, setCropSource] = useState(null)
  const [cropping, setCropping] = useState(false)
  const [avatarError, setAvatarError] = useState('')
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const nicknameRef = useRef(null)
  const avatarInputRef = useRef(null)
  const avatarPickRef = useRef(null)

  useEffect(() => {
    if (avatarDraft) return () => URL.revokeObjectURL(avatarDraft.url)
  }, [avatarDraft])

  useEffect(() => {
    if (cropSource) return () => URL.revokeObjectURL(cropSource.url)
  }, [cropSource])

  const reloadProfile = () => {
    setLoading(true)
    setError(null)
    setReloadKey((key) => key + 1)
  }

  useEffect(() => {
    if (!loggedIn) return undefined
    const controller = new AbortController()
    Promise.all([
      fetchMyProfile({ signal: controller.signal }),
      fetchMyStats({ signal: controller.signal }).catch((error) => {
        if (error.name === 'CanceledError' || error.name === 'AbortError') throw error
        return null
      }),
    ])
      .then(([user, summary]) => {
        setProfile(user)
        setStats(summary)
        setNickname(user.nickname || '')
      })
      .catch((requestError) => {
        if (requestError.name !== 'CanceledError' && requestError.name !== 'AbortError') {
          setError(requestError)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [loggedIn, reloadKey])

  const refreshAvatar = async (fallbackUrl) => {
    try {
      const user = await fetchMyProfile()
      const refreshedUrl = user.avatarUrl ?? user.imageUrl ?? fallbackUrl
      setProfile((current) => ({ ...current, avatarUrl: refreshedUrl, imageUrl: refreshedUrl }))
      setAvatarFailed(false)
      return true
    } catch {
      setProfile((current) => ({ ...current, avatarUrl: fallbackUrl, imageUrl: fallbackUrl }))
      setAvatarFailed(false)
      return false
    }
  }

  function closeEditor() {
    setNickname(profile?.nickname || '')
    setAvatarDraft(null)
    setUseDefaultAvatar(false)
    setAvatarError('')
    setEditing(false)
  }

  function selectAvatar(event) {
    const image = event.currentTarget.files[0]
    event.currentTarget.value = ''
    if (!image) return
    setAvatarError('')

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(image.type)) {
      setAvatarError('PNG, JPG 또는 WebP 이미지를 선택해 주세요.')
    } else if (image.size > avatarMaxBytes) {
      setAvatarError('프로필 사진은 2MB 이하로 선택해 주세요.')
    } else {
      setCropSource({ url: URL.createObjectURL(image) })
    }
  }

  function closeCrop() {
    setCropSource(null)
    requestAnimationFrame(() => avatarPickRef.current?.focus())
  }

  function previewDefaultAvatar() {
    setAvatarDraft(null)
    setUseDefaultAvatar(true)
    setAvatarError('')
  }

  function applyAvatarCrop(image) {
    setUseDefaultAvatar(false)
    setAvatarDraft({ image, url: URL.createObjectURL(image) })
    closeCrop()
  }

  async function saveProfile(event) {
    event.preventDefault()
    if (saving || avatarError) return
    const value = nickname.trim().replace(/\s+/g, ' ')
    const changeNickname = value !== (profile?.nickname || '')
    if (changeNickname && (value.length < 2 || value.length > 20)) {
      notify('닉네임은 2자 이상 20자 이하로 입력해 주세요.', { tone: 'error', scope: 'profile-modal' })
      nicknameRef.current?.focus()
      return
    }

    setSaving(true)
    let nicknameSaved = false
    try {
      if (changeNickname) {
        const updated = await updateMyNickname(value)
        setProfile((current) => ({ ...current, ...updated }))
        setNickname(updated.nickname || value)
        nicknameSaved = true
      }
      if (avatarDraft || useDefaultAvatar) {
        const updated = useDefaultAvatar ? await resetMyAvatar() : await updateMyAvatar(avatarDraft.image)
        const confirmed = await refreshAvatar(updated?.avatarUrl ?? updated?.imageUrl ?? null)
        if (!confirmed) notify('변경사항을 저장했지만 최신 사진을 다시 불러오지 못했어요.', { tone: 'error' })
        else notify('프로필을 저장했어요.')
      } else if (nicknameSaved) {
        notify('프로필을 저장했어요.')
      }
      setAvatarDraft(null)
      setUseDefaultAvatar(false)
      setEditing(false)
    } catch (requestError) {
      const fallback = changeNickname && !nicknameSaved ? '닉네임을 저장하지 못했어요.' : '프로필 사진을 저장하지 못했어요.'
      const message = requestError.message || fallback
      notify(nicknameSaved ? '닉네임을 저장했어요. ' + message : message, { tone: 'error', scope: 'profile-modal' })
    } finally {
      setSaving(false)
    }
  }

  if (!anonymousPreview && (!loggedIn || error?.status === 401)) {
    return (
      <section className="profile-page">
        <DashboardPageHeader eyebrow="내 학습 기록" title="프로필" description="학습 진행 상황과 계정 정보를 확인해요." />
        <div className="profile-auth-state">
          <h2>로그인하면 프로필이 보여요</h2>
          <p>학습 기록과 XP를 계정에 저장하고 여러 기기에서 이어서 학습하세요.</p>
          <button type="button" onClick={() => beginGoogleLogin()}>Google로 로그인</button>
        </div>
      </section>
    )
  }

  const total = stats?.totalProblemCount ?? 0
  const solved = stats?.solvedProblemCount ?? 0
  const progress = total ? Math.min(100, Math.round((solved / total) * 100)) : 0
  // 처음 보는 사람도 부담 없도록 전체 문제 수 대신 섹션별 진행도를 보여줍니다.
  const sections = []
  for (const chapter of journey?.chapterData ?? []) {
    const key = chapter.section ?? 1
    let section = sections.find((item) => item.key === key)
    if (!section) {
      section = { key, title: chapter.sectionTitle || '섹션 ' + key, solved: 0, total: 0 }
      sections.push(section)
    }
    for (const row of chapter.rows ?? []) {
      section.total += 1
      if (completed.includes(row.main.id)) section.solved += 1
    }
  }
  const currentIndex = Math.max(0, sections.findIndex((item) => item.solved < item.total))
  const orderedSections = [...sections.slice(currentIndex), ...sections.slice(0, currentIndex)]
  const typeStats = Array.isArray(stats?.byType) ? stats.byType : []
  const currentAvatarUrl = profile?.avatarUrl ?? profile?.imageUrl ?? ''
  const tierLabel = tierNames[profile?.tier]
  return (
    <section className="profile-page">
      <DashboardPageHeader
        eyebrow="내 학습 기록"
        title="프로필"
        description="배운 내용을 돌아보고 다음 목표를 정해 보세요."
      />
      <LocalPreviewNotice visible={anonymousPreview} />

      {error ? (
        <div className="profile-error" role="alert">
          <p>프로필을 불러오지 못했어요.</p>
          <span>{error.message}</span>
          <button type="button" onClick={reloadProfile}>다시 시도</button>
        </div>
      ) : <>

      <article className="profile-hero">
        <LoadingTransition loading={loading} skeleton={<LoadingSkeleton variant="profile-identity" label="프로필 정보를 불러오는 중" />}>
        <div className="profile-identity">
          <div className="profile-avatar-column">
            <button type="button" className="profile-avatar-trigger" aria-label="프로필 수정 열기" onClick={() => setEditing(true)} disabled={saving}>
              {currentAvatarUrl && !avatarFailed ? (
                <img className="profile-avatar profile-avatar-image" src={currentAvatarUrl} alt="" onError={() => setAvatarFailed(true)} />
              ) : (
                <span className="profile-avatar">{[...(profile?.nickname || '나')][0]}</span>
              )}
            </button>
          </div>
          <div className="profile-identity-copy">
            <div className="profile-name-row">
              <h2>{profile?.nickname || '코드 학습자'}</h2>
              {tierLabel && <span className="profile-tier">{tierLabel}</span>}
            </div>
            <p>#{profile?.tag || '----'}</p>
            <span className="profile-level">{levelNames[profile?.studyLevel] || '기초부터 차근차근'}</span>
          </div>
        </div>
        </LoadingTransition>
        <button type="button" disabled={loading} className="profile-edit-button" aria-label="프로필 수정" title="프로필 수정" onClick={() => setEditing(true)}>
          <MaterialIcon name="edit" size={18} />
        </button>
      </article>

      {editing && (
        <StandardModal dismissOnBackdrop={false} title={cropSource ? '사진 미리보기' : '프로필 수정'} onClose={cropSource ? closeCrop : closeEditor} closeDisabled={saving || cropping} initialFocusRef={nicknameRef}>
          <ToastViewport scope="profile-modal" />
          {cropSource ? (
            <AvatarCropEditor source={cropSource.url} busy={cropping} onBusy={setCropping} onApply={applyAvatarCrop} onCancel={closeCrop} />
          ) : (
            <form className="profile-edit-form" onSubmit={saveProfile}>
              <div className="group-field profile-avatar-field">
                <button type="button" className="profile-avatar-pick" ref={avatarPickRef} onClick={() => avatarInputRef.current.click()}
                  aria-label="프로필 사진 변경" title="프로필 사진 변경" disabled={saving}>
                  {avatarDraft ? (
                    <img className="profile-modal-avatar-preview" src={avatarDraft.url} alt="" onError={() => {
                      setAvatarDraft(null)
                      setAvatarError('이미지를 미리 볼 수 없어요. 다른 파일을 선택해 주세요.')
                    }} />
                  ) : !useDefaultAvatar && currentAvatarUrl && !avatarFailed ? (
                    <img className="profile-modal-avatar-preview" src={currentAvatarUrl} alt="" />
                  ) : (
                    <span className="profile-modal-avatar-preview profile-avatar-placeholder" aria-hidden="true">{[...(nickname.trim() || '나')][0]}</span>
                  )}
                  <span className="profile-avatar-edit-badge" aria-hidden="true">
                    <MaterialIcon name="edit" size={16} />
                  </span>
                </button>
                <input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={selectAvatar} disabled={saving} hidden />
                {!useDefaultAvatar && (currentAvatarUrl || avatarDraft) && (
                  <button type="button" className="profile-avatar-reset" onClick={previewDefaultAvatar} disabled={saving}>
                    기본 사진 사용
                  </button>
                )}
                {avatarError && <p className="profile-avatar-error" role="alert">{avatarError}</p>}
              </div>
              <label className="group-field profile-nickname-field" htmlFor="profile-nickname">닉네임
                <input id="profile-nickname" ref={nicknameRef} value={nickname} maxLength={20} onChange={(event) => setNickname(event.target.value)} autoComplete="nickname" aria-describedby="profile-nickname-help" disabled={saving} />
                <small id="profile-nickname-help">2~20자로 입력해 주세요.</small>
              </label>
              <div className="standard-modal-actions">
                <button type="submit" className="standard-modal-primary" disabled={saving || Boolean(avatarError)}>{saving ? <BounceLoader label="저장 중…" /> : '저장하기'}</button>
                <button type="button" className="standard-modal-secondary" onClick={closeEditor} disabled={saving}>취소하기</button>
              </div>
            </form>
          )}
        </StandardModal>
      )}

      <div className="profile-stat-grid" aria-label="학습 통계">
        <article className="profile-stat-card">
          <span className="profile-stat-icon xp" aria-hidden="true"><MaterialIcon name="bolt" size={20} /></span>
          {loading ? <LoadingSkeleton variant="stat-value" label="총 XP를 불러오는 중" /> : <strong>{(stats?.totalExp ?? profile?.totalExp ?? 0).toLocaleString()}</strong>}
          <small>총 XP</small>
        </article>
        <article className="profile-stat-card">
          <span className="profile-stat-icon solved" aria-hidden="true"><MaterialIcon name="check" size={20} /></span>
          {loading ? <LoadingSkeleton variant="stat-value" label="푼 문제 수를 불러오는 중" /> : <strong>{solved.toLocaleString()}</strong>}
          <small>푼 문제</small>
        </article>
        <article className="profile-stat-card">
          <span className="profile-stat-icon accuracy" aria-hidden="true"><MaterialIcon name="track_changes" size={20} /></span>
          {loading ? <LoadingSkeleton variant="stat-value" label="정답률을 불러오는 중" /> : <strong>{stats?.accuracy ?? 0}%</strong>}
          <small>정답률</small>
        </article>
      </div>

      {sections.length ? (
        <article className="profile-progress-card">
          <div className="profile-section-heading">
            <div><h3>학습 진행</h3><p>섹션별로 차근차근 채워 가요.</p></div>
            <a className="profile-section-link" href={learningPath} onClick={(event) => navigateFromLink(event, '학습')}>학습 계속하기</a>
          </div>
          <ul className="profile-section-list">
            {orderedSections.map((item) => {
              const percent = item.total ? Math.round((item.solved / item.total) * 100) : 0
              return (
                <li key={item.key}>
                  <div><span>섹션 {item.key} · {item.title}</span><small>{item.solved} / {item.total}</small></div>
                  <div className="profile-type-track" aria-label={`${item.title} 진행률 ${percent}%`}><span style={{ width: percent + '%' }} /></div>
                </li>
              )
            })}
          </ul>
        </article>
      ) : (
        <article className="profile-progress-card">
          <div className="profile-section-heading">
            <div><h3>학습 진행</h3><p>현재 언어의 전체 문제 기준</p></div>
            <a className="profile-section-link" href={learningPath} onClick={(event) => navigateFromLink(event, '학습')}>학습 계속하기</a>
          </div>
          <LoadingTransition loading={loading} skeleton={<LoadingSkeleton variant="progress" label="학습 진행률을 불러오는 중" />}>
          <div className="profile-progress-track" aria-label={`학습 진행률 ${progress}%`}><span style={{ width: progress + '%' }} /></div>
          <div className="profile-progress-foot"><span>{progress}% 완료</span><span>{solved} / {total}</span></div>
          </LoadingTransition>
        </article>
      )}

      <article className="profile-type-card">
        <div className="profile-section-heading">
          <div><h3>문제 유형별 기록</h3><p>유형별로 해결한 문제 수</p></div>
        </div>
        <LoadingTransition loading={loading} skeleton={<LoadingSkeleton variant="profile-types" label="문제 유형별 기록을 불러오는 중" />}>
        {typeStats.length ? (
          <ul className="profile-type-list">
            {typeStats.map((item) => (
              <li className="profile-type-row" key={item.type}>
                <span>{typeNames[item.type] || item.type}</span>
                <strong>{item.solved.toLocaleString()}<small>개</small></strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="profile-no-history">문제를 풀면 유형별 기록이 여기에 쌓여요.</p>
        )}
        </LoadingTransition>
      </article>

      <ExpHistory />
      <SubmissionHistory />
      </>}
    </section>
  )
}
