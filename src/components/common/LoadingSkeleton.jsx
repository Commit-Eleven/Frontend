import './LoadingSkeleton.css'

function Line({ width = '100%', height = 10 }) {
  return <span className="skeleton-block" style={{ width, height }} />
}

function SkeletonRows({ count = 3, avatar = false }) {
  return Array.from({ length: count }, (_, index) => (
    <div className="skeleton-row" key={index}>
      {avatar && <span className="skeleton-block skeleton-avatar" />}
      <div className="skeleton-row-copy"><Line width="42%" height={12} /><Line width="28%" /></div>
      <Line width="48px" height={22} />
    </div>
  ))
}

function ProfileIdentitySkeleton() {
  return (
    <div className="profile-identity">
      <span className="skeleton-block profile-avatar" />
      <div className="skeleton-row-copy"><Line width="112px" height={22} /><Line width="54px" /><Line width="38px" /></div>
    </div>
  )
}

function NoticeSkeleton({ count = 3 }) {
  return Array.from({ length: count }, (_, index) => (
    <div className="notice-item skeleton-notice" key={index}>
      <span className="skeleton-block skeleton-dot" />
      <div className="skeleton-row-copy"><Line width="30%" height={13} /><Line width="72%" /></div>
      <span className="skeleton-notice-time"><Line width="42px" /></span>
    </div>
  ))
}

function RankingSkeleton({ count = 7 }) {
  return Array.from({ length: count }, (_, index) => (
    <div className="skeleton-rank-row" key={index}>
      <Line width="16px" height={14} />
      <Line width="38%" height={12} />
      <Line width="64px" height={14} />
    </div>
  ))
}

function PracticeSkeleton({ standalone = false }) {
  return (
    <div className="skeleton-practice">
      {standalone && <Line width="26%" height={12} />}
      <Line width="70%" height={20} />
      <Line width="48%" height={14} />
      {[0, 1, 2, 3].map((item) => <div className="skeleton-option" key={item}><Line width="30px" height={30} /><Line width="42%" height={16} /></div>)}
    </div>
  )
}

function LessonSkeleton() {
  return (
    <div className="skeleton-lesson">
      <div className="skeleton-lesson-topbar">
        <span className="skeleton-lesson-close"><span className="skeleton-block skeleton-lesson-x" /></span>
        <Line width="140px" height={20} />
        <span className="skeleton-block skeleton-lesson-progress" />
      </div>
      <div className="skeleton-lesson-body">
        <div className="skeleton-lesson-side">
          <Line width="55%" height={20} /><Line /><Line width="88%" /><Line width="70%" />
          <span className="skeleton-block skeleton-lesson-example" />
        </div>
        <span className="skeleton-lesson-handle" />
        <div className="skeleton-lesson-main"><div className="skeleton-lesson-card"><PracticeSkeleton standalone /></div></div>
      </div>
    </div>
  )
}

export function LoadingSkeleton({ variant, label, preview = false }) {
  return (
    <div className={`loading-skeleton loading-skeleton--${variant}`} role="status" aria-label={label}>
      <span className="skeleton-sr-only">{label}</span>
      <div aria-hidden="true" className="skeleton-layout">
        {variant === 'profile-identity' ? <ProfileIdentitySkeleton />
        : variant === 'stat-value' ? <Line width="44px" height={23} />
        : variant === 'progress' ? <div className="skeleton-progress"><Line height={8} /><Line width="58px" /></div>
        : variant === 'profile-types' ? (
          <ul className="profile-type-list">{[0, 1, 2, 3, 4].map((item) => (
            <li className="profile-type-row" key={item}><Line width="58px" height={13} /><Line width="35px" height={18} /></li>
          ))}</ul>
        ) : variant === 'notifications' ? <NoticeSkeleton />
        : variant === 'ranking' ? <RankingSkeleton />
        : variant === 'practice' ? <PracticeSkeleton />
        : variant === 'lesson' ? <LessonSkeleton />
        : variant === 'review' ? (
          <div className="skeleton-review">
            <div className="skeleton-lesson-topbar"><Line width="18px" height={18} /><Line width="96px" height={20} /></div>
            <div className="skeleton-review-question"><PracticeSkeleton standalone /></div>
          </div>
        )
        : variant === 'switch' ? <span className="skeleton-block skeleton-switch" />
        : variant === 'xp' ? <Line width="78px" height={19} />
        : variant === 'code' ? (
          <div className={`coding-workspace${preview ? '' : ' no-preview'} skeleton-code`}>
            <div className="code-pane">
              <div className="skeleton-editor-lines"><Line width="40%" height={15} /><Line width="58%" height={15} /><Line width="28%" height={15} /></div>
            </div>
            {preview && <><span className="skeleton-lesson-handle" /><div className="skeleton-code-preview"><Line width="85px" height={13} /></div></>}
          </div>
        )
        : variant === 'group-detail' ? (
          <div className="skeleton-group-detail">
            <div className="group-detail-meta skeleton-detail-meta"><Line width="75px" height={16} /><Line width="75px" height={16} /><Line width="60px" height={16} /></div>
            <div className="group-detail-section"><Line width="90px" height={16} /><RankingSkeleton count={3} /></div>
            <div className="group-detail-section"><Line width="65px" height={16} /><RankingSkeleton count={3} /></div>
          </div>
        ) : variant === 'groups' ? (
          Array.from({ length: 3 }, (_, index) => <div className="skeleton-panel skeleton-group" key={index}>
            <div className="skeleton-group-top"><Line width="35%" height={18} /><Line width="45px" height={20} /></div>
            <Line width="55%" height={20} />
            <div className="skeleton-group-footer"><Line width="100px" height={13} /></div>
          </div>)
        ) : <SkeletonRows count={variant === 'history' ? 5 : 3} avatar={variant === 'friends'} />}
      </div>
    </div>
  )
}
