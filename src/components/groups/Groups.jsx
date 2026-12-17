import { PeopleSearchAction, PeopleSearchField, PeopleSearchHint, PersonAvatar, PersonIdentity } from '../common/PeopleSearch.jsx'
import { BounceLoader } from '../common/BounceLoader.jsx';
import { StandardModal } from '../common/StandardModal.jsx';
import { SlidingTabs } from '../common/SlidingTabs.jsx';
import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { LoadingSkeleton } from '../common/LoadingSkeleton.jsx'
import { LoadingTransition } from '../common/LoadingTransition.jsx'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DashboardPageHeader, DashboardToolbarButton } from '../dashboard/DashboardPageHeader.jsx'
import { beginGoogleLogin } from '../../api/auth.js'
import { searchPeople, tokenUserId } from '../../api/community.js'
import {
  GROUP_CAPACITY_DEFAULT,
  GROUP_CAPACITY_MAX,
  GROUP_CAPACITY_MIN,
  GROUP_DESCRIPTION_MAX,
  GROUP_NAME_MAX,
  acceptGroupInvite,
  canUseGroupApi,
  cancelJoinRequest,
  createGroup,
  deleteGroup,
  fetchGroup,
  fetchGroupPreview,
  fetchGroupRanking,
  fetchJoinRequests,
  fetchMyGroupInvites,
  fetchMyGroups,
  inviteToGroup,
  groupUpdateBody,
  joinGroup,
  leaveGroup,
  rejectGroupInvite,
  respondJoinRequest,
  searchGroups,
  transferGroupOwner,
  updateGroup,
} from '../../api/groups.js'
import { groupErrorMessage, validateGroup } from '../../lib/groups.js'
import { isAnonymousUiPreview } from '../../lib/uiPreview.js'
import { LocalPreviewNotice } from '../common/LocalPreviewNotice.jsx'
import { ToastViewport } from '../common/Toast.jsx'
import { useToast } from '../common/ToastContext.js'
import { GroupDetailMeta, GroupSearchForm, GroupVisibilityField } from './GroupDetailPanels.jsx'
import './Groups.css'

const emptyGroup = () => ({ name: '', description: '', capacity: String(GROUP_CAPACITY_DEFAULT) })
// 예전 버전이 브라우저에 저장하던 그룹 데이터 키. 서버 저장으로 바뀌어 지웁니다.
const legacyGroupsKey = 'codegram.groups.v1'
const isAbort = (error) => error?.name === 'CanceledError' || error?.name === 'AbortError'
const displayName = (person) => `${person.nickname || '학습자'}${person.tag ? ' #' + person.tag : ''}`

function resizeDescription(textarea) {
  if (!textarea) return
  textarea.style.height = 'auto'
  textarea.style.height = `${textarea.scrollHeight}px`
}

function GroupCard({ group, onOpen, children }) {
  return (
    <article className="group-card">
      <button type="button" className="group-card-open" onClick={onOpen} aria-label={group.name + ' 상세 보기'} />
      <div className="group-card-top">
        <h2>{group.name}</h2>
        {children || (group.role && <span className="group-category">{group.role === 'owner' ? '방장' : '멤버'}</span>)}
      </div>
      {group.description && <p className="group-description">{group.description}</p>}
      <div className="group-card-footer">
        <span className="group-card-member-count">멤버 {group.memberCount}명{group.capacity ? ` / ${group.capacity}명` : ''}</span>
      </div>
    </article>
  )
}

