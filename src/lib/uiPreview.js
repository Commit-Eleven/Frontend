import { authorizationHeaders } from '../api/auth.js'

/** 로컬 개발 서버에서 로그인 없이 화면 구조를 확인할 때만 사용합니다. */
export function isAnonymousUiPreview() {
  return import.meta.env.DEV && !authorizationHeaders().Authorization
}
