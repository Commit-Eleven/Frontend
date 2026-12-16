import { BounceLoader } from '../common/BounceLoader.jsx';
import { StandardModal } from '../common/StandardModal.jsx'
import { SlidingTabs } from '../common/SlidingTabs.jsx';
import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { LoadingSkeleton } from '../common/LoadingSkeleton.jsx'
import { LoadingTransition } from '../common/LoadingTransition.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { authorizationHeaders, beginGoogleLogin } from '../../api/auth.js'
import {
  acceptFriendRequest,
  fetchFriends,
  removeFriend,
  searchPeople,
  sendFriendRequest,
} from '../../api/community.js'
import { DashboardPageHeader, DashboardToolbarButton } from './DashboardPageHeader.jsx'
import { LocalPreviewNotice } from '../common/LocalPreviewNotice.jsx'
import { isAnonymousUiPreview } from '../../lib/uiPreview.js'
import { useToast } from '../common/ToastContext.js'
import './FriendsPage.css'

const friendActions = {
  accept: { title: '친구 요청을 수락할까요?', description: '님이 보낸 친구 요청을 수락합니다.', label: '수락하기' },
  reject: { title: '친구 요청을 거절할까요?', description: '님이 보낸 친구 요청을 거절합니다.', label: '거절하기' },
  cancel: { title: '친구 요청을 취소할까요?', description: '님에게 보낸 친구 요청을 취소합니다.', label: '요청 취소하기' },
  remove: { title: '친구를 삭제할까요?', description: '님을 친구 목록에서 삭제합니다.', label: '삭제하기' },
}

function initialFor(name = '') {
  return [...name.trim()][0] || '?'
}

function PersonAvatar({ name, size = 'normal' }) {
  return <span className={'community-avatar ' + size}>{initialFor(name)}</span>
}

function PersonIdentity({ user }) {
  return (
    <div className="community-person-identity">
      <PersonAvatar name={user.nickname} />
      <div className="community-person-copy">
        <strong>{user.nickname || '코드 학습자'}</strong>
        <span>#{user.tag || '----'}</span>
      </div>
    </div>
  )
}

function EmptyFriends({ title, description }) {
  return (
    <div className="community-empty">
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  )
}

export function FriendSearchHint({ query }) {
  if (query.trim().length >= 2) return null;
  return (
    <div className="friends-search-hint">
      <p>닉네임으로 친구를 찾아보세요</p>
      <span>두 글자 이상 입력하면 검색 결과가 표시돼요.</span>
    </div>
  );
}

export function FriendSearchAction({ requested, sending, disabled, onClick }) {
  return (
    <button type="button" className="friends-search-action" disabled={disabled} onClick={onClick}>
      {requested ? '요청됨' : sending ? <BounceLoader label="전송 중" /> : '친구 추가'}
    </button>
  );
}

