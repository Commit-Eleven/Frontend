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

export function PersonIdentity({ user }) {
  const nickname = user.nickname?.trim();
  return (
    <div className="community-person-identity">
      <span className="community-avatar" aria-hidden="true">{[...(nickname ?? '')][0] || '?'}</span>
      <div className="community-person-copy">
        <strong>{nickname || '코드 학습자'}</strong>
        <span>#{user.tag || '----'}</span>
      </div>
    </div>
  );
}
