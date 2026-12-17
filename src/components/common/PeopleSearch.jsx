import { useState } from 'react';
import { BounceLoader } from './BounceLoader.jsx';
import { MaterialIcon } from './MaterialIcon.jsx';
import './PeopleSearch.css';

export function PeopleSearchField({ query, onChange, inputRef, placeholder, label }) {
  return (
    <div className="search-field">
      <MaterialIcon name="search" size={20} />
      <input type="search" maxLength={35} value={query} ref={inputRef}
        onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={label} />
      {query && (
        <button type="button" onClick={() => { onChange(''); inputRef.current?.focus(); }} aria-label="검색어 지우기">
          <MaterialIcon name="close" size={18} />
        </button>
      )}
    </div>
  );
}

export function PeopleSearchHint({ query, children }) {
  if (query.trim().length >= 2) return null;
  return (
    <div className="people-search-hint">
      <p>{children}</p>
      <span>두 글자 이상 입력하면 검색 결과가 표시돼요.</span>
    </div>
  );
}

export function PeopleSearchAction({ children, pending, disabled, onClick }) {
  return (
    <button type="button" className="people-search-action" disabled={disabled} onClick={onClick}>
      {pending ? <BounceLoader label={pending} /> : children}
    </button>
  );
}

export function PersonAvatar({ user, compact = false }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const url = user.avatarUrl ?? user.imageUrl;
  const className = `community-avatar${compact ? ' is-compact' : ''}`;
  if (url && url !== failedUrl) {
    return <img className={className} src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} />;
  }
  return <span className={className} aria-hidden="true">{[...(user.nickname?.trim() ?? '')][0] || '?'}</span>;
}

export function PersonIdentity({ user }) {
  const nickname = user.nickname?.trim();
  return (
    <div className="community-person-identity">
      <PersonAvatar user={user} />
      <div className="community-person-copy">
        <strong>{nickname || '코드 학습자'}</strong>
        <span>#{user.tag || '----'}</span>
      </div>
    </div>
  );
}
