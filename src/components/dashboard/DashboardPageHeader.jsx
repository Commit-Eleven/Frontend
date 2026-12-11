import './DashboardPageHeader.css'

// eyebrow/description 은 화면에 표시하지 않아요. (기존 호출부 호환을 위해 props 는 그대로 받음)
// eslint-disable-next-line no-unused-vars
export function DashboardPageHeader({ eyebrow, title, description, action }) {
  return (
    <header className="dashboard-page-header">
      <div>
        <h1>{title}</h1>
      </div>
      {action && <div className="dashboard-page-action">{action}</div>}
    </header>
  )
}

export function DashboardToolbarButton({ children, onClick }) {
  return <button type="button" className="dashboard-toolbar-button" aria-haspopup="dialog" onClick={onClick}>{children}</button>
}
