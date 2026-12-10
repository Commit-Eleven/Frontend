import { LoadingSkeleton } from '../common/LoadingSkeleton.jsx'
import { LoadingTransition } from '../common/LoadingTransition.jsx'
import { createPortal } from 'react-dom'
import { useEffect, useState } from 'react'
import { beginGoogleLogin } from '../../api/auth.js'
import { fetchMyProfile, fetchMyStats, resetMyAvatar, updateMyAvatar, updateMyNickname } from '../../api/community.js'
import { expSummary, fetchMyExp, fetchMySubmissions } from '../../api/learning.js'
import { DashboardPageHeader } from './DashboardPageHeader.jsx'
import { LocalPreviewNotice } from '../common/LocalPreviewNotice.jsx'
import { isAnonymousUiPreview } from '../../lib/uiPreview.js'
import { ToastViewport } from '../common/Toast.jsx'
import { useToast } from '../common/ToastContext.js'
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
const tierNames = { normal: '학습자', creator: '크리에이터', admin: '관리자' }

const formatDate = (value) => {
  const date = value ? new Date(value) : null
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    : ''
}

/** GET /users/me/exp — 최근에 얻은 경험치 */
function ExpHistory() {
  const preview = isAnonymousUiPreview()
  const [exp, setExp] = useState(null)
  const [failed, setFailed] = useState(preview)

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
        {exp && <strong>{exp.totalExp.toLocaleString()} <span>XP</span></strong>}
      </div>
      <LoadingTransition loading={!failed && !exp} skeleton={<LoadingSkeleton variant="history" label="경험치 기록을 불러오는 중" />}>
        {rows.length ? (
        <ul className="profile-history-list">
          {rows.map((row, index) => (
            <li key={(row.createdAt ?? '') + index}>
              <span>{row.problemTitle || row.reason || '학습 보상'}</span>
              <small>{formatDate(row.createdAt)}</small>
              <b className="is-plus">+{row.amount}</b>
            </li>
          ))}
        </ul>
        ) : <p className="profile-no-history">{preview ? '로그인하면 경험치 기록이 표시돼요.' : failed ? '경험치 기록을 불러오지 못했어요.' : '아직 얻은 경험치가 없어요.'}</p>}
      </LoadingTransition>
    </article>
  )
}

/** GET /users/me/submissions — 내 제출 이력(더 보기로 다음 페이지) */
function SubmissionHistory() {
  const preview = isAnonymousUiPreview()
  const [items, setItems] = useState([])
  const [nextCursor, setNextCursor] = useState(null)
  const [loading, setLoading] = useState(!preview)
  const [failed, setFailed] = useState(preview)

  const load = async (cursor, signal) => {
    try {
      const page = await fetchMySubmissions({ cursor, limit: 10 }, { signal })
      setItems((current) => (cursor ? [...current, ...page.items] : page.items))
      setNextCursor(page.nextCursor)
      setFailed(false)
    } catch (requestError) {
      if (requestError.name === 'CanceledError' || requestError.name === 'AbortError') return
      setFailed(true)
    }
    setLoading(false)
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
      </div>
      <LoadingTransition loading={loading && !items.length} skeleton={<LoadingSkeleton variant="history" label="제출 기록을 불러오는 중" />}>
        {items.length ? (
        <ul className="profile-history-list">
          {items.map((item) => (
            <li key={item.id}>
              <span>{item.title || item.problemId}<small> · {typeNames[item.type] || item.type || '문제'}{item.language ? ' · ' + (languageNames[item.language] || item.language) : ''}</small></span>
              <small>{formatDate(item.createdAt)}</small>
              <b className={item.isCorrect ? 'is-correct' : 'is-wrong'}>{item.isCorrect ? '정답' : '오답'}</b>
            </li>
          ))}
        </ul>
        ) : !loading ? <p className="profile-no-history">{preview ? '로그인하면 제출 기록이 표시돼요.' : failed ? '제출 기록을 불러오지 못했어요.' : '아직 제출한 답안이 없어요.'}</p> : null}
      </LoadingTransition>
      {loading && items.length > 0 && <LoadingSkeleton variant="history" label="제출 기록을 불러오는 중" />}
      {!loading && nextCursor && (
        <button type="button" className="profile-more-button" onClick={() => { setLoading(true); load(nextCursor) }}>더 보기</button>
      )}
    </article>
  )
}

