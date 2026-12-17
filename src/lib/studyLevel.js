const keyFor = (language) => `codegram-study-level-${language}`
export const studyLevelChangeEvent = 'codegram-level-change'

export const studyLevels = [
  { code: 'beginner', label: '초급', description: '처음 배우는 개념부터 차근차근 시작해요.' },
  { code: 'intermediate', label: '중급', description: '기본 문법을 알고 있고 문제를 더 풀어보고 싶어요.' },
  { code: 'advanced', label: '고급', description: '응용 문제와 코드 작성 위주로 도전해요.' },
]

const isLevel = (code) => studyLevels.some((level) => level.code === code)

export function readStudyLevel(language) {
  try {
    const saved = globalThis.localStorage?.getItem(keyFor(language))
    return isLevel(saved) ? saved : null
  } catch {
    return null
  }
}

export function saveStudyLevel(code, language) {
  try {
    globalThis.localStorage?.setItem(keyFor(language), code)
  } catch {
    // 저장소를 쓸 수 없어도 화면 선택은 유지합니다.
  }
  globalThis.dispatchEvent?.(new CustomEvent(studyLevelChangeEvent, { detail: { language, level: code } }))
}