export function FriendsPage() {
  const anonymousPreview = isAnonymousUiPreview()
  const loggedIn = Boolean(authorizationHeaders().Authorization)
  const notify = useToast()
  const [friends, setFriends] = useState([])
  const [loading, setLoading] = useState(!anonymousPreview)
  const [loadError, setLoadError] = useState(null)
  const [activeTab, setActiveTab] = useState('friends')
  const [addingFriend, setAddingFriend] = useState(false)
  const searchInputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [requestedIds, setRequestedIds] = useState(() => new Set())
  const [actionId, setActionId] = useState(null)
  const [confirmation, setConfirmation] = useState(null)
  const cancelConfirmationRef = useRef(null)
  const [confirmationError, setConfirmationError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const reloadFriends = () => {
    if (anonymousPreview) return
    setLoading(true)
    setLoadError(null)
    setReloadKey((key) => key + 1)
  }

  useEffect(() => {
    if (!loggedIn) return undefined
    const controller = new AbortController()
    fetchFriends({ signal: controller.signal })
      .then(setFriends)
      .catch((error) => {
        if (error.name === 'CanceledError' || error.name === 'AbortError') return
        setLoadError(error)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [loggedIn, reloadKey])

  useEffect(() => {
    const term = query.trim()
    if (term.length < 2) return undefined
    if (anonymousPreview || !addingFriend) return undefined

    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setSearching(true)
      setSearchError('')
      searchPeople(term, { signal: controller.signal })
        .then((people) => { if (!controller.signal.aborted) setSearchResults(people) })
        .catch((error) => {
          if (controller.signal.aborted || error.name === 'CanceledError' || error.name === 'AbortError') return
          setSearchError(error.status === 401 ? '로그인하면 친구를 찾을 수 있어요.' : error.message)
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false)
        })
    }, 250)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [addingFriend, anonymousPreview, query])

  const accepted = useMemo(() => friends.filter((item) => item.status === 'accepted'), [friends])
  const incoming = useMemo(
    () => friends.filter((item) => item.status === 'pending' && item.direction === 'incoming'),
    [friends],
  )
  const outgoing = useMemo(
    () => friends.filter((item) => item.status === 'pending' && item.direction === 'outgoing'),
    [friends],
  )
  const visible = activeTab === 'friends' ? accepted : activeTab === 'incoming' ? incoming : outgoing

  function updateSearch(value) {
    setQuery(value)
    setSearchResults([])
    setSearchError('')
    setSearching(!anonymousPreview && value.trim().length >= 2)
  }

  function closeSearch() {
    setAddingFriend(false)
    updateSearch('')
  }

  const handleSendRequest = async (user) => {
    setActionId(user.id)
    try {
      await sendFriendRequest(user.id)
      setRequestedIds((current) => new Set([...current, user.id]))
      closeSearch()
      notify('친구 요청을 보냈어요.')
      reloadFriends()
    } catch (error) {
      setSearchError(error.status === 401 ? '로그인하면 친구 요청을 보낼 수 있어요.' : error.message)
    } finally {
      setActionId(null)
    }
  }

  const closeConfirmation = () => {
    setConfirmation(null)
    setConfirmationError('')
  }

  const confirmFriendAction = async () => {
    if (!confirmation || actionId !== null) return
    const { item, action } = confirmation
    setActionId(item.friendshipId)
    setConfirmationError('')
    try {
      if (action === 'accept') {
        await acceptFriendRequest(item.friendshipId)
        notify(item.user.nickname + ' 님과 친구가 되었어요.')
        reloadFriends()
      } else {
        await removeFriend(item.friendshipId)
        setFriends((current) => current.filter((friend) => friend.friendshipId !== item.friendshipId))
        setRequestedIds((current) => {
          const next = new Set(current)
          next.delete(item.user.id)
          return next
        })
        notify(action === 'remove' ? item.user.nickname + ' 님을 친구 목록에서 삭제했습니다.' : '친구 요청을 정리했어요.')
      }
      closeConfirmation()
    } catch (error) {
      setConfirmationError(error.status === 401 ? '로그인이 만료되었습니다. 다시 로그인해 주세요.' : '요청을 처리하지 못했습니다. 다시 시도해 주세요.')
    } finally {
      setActionId(null)
    }
  }

  const confirmationCopy = confirmation && friendActions[confirmation.action]

  return (
    <section className="friends-page">
      <DashboardPageHeader
        eyebrow="함께 배우기"
        title="친구"
        description="친구를 찾고, 서로의 학습 기록을 응원해 보세요."
      />
      <LocalPreviewNotice visible={anonymousPreview} />

      {addingFriend && (
        <StandardModal dismissOnBackdrop={false} title="친구 추가하기" onClose={closeSearch} closeDisabled={actionId !== null} initialFocusRef={searchInputRef}>
          <div className="search-field">
            <MaterialIcon name="search" size={20} />
            <input
              type="search"
              maxLength={35}
              value={query}
              ref={searchInputRef}
              onChange={(event) => updateSearch(event.target.value)}
              placeholder="닉네임 검색"
              aria-label="친구 닉네임 검색"
            />
            {query && <button type="button" onClick={() => { updateSearch(''); searchInputRef.current?.focus() }} aria-label="검색어 지우기"><MaterialIcon name="close" size={18} /></button>}
          </div>
          <FriendSearchHint query={query} />
          {anonymousPreview && query.trim().length >= 2 ? (
            <div className="friends-inline-error" role="status">친구 검색은 로그인 후 사용할 수 있어요.</div>
          ) : searchError && (
            <div className="friends-inline-error" role="status">
              <span>{searchError}</span>
              {searchError.includes('로그인') && <button type="button" onClick={() => beginGoogleLogin()}>Google로 로그인</button>}
            </div>
          )}
          {!anonymousPreview && query.trim().length >= 2 && (
            <div className="friends-search-results" aria-live="polite">
              {searching ? <p className="friends-result-message">찾는 중…</p> : null}
              {!searching && searchResults.length === 0 && !searchError ? (
                <p className="friends-result-message">검색 결과가 없어요.</p>
              ) : null}
              {searchResults.map((user) => {
                const alreadyListed = friends.some((item) => item.user.id === user.id)
                const requested = requestedIds.has(user.id) || alreadyListed
                return (
                  <div className="friends-search-result" key={user.id}>
                    <PersonIdentity user={user} />
                    <FriendSearchAction requested={requested} sending={actionId === user.id}
                      disabled={requested || actionId !== null} onClick={() => handleSendRequest(user)} />
                  </div>
                )
              })}
            </div>
          )}
        </StandardModal>
      )}

      {confirmationCopy && (
        <StandardModal
          title={confirmationCopy.title}
          onClose={closeConfirmation}
          closeDisabled={actionId !== null}
          initialFocusRef={cancelConfirmationRef}
        >
          <p>{confirmation.item.user.nickname} {confirmationCopy.description}</p>
          {confirmationError && <p className="friends-confirmation-error" role="alert">{confirmationError}</p>}
          <div className="standard-modal-actions">
            <button type="button" className={confirmation.action === 'accept' ? 'standard-modal-primary' : 'standard-modal-danger'} disabled={actionId !== null} onClick={confirmFriendAction}>
              {actionId !== null ? <BounceLoader label="처리 중…" /> : confirmationCopy.label}
            </button>
            <button ref={cancelConfirmationRef} type="button" className="standard-modal-secondary" disabled={actionId !== null} onClick={closeConfirmation}>취소하기</button>
          </div>
        </StandardModal>
      )}

      <div className="friends-list-section">
        <div className="friends-toolbar">
          <SlidingTabs appearance="segmented" className="friends-tabs" label="친구 목록" selected={activeTab}>
            <button type="button" role="tab" aria-selected={activeTab === 'friends'} className={activeTab === 'friends' ? 'is-active' : ''} onClick={() => setActiveTab('friends')}>
              친구 <span>{accepted.length}</span>
            </button>
            <button type="button" role="tab" aria-selected={activeTab === 'incoming'} className={activeTab === 'incoming' ? 'is-active' : ''} onClick={() => setActiveTab('incoming')}>
              받은 요청 <span>{incoming.length}</span>
            </button>
            <button type="button" role="tab" aria-selected={activeTab === 'outgoing'} className={activeTab === 'outgoing' ? 'is-active' : ''} onClick={() => setActiveTab('outgoing')}>
              보낸 요청 <span>{outgoing.length}</span>
            </button>
          </SlidingTabs>
          <DashboardToolbarButton onClick={() => loggedIn || anonymousPreview ? setAddingFriend(true) : beginGoogleLogin()}>친구 추가하기</DashboardToolbarButton>
        </div>

        {(!loggedIn && !anonymousPreview) || loadError?.status === 401 ? (
          <div className="friends-auth-card">
            <h3>친구 기능을 사용하려면 로그인해 주세요</h3>
            <p>Google 계정으로 로그인하면 친구 요청과 학습 순위를 볼 수 있어요.</p>
            <button type="button" onClick={() => beginGoogleLogin()}>Google로 로그인</button>
          </div>
        ) : loadError ? (
          <div className="friends-error" role="alert">
            <p>친구 목록을 불러오지 못했어요.</p>
            <span>{loadError.message}</span>
            <button type="button" onClick={reloadFriends}>다시 시도</button>
          </div>
        ) : (
          <LoadingTransition loading={loading} skeleton={<LoadingSkeleton variant="friends" label="친구 목록을 불러오는 중" />}>
          {visible.length ? (
          <div className="friends-list">
            {visible.map((item) => (
              <article className="friend-row" key={item.friendshipId}>
                <PersonIdentity user={item.user} />
                <div className="friend-row-actions">
                  {activeTab === 'incoming' ? (
                    <>
                      <button type="button" className="friends-text-button is-accept" disabled={actionId !== null} onClick={() => setConfirmation({ item, action: 'accept' })}>
                        수락
                      </button>
                      <button type="button" className="friends-text-button is-danger" disabled={actionId !== null} onClick={() => setConfirmation({ item, action: 'reject' })}>
                        거절
                      </button>
                    </>
                  ) : activeTab === 'outgoing' ? (
                    <button type="button" className="friends-text-button is-danger" disabled={actionId !== null} onClick={() => setConfirmation({ item, action: 'cancel' })}>
                      요청 취소
                    </button>
                  ) : (
                    <button type="button" className="friends-text-button is-danger" aria-label={`${item.user.nickname} 친구 삭제`} disabled={actionId !== null} onClick={() => setConfirmation({ item, action: 'remove' })}>친구 삭제</button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyFriends
            title={anonymousPreview ? '로그인 후 친구 목록이 표시돼요' : activeTab === 'friends' ? '아직 친구가 없어요' : activeTab === 'incoming' ? '받은 요청이 없어요' : '보낸 요청이 없어요'}
            description={anonymousPreview ? '로컬 미리보기에서는 계정에 저장된 친구 데이터를 불러오지 않아요.' : activeTab === 'friends' ? '친구 추가하기에서 함께 학습할 친구를 찾아보세요.' : '새로운 친구 요청이 오면 여기에서 확인할 수 있어요.'}
          />
        )}
          </LoadingTransition>
        )}
      </div>
    </section>
  )
}