export function ProfilePage({ onNavigate, journey, completed = [] }) {
  const anonymousPreview = isAnonymousUiPreview()
  const notify = useToast()
  const [showAllSections, setShowAllSections] = useState(false)
  const [profile, setProfile] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(!anonymousPreview)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState('')
  const [avatarSaving, setAvatarSaving] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!editing) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !saving && !avatarSaving) {
        setEditing(false)
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [editing, saving, avatarSaving])

  const reloadProfile = () => {
    setLoading(true)
    setError(null)
    setReloadKey((key) => key + 1)
  }

  useEffect(() => {
    if (anonymousPreview) return undefined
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
  }, [anonymousPreview, reloadKey])

  const saveNickname = async (event) => {
    event.preventDefault()
    const value = nickname.trim().replace(/\s+/g, ' ')
    if (value.length < 2 || value.length > 20) {
      notify('닉네임은 2자 이상 20자 이하로 입력해 주세요.', { tone: 'error', scope: 'profile-modal' })
      return
    }
    setSaving(true)
    try {
      const updated = await updateMyNickname(value)
      setProfile((current) => ({ ...current, ...updated }))
      setNickname(updated.nickname || value)
      notify('닉네임을 저장했어요.', { scope: 'profile-modal' })
    } catch (requestError) {
      notify(requestError.message || '닉네임을 저장하지 못했어요.', { tone: 'error', scope: 'profile-modal' })
    } finally {
      setSaving(false)
    }
  }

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

  const saveAvatar = async (event) => {
    event.preventDefault()
    if (avatarSaving) return
    const image = event.currentTarget.elements.image.files[0]
    if (!image) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(image.type)) {
      setNotice('PNG, JPG 또는 WebP 이미지를 선택해 주세요.')
      return
    }
    if (image.size > avatarMaxBytes) {
      notify('프로필 사진은 2MB 이하로 선택해 주세요.', { tone: 'error', scope: 'profile-modal' })
      return
    }
    setAvatarSaving(true)
    try {
      const updated = await updateMyAvatar(image)
      const confirmed = await refreshAvatar(updated.avatarUrl)
      notify(confirmed ? '프로필 사진을 변경했어요.' : '사진은 저장했지만 최신 프로필을 다시 불러오지 못했어요.', { tone: confirmed ? 'success' : 'error', scope: 'profile-modal' })
    } catch (requestError) {
      notify(requestError.message || '프로필 사진을 변경하지 못했어요.', { tone: 'error', scope: 'profile-modal' })
    } finally {
      setAvatarSaving(false)
    }
  }

  const resetAvatar = async () => {
    if (avatarSaving) return
    setAvatarSaving(true)
    try {
      await resetMyAvatar()
      const confirmed = await refreshAvatar(null)
      notify(confirmed ? '프로필 사진을 기본 이미지로 되돌렸어요.' : '기본 이미지로 저장했지만 최신 프로필을 다시 불러오지 못했어요.', { tone: confirmed ? 'success' : 'error', scope: 'profile-modal' })
    } catch (requestError) {
      notify(requestError.message || '프로필 사진을 되돌리지 못했어요.', { tone: 'error', scope: 'profile-modal' })
    } finally {
      setAvatarSaving(false)
    }
  }

  if (error?.status === 401 && !anonymousPreview) {
    return (
      <section className="profile-page">
        <DashboardPageHeader eyebrow="내 학습 기록" title="프로필" description="학습 진행 상황과 계정 정보를 확인해요." />
        <div className="profile-auth-state">
          <span aria-hidden="true">○</span>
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
  const visibleSections = showAllSections ? orderedSections : orderedSections.slice(0, 2)
  const typeStats = Array.isArray(stats?.byType) ? stats.byType : []
  const currentAvatarUrl = profile?.avatarUrl ?? profile?.imageUrl ?? ''
  return (
    <section className="profile-page">
      <DashboardPageHeader
        eyebrow="내 학습 기록"
        title="프로필"
        description="배운 내용을 돌아보고 다음 목표를 정해 보세요."
        action={<button type="button" className="profile-settings-link" onClick={() => onNavigate('설정')}>설정</button>}
      />
      <LocalPreviewNotice visible={anonymousPreview} />

      <LoadingTransition loading={loading} skeleton={<LoadingSkeleton variant="profile" label="프로필을 불러오는 중" />}>
      {error ? (
        <div className="profile-error" role="alert">
          <p>프로필을 불러오지 못했어요.</p>
          <span>{error.message}</span>
          <button type="button" onClick={reloadProfile}>다시 시도</button>
        </div>
      ) : <>

      <article className="profile-hero">
        <div className="profile-identity">
          <div className="profile-avatar-column">
            <button type="button" className="profile-avatar-trigger" aria-label="프로필 수정 열기" onClick={() => setEditing(true)} disabled={avatarSaving}>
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
              <span className="profile-tier">{tierNames[profile?.tier] || '학습자'}</span>
            </div>
            <p>#{profile?.tag || '----'} · {languageNames[profile?.studyLanguage] || '학습 언어 미설정'}</p>
            <span className="profile-level">{levelNames[profile?.studyLevel] || '기초부터 차근차근'}</span>
          </div>
        </div>
        <button type="button" className="profile-edit-button" onClick={() => setEditing(true)}>
          프로필 수정
        </button>
      </article>

      {editing && createPortal(
        <div className="profile-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving && !avatarSaving) setEditing(false) }}>
          <section className="profile-edit-modal" role="dialog" aria-modal="true" aria-labelledby="profile-modal-title">
            <ToastViewport scope="profile-modal" />
            <button type="button" className="profile-modal-close" aria-label="프로필 수정 닫기" onClick={() => setEditing(false)} disabled={saving || avatarSaving}>×</button>
            <div className="profile-modal-heading">
              <span aria-hidden="true">✦</span>
              <div><h2 id="profile-modal-title">프로필 수정</h2><p>닉네임과 프로필 사진을 함께 바꿀 수 있어요.</p></div>
            </div>
            <form className="profile-edit-form" onSubmit={saveNickname}>
                <label htmlFor="profile-nickname">닉네임</label>
                <div>
                  <input id="profile-nickname" value={nickname} maxLength={20} onChange={(event) => setNickname(event.target.value)} autoComplete="nickname" autoFocus />
                  <button type="submit" disabled={saving}>{saving ? '저장 중…' : '저장'}</button>
                </div>
                <small>친구에게 표시되는 이름이에요. 2~20자로 입력해 주세요.</small>
            </form>
            <div className="profile-modal-divider" />
            <form className="profile-avatar-form" onSubmit={saveAvatar}>
              <label htmlFor="profile-avatar-file">프로필 사진</label>
              {currentAvatarUrl && !avatarFailed && <img className="profile-modal-avatar-preview" src={currentAvatarUrl} alt="현재 프로필 사진" />}
              <div>
                <input
                  id="profile-avatar-file"
                  name="image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-describedby="profile-avatar-formats"
                  disabled={avatarSaving}
                  required
                />
                <button type="submit" disabled={avatarSaving}>{avatarSaving ? '저장 중…' : '사진 저장'}</button>
              </div>
              <small id="profile-avatar-formats">JPG, PNG, WebP · 최대 2MB</small>
              {currentAvatarUrl && <button type="button" className="profile-avatar-action profile-avatar-reset-modal" onClick={resetAvatar} disabled={avatarSaving}>{avatarSaving ? '처리 중…' : '기본 이미지로 되돌리기'}</button>}
            </form>
          </section>
        </div>,
        document.body,
      )}

      <div className="profile-stat-grid" aria-label="학습 통계">
        <article className="profile-stat-card">
          <span className="profile-stat-icon xp" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8" /><path d="M12 7v10M9.5 9.5h5M9.5 14.5h5" /></svg></span>
          <strong>{(stats?.totalExp ?? profile?.totalExp ?? 0).toLocaleString()}</strong>
          <small>총 XP</small>
        </article>
        <article className="profile-stat-card">
          <span className="profile-stat-icon solved" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m5 12 4.5 4.5L19 7" /></svg></span>
          <strong>{solved.toLocaleString()}</strong>
          <small>푼 문제</small>
        </article>
        <article className="profile-stat-card">
          <span className="profile-stat-icon accuracy" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /></svg></span>
          <strong>{stats?.accuracy ?? 0}%</strong>
          <small>정답률</small>
        </article>
      </div>

      {sections.length ? (
        <article className="profile-progress-card">
          <div className="profile-section-heading">
            <div><h3>학습 진행</h3><p>섹션별로 차근차근 채워 가요.</p></div>
            <button type="button" onClick={() => onNavigate('학습')}>학습 계속하기 <b aria-hidden="true">→</b></button>
          </div>
          <ul className="profile-section-list">
            {visibleSections.map((item) => {
              const percent = item.total ? Math.round((item.solved / item.total) * 100) : 0
              return (
                <li key={item.key}>
                  <div><span>섹션 {item.key} · {item.title}</span><small>{item.solved} / {item.total}</small></div>
                  <div className="profile-type-track" aria-label={`${item.title} 진행률 ${percent}%`}><span style={{ width: percent + '%' }} /></div>
                </li>
              )
            })}
          </ul>
          {orderedSections.length > 2 && (
            <button type="button" className="profile-more-button" onClick={() => setShowAllSections((value) => !value)}>
              {showAllSections ? '접기' : `더 보기 (${orderedSections.length - 2})`}
            </button>
          )}
        </article>
      ) : (
        <article className="profile-progress-card">
          <div className="profile-section-heading">
            <div><h3>학습 진행</h3><p>현재 언어의 전체 문제 기준</p></div>
            <strong>{solved} <span>/ {total}</span></strong>
          </div>
          <div className="profile-progress-track" aria-label={`학습 진행률 ${progress}%`}><span style={{ width: progress + '%' }} /></div>
          <div className="profile-progress-foot"><span>{progress}% 완료</span><button type="button" onClick={() => onNavigate('학습')}>학습 계속하기 <b aria-hidden="true">→</b></button></div>
        </article>
      )}

      <article className="profile-type-card">
        <div className="profile-section-heading">
          <div><h3>문제 유형별 기록</h3><p>유형별로 해결한 문제를 확인해요.</p></div>
          <button type="button" onClick={() => onNavigate('오답 노트')}>오답 노트</button>
        </div>
        {typeStats.length ? (
          <div className="profile-type-list">
            {typeStats.map((item) => {
              const percent = item.total ? Math.round((item.solved / item.total) * 100) : 0
              return (
                <div className="profile-type-row" key={item.type}>
                  <div><span>{typeNames[item.type] || item.type}</span><small>{item.solved} / {item.total}</small></div>
                  <div className="profile-type-track"><span style={{ width: percent + '%' }} /></div>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="profile-no-history">문제를 풀면 유형별 기록이 여기에 쌓여요.</p>
        )}
      </article>

      <ExpHistory />
      <SubmissionHistory />
      </>}
      </LoadingTransition>
    </section>
  )
}