function InviteMembers({ groupId, memberIds, open, onClose }) {
  const notify = useToast()
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const term = query.trim()
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [inviteError, setInviteError] = useState('')
  const [invited, setInvited] = useState([])
  const [inviting, setInviting] = useState(null)

  useEffect(() => {
    if (!open || term.length < 2) return undefined
    const controller = new AbortController()
    const { signal } = controller
    const timer = window.setTimeout(() => {
      searchPeople(term, { signal })
        .then((people) => { if (!signal.aborted) setResults(people) })
        .catch((error) => {
          if (!signal.aborted) setSearchError(groupErrorMessage(error, '사용자를 찾지 못했어요.'))
        })
        .finally(() => { if (!signal.aborted) setSearching(false) })
    }, 250)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [open, term])

  function updateQuery(value) {
    if (value.trim() !== query.trim()) {
      setResults([])
      setSearchError('')
      setInviteError('')
      setSearching(value.trim().length >= 2)
    }
    setQuery(value)
  }

  function close() {
    updateQuery('')
    onClose()
  }

  async function invite(person) {
    if (inviting !== null || memberIds.includes(person.id) || invited.includes(person.id)) return
    setInviting(person.id)
    setInviteError('')
    try {
      await inviteToGroup(groupId, person.id)
      setInvited((list) => [...list, person.id])
      notify(`${displayName(person)}님에게 초대를 보냈어요.`, { scope: 'group-invite' })
    } catch (error) {
      setInviteError(groupErrorMessage(error, '초대를 보내지 못했어요.'))
    } finally {
      setInviting(null)
    }
  }

  if (!open) return null
  return (
    <StandardModal title="멤버 초대" dismissOnBackdrop={false} onClose={close}
      closeDisabled={inviting !== null} initialFocusRef={inputRef}>
      <ToastViewport scope="group-invite" />
      <PeopleSearchField query={query} onChange={updateQuery} inputRef={inputRef}
        placeholder="닉네임 또는 닉네임#1234" label="초대할 사용자 검색" />
      <PeopleSearchHint query={query}>닉네임이나 태그로 멤버를 찾아보세요</PeopleSearchHint>
      {(searchError || inviteError) && <p className="people-search-error" role="alert">{searchError || inviteError}</p>}
      {query.trim().length >= 2 && (
        <div className="people-search-results" aria-live="polite">
          {searching && <p className="people-search-result-message">찾는 중…</p>}
          {!searching && !results.length && !searchError && <p className="people-search-result-message">검색 결과가 없어요.</p>}
          {results.map((person) => {
            const member = memberIds.includes(person.id)
            const sent = invited.includes(person.id)
            return (
              <div className="people-search-result" key={person.id}>
                <PersonIdentity user={person} />
                <PeopleSearchAction disabled={member || sent || inviting !== null}
                  pending={inviting === person.id ? '초대 중…' : undefined} onClick={() => invite(person)}>
                  {member ? '이미 멤버' : sent ? '초대 완료' : '초대하기'}
                </PeopleSearchAction>
              </div>
            )
          })}
        </div>
      )}
    </StandardModal>
  )
}

/** 방장에게만 보이는 참여 요청 목록입니다. 요청이 없으면 그리지 않습니다. */
function JoinRequests({ groupId, onAccepted }) {
  const notify = useToast()
  const [requests, setRequests] = useState([])
  const [busyId, setBusyId] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    fetchJoinRequests(groupId, { signal: controller.signal })
      .then(setRequests)
      .catch((error) => { if (!isAbort(error)) setMessage(groupErrorMessage(error, '참여 요청을 불러오지 못했어요.')) })
    return () => controller.abort()
  }, [groupId])

  async function respond(person, accept) {
    if (busyId !== null) return
    setBusyId(person.id); setMessage('')
    try {
      await respondJoinRequest(groupId, person.id, accept)
      setRequests((list) => list.filter((item) => item.id !== person.id))
      notify(accept ? `${displayName(person)}님이 그룹에 참여했어요.` : `${displayName(person)}님의 요청을 거절했어요.`)
      if (accept) onAccepted()
    } catch (error) {
      // 그사이 신청한 사람이 요청을 취소한 경우입니다.
      if (error.status === 404) {
        setRequests((list) => list.filter((item) => item.id !== person.id))
        setMessage('이미 취소된 요청이에요.')
      } else setMessage(groupErrorMessage(error, '요청을 처리하지 못했어요.'))
    } finally {
      setBusyId(null)
    }
  }

  if (!requests.length && !message) return null
  return (
    <section className="group-invites group-join-requests" aria-label="참여 요청">
      <h2>참여 요청 <span>{requests.length}</span></h2>
      <ul>
        {requests.map((person) => (
          <li key={person.id}>
            <div>
              <strong className="community-inline-person"><PersonAvatar user={person} compact /><span>{displayName(person)}</span></strong>
              <small>{person.totalExp.toLocaleString()} XP</small>
            </div>
            <div className="group-invite-actions">
              <button type="button" className="group-secondary" disabled={busyId !== null} aria-label={`${displayName(person)} 거절`} onClick={() => respond(person, false)}>거절</button>
              <button type="button" className="group-primary" disabled={busyId !== null} aria-label={`${displayName(person)} 수락`} onClick={() => respond(person, true)}>수락</button>
            </div>
          </li>
        ))}
      </ul>
      {message && <p className="group-error" role="alert">{message}</p>}
    </section>
  )
}

