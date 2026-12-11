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

function ProfileSkeleton({ sectionCount }) {
  return <>
    <div className="profile-hero">
      <div className="profile-identity">
        <span className="skeleton-block profile-avatar" />
        <div className="skeleton-row-copy"><Line width="112px" height={22} /><Line width="54px" /><Line width="38px" /></div>
      </div>
      <span className="profile-edit-button"><Line width="16px" height={16} /></span>
    </div>
    <div className="profile-stat-grid">{[0, 1, 2].map((item) => <div className="profile-stat-card" key={item}><span className="skeleton-block profile-stat-icon" /><Line width="45px" height={23} /><Line width="38px" height={17} /></div>)}</div>
    <div className="profile-progress-card skeleton-section">
      <Line width="92px" height={17} /><Line width="146px" />
      {Array.from({ length: Math.max(1, sectionCount) }, (_, index) => (
        <div className="skeleton-progress" key={index}><Line width="32%" height={13} /><Line height={9} /></div>
      ))}
    </div>
    <div className="profile-type-card skeleton-section">
      <Line width="108px" height={17} /><Line width="118px" />
      <ul className="profile-type-list">{[0, 1, 2, 3, 4].map((item) => (
        <li className="profile-type-row skeleton-type-row" key={item}><Line width="58px" height={13} /><Line width="35px" height={18} /></li>
      ))}</ul>
    </div>
    {[0, 1].map((item) => <div className="profile-type-card skeleton-section" key={item}><Line width="96px" height={17} /><Line width="148px" /><SkeletonRows count={3} /></div>)}
  </>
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
      <div className="skeleton-practice-action"><Line width="170px" height={48} /></div>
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
          <span className="skeleton-block skeleton-lesson-start" />
        </div>
        <span className="skeleton-lesson-handle" />
        <div className="skeleton-lesson-main"><div className="skeleton-lesson-card"><PracticeSkeleton standalone /></div></div>
      </div>
    </div>
  )
}

export function LoadingSkeleton({ variant, label, sectionCount = 1, preview = false }) {
  return (
    <div className={`loading-skeleton loading-skeleton--${variant}`} role="status" aria-label={label}>
      <span className="skeleton-sr-only">{label}</span>
      <div aria-hidden="true" className="skeleton-layout">
        {variant === 'profile' ? <ProfileSkeleton sectionCount={sectionCount} /> : variant === 'notifications' ? <NoticeSkeleton />
        : variant === 'ranking' ? <RankingSkeleton />
        : variant === 'practice' ? <PracticeSkeleton />
        : variant === 'lesson' ? <LessonSkeleton />
        : variant === 'review' ? (
          <div className="skeleton-review">
            <div className="skeleton-lesson-topbar"><Line width="18px" height={18} /><Line width="96px" height={20} /></div>
            <div className="skeleton-review-question"><PracticeSkeleton standalone /></div>
          </div>
        )
        : variant === 'settings' ? (
          <ul className="notice-settings">{[0, 1, 2, 3, 4].map((item) => <li key={item}>
            <div className="skeleton-row-copy"><Line width="72px" height={15} /><Line width="124px" height={12} /></div>
            <span className="skeleton-block skeleton-switch" />
          </li>)}</ul>
        )
        : variant === 'xp' ? <Line width="78px" height={19} />
        : variant === 'code' ? (
          <div className={`coding-workspace${preview ? '' : ' no-preview'} skeleton-code`}>
            <div className="code-pane">
              <div className="code-toolbar"><Line width="58px" height={25} /><Line width="68px" height={28} /></div>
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
