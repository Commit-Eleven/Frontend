const resetKey = 'codegram-learning-reset-id'

// 로그인과 관계없는 학습 기록만 고릅니다. 토큰과 로그인 후 돌아갈 주소는 건드리지 않습니다.
const isLocalRecord = (key) => key !== resetKey && /^(codegram[-.]|coddy-demo-)/.test(key)
const isSessionRecord = (key) => /^codegram-(quiz|lesson-mode)-/.test(key)

function removeKeys(storage, matches) {
  const keys = Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(matches)
  keys.forEach((key) => storage.removeItem(key))
  return keys.length
}

/**
 * 서버에서 전체 초기화를 한 뒤 처음 들어왔으면 이 브라우저에 남은 예전 학습 기록을 지웁니다.
 * 지운 기록이 있으면 true를 돌려줍니다. 같은 초기화로는 한 번만 지웁니다.
 */
export function clearRecordsAfterReset(resetId) {
  const id = Number(resetId)
  if (!Number.isSafeInteger(id) || id <= 0) return false
  try {
    const { localStorage, sessionStorage } = globalThis
    if (Number(localStorage.getItem(resetKey)) >= id) return false
    localStorage.setItem(resetKey, String(id))
    return removeKeys(localStorage, isLocalRecord) + removeKeys(sessionStorage, isSessionRecord) > 0
  } catch {
    // 저장소를 쓸 수 없으면 남아 있는 기록도 없습니다.
    return false
  }
}