function GroupDetail({ groupId, preview, onClose, onChanged }) {
  const notify = useToast()
  const [state, setState] = useState({ loading: true, data: null, ranking: null, rankingError: '', error: '' })
  const [detailTab, setDetailTab] = useState('ranking')
  const [reloadKey, setReloadKey] = useState(0)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [joining, setJoining] = useState(false)
  const [editing, setEditing] = useState(null)
  const descriptionRef = useRef(null)
  const [inviteOpen, setInviteOpen] = useState(false)
  const actionsRef = useRef(null)
  const cancelJoinRef = useRef(null)
  const myId = tokenUserId()

  useLayoutEffect(() => {
    resizeDescription(descriptionRef.current)
  }, [editing?.description])

  useEffect(() => {
    if (isAnonymousUiPreview()) return undefined
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([
      fetchGroup(groupId, { signal }),
      fetchGroupRanking(groupId, { signal }).then((ranking) => ({ ranking }), (error) => ({ error })),
    ])
      .then(([data, rankingResult]) => {
        if (isAbort(rankingResult.error)) return
        setState({
          loading: false,
          data,
          ranking: rankingResult.ranking ?? null,
          rankingError: rankingResult.error
            ? rankingResult.error.status === 404 ? '그룹 랭킹은 서버 업데이트 후 볼 수 있어요.' : groupErrorMessage(rankingResult.error, '랭킹을 불러오지 못했어요.')
            : '',
          error: '',
        })
      })
      .catch((error) => {
        if (isAbort(error)) return
        // 그룹 상세는 멤버만 볼 수 있어(403) 그룹 찾기 목록의 정보로 미리보기를 보여줍니다.
        if (error.status === 403) {
          fetchGroupPreview(groupId, { signal })
            .then((info) => setState({ loading: false, data: null, ranking: null, rankingError: '', error: '', locked: true, info }))
            .catch((previewError) => {
              if (isAbort(previewError)) return
              if (preview) setState({ loading: false, data: null, ranking: null, rankingError: '', error: '', locked: true, info: null })
              else setState({ loading: false, data: null, ranking: null, rankingError: '', error: groupErrorMessage(previewError, '그룹 정보를 불러오지 못했어요.') })
            })
          return
        }
        setState({ loading: false, data: null, ranking: null, rankingError: '', error: groupErrorMessage(error, '그룹 정보를 불러오지 못했어요.') })
      })
    return () => controller.abort()
  }, [groupId, reloadKey, preview])

  async function join() {
    if (joining || lockedGroup.isFull) return
    setJoining(true); setMessage('')
    try {
      const result = await joinGroup(groupId)
      setConfirm(null)
      if (result?.status === 'requested') notify('참여 요청을 보냈어요. 방장이 수락하면 참여할 수 있어요.')
      else onChanged(`'${lockedGroup?.name || '그룹'}'에 참여했어요.`)
      setState((current) => ({ ...current, loading: true }))
      setReloadKey((key) => key + 1)
    } catch (error) {
      setMessage(groupErrorMessage(error, '그룹에 참여하지 못했어요.'))
    } finally {
      setJoining(false)
    }
  }

  async function cancelRequest() {
    if (joining) return
    setJoining(true); setMessage('')
    try {
      await cancelJoinRequest(groupId)
      notify('참여 요청을 취소했어요.')
    } catch (error) {
      // 이미 수락되거나 거절된 요청이면 다시 불러와 지금 상태를 보여줍니다.
      if (error.status !== 404) {
        setMessage(groupErrorMessage(error, '참여 요청을 취소하지 못했어요.'))
        return
      }
    } finally {
      setJoining(false)
    }
    setReloadKey((key) => key + 1)
  }

  async function runConfirmed() {
    if (!confirm || busy) return
    setBusy(true); setMessage('')
    try {
      if (confirm.type === 'delete') {
        await deleteGroup(groupId)
        onChanged('그룹을 삭제했어요.')
        onClose()
        return
      }
      if (confirm.type === 'leave') {
        await leaveGroup(groupId)
        onChanged('그룹에서 나왔어요.')
        onClose()
        return
      }
      await transferGroupOwner(groupId, confirm.member.id)
      notify(`${displayName(confirm.member)}님에게 방장을 넘겼어요.`)
      setConfirm(null)
      setReloadKey((key) => key + 1)
      onChanged()
    } catch (error) {
      setMessage(confirm.type === 'delete' && error.status === 404
        ? '그룹 삭제는 서버 업데이트 후 사용할 수 있어요.'
        : groupErrorMessage(error, '요청을 처리하지 못했어요.'))
      if (confirm.type !== 'leave') setConfirm(null)
    } finally {
      setBusy(false)
    }
  }

  async function saveEdit(event) {
    event.preventDefault()
    if (busy) return
    const problem = validateGroup(editing)
    if (problem) { setMessage(problem); return }
    const body = groupUpdateBody(editing, data.group)
    if (!Object.keys(body).length) { setEditing(null); return }
    setBusy(true); setMessage('')
    try {
      await updateGroup(groupId, body)
      setEditing(null)
      notify('그룹 설정을 저장했어요.')
      setReloadKey((key) => key + 1)
      onChanged()
    } catch (error) {
      setMessage(groupErrorMessage(error, '그룹 설정을 저장하지 못했어요.'))
    } finally {
      setBusy(false)
    }
  }

  const { loading, data, ranking, rankingError, error, locked, info } = state
  const lockedGroup = info?.group ?? preview
  const group = data?.group
  const members = data?.members ?? []
  const myRole = data?.myRole ?? members.find((member) => member.id === myId)?.role
  const isOwner = myRole === 'owner' || (myId != null && group?.ownerId === myId)
  // The group detail endpoint is available only to existing members.
  const canLeave = Boolean(group) && !isOwner
  const canInvite = isOwner || group?.visibility !== 'private'
  const needsApproval = lockedGroup?.visibility === 'private'
  const isPending = needsApproval && lockedGroup.isRequested
  const leaving = confirm?.type === 'leave'
  const deleting = confirm?.type === 'delete'

  const displayGroup = group ?? lockedGroup

  return (
    <section className="group-detail-page" aria-label="그룹 상세">
      <header className="group-detail-summary">
        <div className="group-detail-heading">
          <div>
            <h1>{displayGroup?.name || '그룹 상세'}</h1>
            {displayGroup && <p className="group-description">{displayGroup.description || '아직 그룹 소개가 없어요.'}</p>}
          </div>
          {!loading && !error && !locked && displayGroup && (
            <>
              <button type="button" className="group-more-trigger" popoverTarget="group-detail-actions" aria-label="그룹 더보기" title="그룹 더보기">
                <MaterialIcon name="more_horiz" size={22} />
              </button>
              <div id="group-detail-actions" className="group-more-popover" ref={actionsRef} popover="auto">
                {canInvite && <button type="button" onClick={() => {
                  actionsRef.current.hidePopover()
                  setInviteOpen(true)
                }}>멤버 초대</button>}
                {canLeave && <button type="button" className="group-more-danger" onClick={() => {
                  actionsRef.current.hidePopover()
                  setMessage('')
                  setConfirm({ type: 'leave' })
                }}>그룹 나가기</button>}
                {isOwner && <>
                  <button type="button" onClick={() => {
                    actionsRef.current.hidePopover()
                    setMessage('')
                    setEditing({ name: group.name, description: group.description, capacity: String(group.capacity ?? ''), visibility: group.visibility })
                  }}>그룹 설정</button>
                  <button type="button" className="group-more-danger" onClick={() => {
                    actionsRef.current.hidePopover()
                    setConfirm({ type: 'delete' })
                  }}>그룹 삭제</button>
                </>}
              </div>
            </>
          )}
        </div>
        {!loading && !error && displayGroup && (
          <GroupDetailMeta memberCount={locked ? displayGroup.memberCount : members.length}
            capacity={displayGroup.capacity} visibility={displayGroup.visibility} locked={locked} isFull={displayGroup.isFull}
            ownerName={info?.owner ? displayName(info.owner) : null}
            isOwner={isOwner} rank={ranking?.myRank} />
        )}
      </header>
      <LoadingTransition loading={loading} skeleton={<LoadingSkeleton variant="group-detail" label="그룹 정보를 불러오는 중" />}>
        {loading ? null : error ? <p className="group-error" role="alert">{error}</p>
        : locked ? <>
          {info?.members.length ? (
            <section className="group-detail-section">
              <h2>멤버 <span className="group-detail-count">{info.members.length}</span></h2>
              <ul className="group-detail-members">
                {info.members.map((member) => (
                  <li key={member.id}>
                    <span className="community-inline-person"><PersonAvatar user={member} compact /><span>{member.nickname}{member.tag ? <small> #{member.tag}</small> : null}</span></span>
                    <span className="group-detail-role">{member.role === 'owner' ? '방장' : '멤버'}</span>
                    <span />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <section className="group-detail-section group-join-section" aria-label="그룹 참여">
            <div className="group-join-content">
              <p>{isPending ? '참여 요청을 보냈어요. 방장이 수락하면 참여할 수 있어요.'
                : lockedGroup.isFull ? '정원이 가득 찼어요.'
                : needsApproval ? '비공개 그룹이에요. 방장이 참여 요청을 수락하면 들어갈 수 있어요.'
                : '참여하면 그룹 랭킹과 멤버 경험치를 볼 수 있어요.'}</p>
              {isPending ? (
                <button type="button" className="group-secondary" disabled={joining} onClick={cancelRequest}>
                  {joining ? <BounceLoader label="취소 중…" /> : '요청 취소'}
                </button>
              ) : (
                <button type="button" className="group-primary" disabled={lockedGroup.isFull || joining} onClick={() => { setMessage(''); setConfirm({ type: 'join' }) }}>
                  {lockedGroup.isFull ? '정원 마감' : joining ? <BounceLoader label="처리 중…" /> : needsApproval ? '참여 요청' : '참여하기'}
                </button>
              )}
            </div>
            {!confirm && message && <p className="group-error" role="alert">{message}</p>}
          </section>
          {confirm?.type === 'join' && (
            <StandardModal title={needsApproval ? '참여 요청을 보낼까요?' : '그룹에 참여할까요?'} descriptionId="group-join-copy"
              onClose={() => setConfirm(null)} closeDisabled={joining} initialFocusRef={cancelJoinRef}>
              <p id="group-join-copy">{needsApproval ? `‘${lockedGroup.name}’ 그룹의 방장에게 참여 요청을 보냅니다.` : `‘${lockedGroup.name}’ 그룹에 참여합니다.`}</p>
              {message && <p className="group-error" role="alert">{message}</p>}
              <div className="standard-modal-actions">
                <button type="button" className="standard-modal-primary" disabled={joining || lockedGroup.isFull} onClick={join}>
                  {joining ? <BounceLoader label="처리 중…" /> : needsApproval ? '요청 보내기' : '참여하기'}
                </button>
                <button ref={cancelJoinRef} type="button" className="standard-modal-secondary" disabled={joining} onClick={() => setConfirm(null)}>취소하기</button>
              </div>
            </StandardModal>
          )}
        </>
        : <>
          {isOwner && <JoinRequests groupId={groupId} onAccepted={() => { setReloadKey((key) => key + 1); onChanged() }} />}
          <SlidingTabs appearance="segmented" className="group-tabs" label="그룹 상세 보기" selected={detailTab}>
            <button id="group-ranking-tab" type="button" role="tab" aria-controls="group-ranking-panel"
              aria-selected={detailTab === 'ranking'} onClick={() => setDetailTab('ranking')}>그룹 랭킹</button>
            <button id="group-members-tab" type="button" role="tab" aria-controls="group-members-panel"
              aria-selected={detailTab === 'members'} onClick={() => setDetailTab('members')}>멤버 <span>{members.length}</span></button>
          </SlidingTabs>

          <section id="group-ranking-panel" className="group-detail-tab-panel" role="tabpanel"
            aria-labelledby="group-ranking-tab" hidden={detailTab !== 'ranking'}>
            {rankingError ? <p className="group-detail-state">{rankingError}</p>
              : ranking?.items.length ? (
                <ol className="group-ranking">
                  {ranking.items.map((row) => (
                    <li key={row.id ?? row.rank} className={row.rank === ranking.myRank ? 'is-me' : ''}>
                      <b>{row.rank}</b>
                      <span className="community-inline-person"><PersonAvatar user={row} compact /><span>{row.nickname}{row.tag ? <small> #{row.tag}</small> : null}</span></span>
                      <span>{row.totalExp.toLocaleString()} XP</span>
                    </li>
                  ))}
                </ol>
              ) : <p className="group-detail-state">아직 랭킹 정보가 없어요.</p>}
          </section>

          <section id="group-members-panel" className="group-detail-tab-panel" role="tabpanel"
            aria-labelledby="group-members-tab" hidden={detailTab !== 'members'}>
            <ul className="group-detail-members">
              {members.map((member) => (
                <li key={member.id}>
                  <span className="community-inline-person"><PersonAvatar user={member} compact /><span>{member.nickname}{member.tag ? <small> #{member.tag}</small> : null}{member.id === myId ? <small> (나)</small> : null}</span></span>
                  <span className="group-detail-role">{member.role === 'owner' ? '방장' : '멤버'}</span>
                  {isOwner && member.role !== 'owner'
                    ? <button type="button" className="group-text-button" onClick={() => setConfirm({ type: 'owner', member })}>방장 위임</button>
                    : <span>{member.totalExp.toLocaleString()} XP</span>}
                </li>
              ))}
            </ul>
          </section>

          {editing && (
            <StandardModal dismissOnBackdrop={false} title="그룹 설정" onClose={() => { setEditing(null); setMessage('') }} closeDisabled={busy}>
              <form className="group-edit-form" onSubmit={saveEdit}>
                <label className="group-field">그룹명
                  <input value={editing.name} maxLength={GROUP_NAME_MAX} onChange={(event) => setEditing({ ...editing, name: event.target.value })} />
                </label>
                <label className="group-field">그룹 소개
                  <textarea ref={descriptionRef} value={editing.description} maxLength={GROUP_DESCRIPTION_MAX} onChange={(event) => setEditing({ ...editing, description: event.target.value })} />
                </label>
                <label className="group-field">정원 ({GROUP_CAPACITY_MIN}~{GROUP_CAPACITY_MAX}명, 현재 멤버 수보다 작게는 못 줄여요)
                  <input type="number" min={GROUP_CAPACITY_MIN} max={GROUP_CAPACITY_MAX} value={editing.capacity} onChange={(event) => setEditing({ ...editing, capacity: event.target.value })} />
                </label>
                <GroupVisibilityField value={editing.visibility} onChange={(visibility) => setEditing({ ...editing, visibility })} />
                {message && <p className="group-error" role="alert">{message}</p>}
                <div className="standard-modal-actions">
                  <button type="submit" className="standard-modal-primary" disabled={busy}>{busy ? <BounceLoader label="저장 중…" /> : '저장하기'}</button>
                  <button type="button" className="standard-modal-secondary" onClick={() => { setEditing(null); setMessage('') }} disabled={busy}>취소하기</button>
                </div>
              </form>
            </StandardModal>
          )}
          <InviteMembers groupId={groupId} memberIds={members.map((member) => member.id)} open={inviteOpen} onClose={() => setInviteOpen(false)} />

          {confirm && (
            <StandardModal title={leaving ? '그룹에서 나갈까요?' : deleting ? '그룹 삭제' : '방장 위임'} role="alertdialog" descriptionId="group-confirm-copy" onClose={() => { setConfirm(null); if (leaving) setMessage('') }} closeDisabled={busy}>
              <p id="group-confirm-copy" className="standard-modal-copy">{leaving ? `‘${group.name}’ 그룹에서 나갑니다.${group.visibility === 'private' ? ' 다시 들어오려면 방장이 참여 요청을 수락해야 해요.' : ''}` : deleting
                ? '그룹을 삭제할까요? 멤버 기록도 함께 사라지고 되돌릴 수 없어요.'
                : `${displayName(confirm.member)}님에게 방장을 넘길까요? 나는 멤버가 돼요.`}</p>
              {leaving && message && <p className="group-error" role="alert">{message}</p>}
              <div className="standard-modal-actions">
                <button type="button" className={leaving || deleting ? 'standard-modal-danger' : 'standard-modal-primary'} onClick={runConfirmed} disabled={busy}>
                  {busy ? <BounceLoader label="처리 중…" /> : leaving ? '나가기' : deleting ? '삭제하기' : '넘기기'}
                </button>
                <button type="button" className="standard-modal-secondary" onClick={() => { setConfirm(null); if (leaving) setMessage('') }} disabled={busy}>취소하기</button>
              </div>
            </StandardModal>
          )}
          {!editing && !leaving && message && <p className="group-detail-state" role="status">{message}</p>}
        </>}
      </LoadingTransition>
    </section>
  )
}

/** GET /users/me/group-invites — 받은 초대를 수락하거나 거절합니다. */
function ReceivedInvites({ reloadKey, onAccepted }) {
  const [invites, setInvites] = useState([])
  const [busyId, setBusyId] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (isAnonymousUiPreview()) return undefined
    const controller = new AbortController()
    fetchMyGroupInvites({ signal: controller.signal }).then(setInvites).catch(() => {})
    return () => controller.abort()
  }, [reloadKey])

  async function respond(invite, accept) {
    setBusyId(invite.id); setMessage('')
    try {
      if (accept) await acceptGroupInvite(invite.id)
      else await rejectGroupInvite(invite.id)
      setInvites((list) => list.filter((item) => item.id !== invite.id))
      if (accept) onAccepted(`'${invite.groupName}' 그룹에 참여했어요.`)
    } catch (error) {
      setMessage(groupErrorMessage(error, '초대를 처리하지 못했어요.'))
    } finally {
      setBusyId('')
    }
  }

  if (!invites.length) return null
  return (
    <section className="group-invites" aria-label="받은 초대">
      <h2>받은 초대 <span>{invites.length}</span></h2>
      <ul>
        {invites.map((invite) => (
          <li key={invite.id}>
            <div>
              <strong>{invite.groupName}</strong>
              <small className="community-inline-person">{invite.inviter && <PersonAvatar user={invite.inviter} compact />}{invite.inviter ? `${displayName(invite.inviter)}님이 초대했어요` : '그룹 초대가 왔어요'}</small>
            </div>
            <div className="group-invite-actions">
              <button type="button" className="group-danger" disabled={busyId === invite.id} onClick={() => respond(invite, false)}>거절</button>
              <button type="button" className="group-primary" disabled={busyId === invite.id} onClick={() => respond(invite, true)}>수락</button>
            </div>
          </li>
        ))}
      </ul>
      {message && <p className="group-error" role="alert">{message}</p>}
    </section>
  )
}

function FindGroups({ myGroupIds, onOpen, preview = false }) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState({ query: '', page: 1 })
  const [result, setResult] = useState({ loading: !preview, items: [], total: 0, error: '' })
  const [message, setMessage] = useState('')
  const limit = 12

  useEffect(() => {
    if (preview) return undefined
    const controller = new AbortController()
    searchGroups({ ...search, limit }, { signal: controller.signal })
      .then((data) => setResult({ loading: false, items: data.items, total: data.total, error: '' }))
      .catch((error) => {
        if (!isAbort(error)) setResult({ loading: false, items: [], total: 0, error: groupErrorMessage(error, '그룹을 불러오지 못했어요.') })
      })
    return () => controller.abort()
  }, [preview, search])

  function submit(event) {
    event.preventDefault()
    if (preview) {
      setMessage('그룹 검색은 로그인 후 사용할 수 있어요.')
      return
    }
    setResult((current) => ({ ...current, loading: true }))
    setSearch({ query, page: 1 })
  }

  function goPage(page) {
    setResult((current) => ({ ...current, loading: true }))
    setSearch((current) => ({ ...current, page }))
  }

  const lastPage = Math.max(1, Math.ceil(result.total / limit))

  return (
    <>
      <GroupSearchForm query={query} onQueryChange={setQuery} onSearch={submit}
        placeholder="그룹 이름으로 찾기" label="그룹 이름 검색" maxLength={50} />
      {message && <p className="group-error" role="alert">{message}</p>}
      <LoadingTransition loading={result.loading} skeleton={<LoadingSkeleton variant="groups" label="그룹을 찾는 중" />}>
        {result.error ? <p className="group-error" role="alert">{result.error}</p>
        : result.items.length ? <>
          <div className="group-grid">
            {result.items.map((group) => {
              const member = myGroupIds.includes(group.id)
              return (
                <GroupCard group={group} key={group.id} onOpen={() => onOpen(group)}>
                  {(member || group.isFull || group.visibility === 'private') && (
                    <span className="group-category">{member ? '참여 중' : group.isRequested && group.visibility === 'private' ? '요청 중' : group.isFull ? '정원 마감' : '비공개'}</span>
                  )}
                </GroupCard>
              )
            })}
          </div>
          {lastPage > 1 && (
            <nav className="group-pagination" aria-label="그룹 검색 페이지">
              <button type="button" className="group-secondary" aria-label="이전 페이지" disabled={search.page <= 1} onClick={() => goPage(search.page - 1)}>
                <MaterialIcon name="chevron_left" size={22} />
              </button>
              <span>{search.page} / {lastPage}</span>
              <button type="button" className="group-secondary" aria-label="다음 페이지" disabled={search.page >= lastPage} onClick={() => goPage(search.page + 1)}>
                <MaterialIcon name="chevron_right" size={22} />
              </button>
            </nav>
          )}
        </>
        : <div className="group-empty"><h2>찾는 그룹이 없어요</h2><p>다른 이름으로 찾아보거나<br />직접 그룹을 만들어 보세요.</p></div>}
      </LoadingTransition>
    </>
  )
}

export function Groups({ scrollRef }) {
  const loggedIn = canUseGroupApi()
  const anonymousPreview = isAnonymousUiPreview()
  const notify = useToast()
  const [tab, setTab] = useState('mine')
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(loggedIn)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState(emptyGroup)
  const [saving, setSaving] = useState(false)
  const [detailId, setDetailId] = useState(null)
  const [detailPreview, setDetailPreview] = useState(null)
  const titleRef = useRef(null)
  const descriptionRef = useRef(null)

  useLayoutEffect(() => {
    resizeDescription(descriptionRef.current)
  }, [creating, draft.description])

  useEffect(() => {
    try { window.localStorage.removeItem(legacyGroupsKey) } catch { /* 저장소를 쓸 수 없으면 무시합니다. */ }
  }, [])

  useEffect(() => {
    if (!loggedIn) return undefined
    const controller = new AbortController()
    fetchMyGroups({ signal: controller.signal })
      .then((items) => { setGroups(items); setLoadError('') })
      .catch((requestError) => {
        if (!isAbort(requestError)) setLoadError(groupErrorMessage(requestError, '그룹 목록을 불러오지 못했어요.'))
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [loggedIn, reloadKey])

  function reload() { setLoading(true); setLoadError(''); setReloadKey((key) => key + 1) }
  function changed(text) { if (text) notify(text); reload() }
  function openForm() {
    setDraft(emptyGroup()); setCreating(true); setDetailId(null)
  }
  function closeForm() { setCreating(false) }
  function openDetail(groupId, preview = null) { setDetailId(groupId); setDetailPreview(preview); scrollRef.current?.scrollTo(0, 0) }
  function closeDetail() { setDetailId(null); scrollRef.current?.scrollTo(0, 0) }

  async function save(event) {
    event.preventDefault()
    if (saving || anonymousPreview) return
    const validation = validateGroup(draft) || (!draft.description.trim() && '그룹 소개를 입력해 주세요.')
    if (validation) { notify(validation, { tone: 'error', scope: 'group-create' }); return }
    setSaving(true)
    try {
      const created = await createGroup(draft)
      closeForm()
      setTab('mine')
      changed(`'${created.group.name || draft.name.trim()}' 그룹을 만들었어요.`)
      if (created.group.id) openDetail(created.group.id)
    } catch (requestError) {
      notify(groupErrorMessage(requestError, '그룹을 만들지 못했어요.'), { tone: 'error', scope: 'group-create' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div>
        {detailId ? (
          <>
            <button type="button" className="group-back" onClick={closeDetail}><MaterialIcon name="arrow_back" size={18} />그룹 목록</button>
            <GroupDetail key={detailId} groupId={detailId} preview={detailPreview} onClose={closeDetail} onChanged={changed} />
          </>
        ) : <>
        <DashboardPageHeader
          eyebrow="함께 배우기"
          title="그룹"
          description="함께 배우고, 만들고, 한 걸음 더 성장해요."
        />
        <LocalPreviewNotice visible={anonymousPreview} />
        {!loggedIn && !anonymousPreview ? (
          <div className="group-empty">
            <h2>로그인하고 그룹을 만들어 보세요</h2>
            <p>Google 계정으로 로그인하면<br />그룹을 만들고 함께 학습할 수 있어요.</p>
            <button className="group-primary" onClick={() => beginGoogleLogin()}>Google로 로그인</button>
          </div>
        ) : <>
          <div className="group-toolbar">
            <SlidingTabs appearance="segmented" className="group-tabs" label="그룹 보기" selected={tab}>
              <button type="button" role="tab" aria-selected={tab === 'mine'} className={tab === 'mine' ? 'is-active' : ''} onClick={() => setTab('mine')}>나의 그룹 <span>{groups.length}</span></button>
              <button type="button" role="tab" aria-selected={tab === 'find'} className={tab === 'find' ? 'is-active' : ''} onClick={() => { setTab('find'); setDetailId(null) }}>그룹 찾기</button>
            </SlidingTabs>
            <DashboardToolbarButton onClick={openForm}>그룹 생성하기</DashboardToolbarButton>
          </div>

          {tab === 'find' ? (
            <FindGroups myGroupIds={groups.map((group) => group.id)} onOpen={(group) => openDetail(group.id, group)} preview={anonymousPreview} />
          ) : <>
            <ReceivedInvites reloadKey={reloadKey} onAccepted={changed} />
            <LoadingTransition loading={loading} skeleton={<LoadingSkeleton variant="groups" label="그룹 목록을 불러오는 중" />}>
              {loadError ? <div className="group-error" role="alert">{loadError} <button type="button" className="group-text-button" onClick={reload}>다시 시도</button></div>
              : groups.length ? (
                <div className="group-grid">
                  {groups.map((group) => (
                    <GroupCard group={group} key={group.id} onOpen={() => openDetail(group.id)} />
                  ))}
                </div>
              ) : (
                <div className="group-empty">
                  <h2>{anonymousPreview ? '로그인 후 내 그룹이 표시돼요' : '아직 참여한 그룹이 없어요'}</h2>
                  <p>{anonymousPreview ? '로컬 미리보기에서는 계정의 그룹 데이터를 불러오지 않아요.' : <>그룹을 직접 만들거나<br />그룹 찾기에서 마음에 드는 그룹에 참여해 보세요.</>}</p>
                  <div className="group-empty-actions">
                    <button className="group-secondary" onClick={() => setTab('find')}>그룹 찾기</button>
                    <button className="group-primary" onClick={openForm}>첫 그룹 만들기</button>
                  </div>
                </div>
              )}
            </LoadingTransition>
          </>}
        </>}
        </>}
      </div>
      {creating && (
        <StandardModal dismissOnBackdrop={false} title="그룹 만들기" className="group-create-modal" onClose={closeForm} closeDisabled={saving} initialFocusRef={titleRef}>
        <ToastViewport scope="group-create" />
        <form className="group-form" onSubmit={save}>
          <section className="group-section">
            <label className="group-field">그룹명 <span className="group-required">필수</span>
              <input ref={titleRef} autoComplete="off" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={GROUP_NAME_MAX} placeholder="예: 알고리즘 스터디" required />
              <small>{draft.name.length}/{GROUP_NAME_MAX}</small>
            </label>
            <label className="group-field">그룹 소개 <span className="group-required">필수</span>
              <textarea ref={descriptionRef} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} maxLength={GROUP_DESCRIPTION_MAX} rows={4} required placeholder="예: 매주 3문제씩 함께 풀어요." />
              <small>{draft.description.length}/{GROUP_DESCRIPTION_MAX}</small>
            </label>
            <label className="group-field">정원
              <input
                type="text"
                inputMode="numeric"
                value={draft.capacity}
                onChange={(event) => setDraft({ ...draft, capacity: event.target.value.replace(/[^0-9]/g, '') })}
                required
              />
              <small>{GROUP_CAPACITY_MIN}~{GROUP_CAPACITY_MAX}명</small>
            </label>
          </section>
          <div className="standard-modal-actions">
            <button className="standard-modal-primary" disabled={saving || anonymousPreview} type="submit" title={anonymousPreview ? '로컬 미리보기에서는 저장할 수 없어요.' : undefined}>{saving ? <BounceLoader label="만드는 중…" /> : '그룹 생성하기'}</button>
            <button type="button" className="standard-modal-secondary" disabled={saving} onClick={closeForm}>취소하기</button>
          </div>
        </form>
        </StandardModal>
      )}
    </>
  )
}
