import { AvatarCropEditor } from './AvatarCropEditor.jsx'
import { pathForHomeItem } from '../../app/routes.js'
import { StandardModal } from '../common/StandardModal.jsx';
import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { LoadingSkeleton } from '../common/LoadingSkeleton.jsx'
import { LoadingTransition } from '../common/LoadingTransition.jsx'
import { useEffect, useRef, useState } from 'react'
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

export function ProfilePage({ onNavigate, languageCode, journey, completed = [] }) {
  const learningPath = pathForHomeItem('학습', languageCode)
  const wrongNotesPath = pathForHomeItem('오답 노트', languageCode)

  function navigateFromLink(event, item) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onNavigate(item)
  }

  const anonymousPreview = isAnonymousUiPreview()
  const notify = useToast()
  const [showAllSections, setShowAllSections] = useState(false)
  const [profile, setProfile] = useState(null)
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(!anonymousPreview)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [nickname, setNickname] = useState('')
  const [avatarDraft, setAvatarDraft] = useState(null)
  const [cropSource, setCropSource] = useState(null)
  const [cropping, setCropping] = useState(false)
  const [removeAvatar, setRemoveAvatar] = useState(false)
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
    setRemoveAvatar(false)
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
      setCropSource({ name: image.name, url: URL.createObjectURL(image) })
    }
  }

  function closeCrop() {
    setCropSource(null)
    requestAnimationFrame(() => avatarPickRef.current?.focus())
  }

  function applyAvatarCrop(image) {
    setAvatarDraft({ image, name: cropSource.name, url: URL.createObjectURL(image) })
    setRemoveAvatar(false)
    closeCrop()
  }

  function resetAvatarDraft() {
    avatarInputRef.current.value = ''
    setAvatarDraft(null)
    setAvatarError('')
    setRemoveAvatar(true)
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
      if (avatarDraft || removeAvatar) {
        let fallbackUrl = null
        if (avatarDraft) {
          const updated = await updateMyAvatar(avatarDraft.image)
          fallbackUrl = updated.avatarUrl
        } else {
          await resetMyAvatar()
        }
        const confirmed = await refreshAvatar(fallbackUrl)
        if (!confirmed) notify('변경사항을 저장했지만 최신 사진을 다시 불러오지 못했어요.', { tone: 'error' })
        else notify('프로필을 저장했어요.')
      } else if (nicknameSaved) {
        notify('프로필을 저장했어요.')
      }
      setAvatarDraft(null)
      setRemoveAvatar(false)
      setEditing(false)
    } catch (requestError) {
      const fallback = changeNickname && !nicknameSaved ? '닉네임을 저장하지 못했어요.' : '프로필 사진을 저장하지 못했어요.'
      const message = requestError.message || fallback
      notify(nicknameSaved ? '닉네임을 저장했어요. ' + message : message, { tone: 'error', scope: 'profile-modal' })
    } finally {
      setSaving(false)
    }
  }

  if (error?.status === 401 && !anonymousPreview) {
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
  const visibleSections = showAllSections ? orderedSections : orderedSections.slice(0, 2)
  const typeStats = Array.isArray(stats?.byType) ? stats.byType : []
  const currentAvatarUrl = profile?.avatarUrl ?? profile?.imageUrl ?? ''
  return (
    <section className="profile-page">
      <DashboardPageHeader
        eyebrow="내 학습 기록"
        title="프로필"
        description="배운 내용을 돌아보고 다음 목표를 정해 보세요."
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
              <span className="profile-tier">{tierNames[profile?.tier] || '학습자'}</span>
            </div>
            <p>#{profile?.tag || '----'}</p>
            <span className="profile-level">{levelNames[profile?.studyLevel] || '기초부터 차근차근'}</span>
          </div>
        </div>
        <button type="button" className="profile-edit-button" aria-label="프로필 수정" title="프로필 수정" onClick={() => setEditing(true)}>
          <MaterialIcon name="edit" size={18} />
        </button>
      </article>

      {editing && (
        <StandardModal title={cropSource ? '사진 미리보기' : '프로필 수정'} onClose={cropSource ? closeCrop : closeEditor} closeDisabled={saving || cropping} initialFocusRef={nicknameRef}>
          <ToastViewport scope="profile-modal" />
          {cropSource ? (
            <AvatarCropEditor source={cropSource.url} busy={cropping} onBusy={setCropping} onApply={applyAvatarCrop} onCancel={closeCrop} />
          ) : (
            <form className="profile-edit-form" onSubmit={saveProfile}>
              <label className="group-field" htmlFor="profile-nickname">닉네임
                <input id="profile-nickname" ref={nicknameRef} value={nickname} maxLength={20} onChange={(event) => setNickname(event.target.value)} autoComplete="nickname" aria-describedby="profile-nickname-help" disabled={saving} />
                <small id="profile-nickname-help">2~20자로 입력해 주세요.</small>
              </label>
              <div className="group-field profile-avatar-field">
                <span>프로필 사진</span>
                <div className="profile-avatar-picker">
                  {avatarDraft ? (
                    <img className="profile-modal-avatar-preview" src={avatarDraft.url} alt="선택한 프로필 사진 미리보기" onError={() => {
                      avatarInputRef.current.value = ''
                      setAvatarDraft(null)
                      setAvatarError('이미지를 미리 볼 수 없어요. 다른 파일을 선택해 주세요.')
                    }} />
                  ) : currentAvatarUrl && !avatarFailed && !removeAvatar ? (
                    <img className="profile-modal-avatar-preview" src={currentAvatarUrl} alt="현재 프로필 사진" />
                  ) : (
                    <span className="profile-modal-avatar-preview profile-avatar-placeholder" aria-hidden="true">{[...(nickname.trim() || '나')][0]}</span>
                  )}
                  <div className="profile-avatar-picker-copy">
                    {avatarDraft && <span className="profile-avatar-filename" title={avatarDraft.name}>{avatarDraft.name}</span>}
                    <small id="profile-avatar-formats">JPG, PNG, WebP · 최대 2MB</small>
                  </div>
                  <button type="button" className="profile-avatar-pick" ref={avatarPickRef} onClick={() => avatarInputRef.current.click()} aria-describedby="profile-avatar-formats" disabled={saving}>
                    {avatarDraft ? '사진 변경' : '사진 선택'}
                  </button>
                  <input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={selectAvatar} disabled={saving} hidden />
                </div>
                {avatarError && <p className="profile-avatar-error" role="alert">{avatarError}</p>}
                {removeAvatar ? <small>저장하면 기본 이미지로 바뀌어요.</small> : currentAvatarUrl && (
                  <button type="button" className="profile-avatar-action profile-avatar-reset-modal" onClick={resetAvatarDraft} disabled={saving}>기본 이미지로 되돌리기</button>
                )}
              </div>
              <div className="standard-modal-actions">
                <button type="submit" className="standard-modal-primary" disabled={saving || Boolean(avatarError)}>{saving ? '저장 중…' : '저장하기'}</button>
                <button type="button" className="standard-modal-secondary" onClick={closeEditor} disabled={saving}>취소</button>
              </div>
            </form>
          )}
        </StandardModal>
      )}

      <div className="profile-stat-grid" aria-label="학습 통계">
        <article className="profile-stat-card">
          <span className="profile-stat-icon xp" aria-hidden="true"><MaterialIcon name="bolt" size={20} /></span>
          <strong>{(stats?.totalExp ?? profile?.totalExp ?? 0).toLocaleString()}</strong>
          <small>총 XP</small>
        </article>
        <article className="profile-stat-card">
          <span className="profile-stat-icon solved" aria-hidden="true"><MaterialIcon name="check" size={20} /></span>
          <strong>{solved.toLocaleString()}</strong>
          <small>푼 문제</small>
        </article>
        <article className="profile-stat-card">
          <span className="profile-stat-icon accuracy" aria-hidden="true"><MaterialIcon name="track_changes" size={20} /></span>
          <strong>{stats?.accuracy ?? 0}%</strong>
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
          <div className="profile-progress-foot"><span>{progress}% 완료</span><a className="profile-section-link" href={learningPath} onClick={(event) => navigateFromLink(event, '학습')}>학습 계속하기</a></div>
        </article>
      )}

      <article className="profile-type-card">
        <div className="profile-section-heading">
          <div><h3>문제 유형별 기록</h3><p>유형별로 해결한 문제 수</p></div>
          <a className="profile-section-link" href={wrongNotesPath} onClick={(event) => navigateFromLink(event, '오답 노트')}>오답 노트</a>
        </div>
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
      </article>

      <ExpHistory />
      <SubmissionHistory />
      </>}
      </LoadingTransition>
    </section>
  )
}
