import { BounceLoader } from '../common/BounceLoader.jsx';
import { MaterialIcon } from '../common/MaterialIcon.jsx';

function InvitePersonIcon() {
  return (
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" />
    </svg>
  );
}

function MetaItem({ label, children }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

export function GroupDetailMeta({ memberCount, capacity, visibility, locked, isFull, ownerName, isOwner, rank }) {
  return (
    <dl className="group-detail-meta">
      <MetaItem label="인원">{capacity ? `${memberCount} / ${capacity}명` : `${memberCount}명`}</MetaItem>
      <MetaItem label="공개 범위">{visibility === 'private' ? '비공개' : '공개'}</MetaItem>
      {locked ? (
        <>
          <MetaItem label="상태">{isFull ? '정원 마감' : visibility === 'private' ? '승인 후 참여' : '참여 가능'}</MetaItem>
          {ownerName && <MetaItem label="방장">{ownerName}</MetaItem>}
        </>
      ) : (
        <>
          <MetaItem label="내 역할">{isOwner ? '방장' : '멤버'}</MetaItem>
          <MetaItem label="순위">{rank > 0 ? `${rank}위` : '미집계'}</MetaItem>
        </>
      )}
    </dl>
  );
}

const VISIBILITY_OPTIONS = [
  { value: 'public', label: '공개', description: '누구나 바로 참여할 수 있어요.' },
  { value: 'private', label: '비공개', description: '방장이 참여 요청을 수락해야 들어올 수 있어요. 멤버 명단은 멤버에게만 보여요.' },
];

export function GroupVisibilityField({ value, onChange }) {
  return (
    <fieldset className="group-visibility">
      <legend>공개 범위</legend>
      {VISIBILITY_OPTIONS.map((option) => (
        <label key={option.value}>
          <input type="radio" name="group-visibility" value={option.value}
            checked={value === option.value} onChange={() => onChange(option.value)} />
          <span><strong>{option.label}</strong><small>{option.description}</small></span>
        </label>
      ))}
    </fieldset>
  );
}

export function GroupSearchForm({ query, onQueryChange, onSearch, placeholder, label, maxLength, searching = false }) {
  return (
    <form className="group-search" onSubmit={onSearch} aria-label={label}>
      <div className="search-field">
        <MaterialIcon name="search" size={20} />
        <input type="search" value={query} onChange={(event) => onQueryChange(event.target.value)}
          maxLength={maxLength} placeholder={placeholder} aria-label={label} />
      </div>
      <button type="submit" className="group-secondary" disabled={searching}>{searching ? <BounceLoader label="찾는 중…" /> : '검색'}</button>
    </form>
  );
}

export function GroupInviteSearch({ query, onQueryChange, results, searching, message, memberIds, invited, onSearch, onInvite }) {
  return (
    <>
      <p id="group-invite-description" className="group-invite-help">닉네임이나 태그로 검색해 그룹에 초대할 수 있어요.</p>
      <GroupSearchForm query={query} onQueryChange={onQueryChange} onSearch={onSearch}
        placeholder="닉네임 또는 닉네임#1234" label="초대할 사용자 검색" maxLength={35} searching={searching} />
      {results.length > 0 && (
        <section className="group-invite-results" aria-labelledby="group-invite-results-title" aria-busy={searching}>
          <h3 id="group-invite-results-title">검색 결과</h3>
          <ul>
            {results.map((person) => {
              const member = memberIds.includes(person.id);
              const sent = invited.includes(person.id);
              const nickname = person.nickname || '학습자';
              return (
                <li className="group-invite-result" key={person.id}>
                  <span className="group-invite-avatar"><InvitePersonIcon /></span>
                  <span className="group-invite-person">
                    <strong>{nickname}</strong>
                    {person.tag && <small>#{person.tag}</small>}
                  </span>
                  <button type="button" className="group-text-button" disabled={member || sent}
                    aria-label={member ? `${nickname}: 이미 멤버` : sent ? `${nickname}: 초대 완료` : `${nickname} 초대`}
                    onClick={() => onInvite(person)}>
                    {member ? '이미 멤버' : sent ? '초대 완료' : '초대'}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {message && <p className="group-invite-message" role="status">{message}</p>}
    </>
  );
}
