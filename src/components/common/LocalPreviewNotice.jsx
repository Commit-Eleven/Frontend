import './LocalPreviewNotice.css'

export function LocalPreviewNotice({ visible }) {
  if (!visible) return null
  return (
    <p className="local-preview-notice" role="status">
      로컬 미리보기 · 로그인 없이 화면을 확인할 수 있어요. 계정 데이터는 불러오지 않습니다.
    </p>
  )
}
