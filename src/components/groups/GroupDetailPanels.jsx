import { BounceLoader } from '../common/BounceLoader.jsx';
import { MaterialIcon } from '../common/MaterialIcon.jsx';

function MetaItem({ label, children }) {
  return <div><dt>{label}</dt><dd>{children}</dd></div>;
}

export function GroupDetailMeta({ memberCount, capacity, locked, isFull, ownerName, isOwner, rank }) {
  return (
    <dl className="group-detail-meta">
      <MetaItem label="인원">{capacity ? `${memberCount} / ${capacity}명` : `${memberCount}명`}</MetaItem>
      {locked ? (
        <>
          <MetaItem label="상태">{isFull ? '정원 마감' : '참여 가능'}</MetaItem>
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
