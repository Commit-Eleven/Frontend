import { apiRequest } from './client.js'

export const practiceTypes = ['mcq', 'blank', 'parsons', 'short']
// 서버 /tags 는 html, javascript, java, python 을 그대로 돌려줍니다.
const languageTags = { html: 'html', javascript: 'javascript', python: 'python', java: 'java' }
let cachedTags = null

function assertType(type) {
  if (!practiceTypes.includes(type)) throw new Error('지원하지 않는 문제 형식입니다.')
}

export function problemTagForLanguage(language) {
  return languageTags[language] ?? language
}

export function normalizeProblemLanguage(language) {
  const normalized = String(language ?? '').toLowerCase()
  return ({ js: 'javascript', py: 'python', html_css: 'html' })[normalized] || normalized
}

export async function fetchProblemTags({ signal } = {}) {
  if (cachedTags) return cachedTags

  const payload = await apiRequest({ url: '/tags', method: 'GET', signal })
  const tags = payload?.data?.tags ?? payload?.tags
  if (!Array.isArray(tags)) throw new Error('태그 응답 형식이 올바르지 않습니다.')
  cachedTags = tags.map((tag) => String(tag).toLowerCase())
  return cachedTags
}

async function requestProblem(type, { language, ...options } = {}) {
  assertType(type)
  return apiRequest({
    url: `/problems/${type}`,
    ...options,
    ...(language
      ? { params: { ...options.params, language } }
      : {}),
  })
}

export async function fetchPracticeProblem(type, { language, signal } = {}) {
  const payload = await requestProblem(type, {
    method: 'GET',
    language,
    signal,
  })
  const problem = payload?.problem ?? payload?.data?.problem ?? payload?.data ?? payload
  if (!problem || typeof problem !== 'object' || !problem.id || !problem.content) {
    throw new Error('문제 응답 형식이 올바르지 않습니다.')
  }
  return problem
}

export function practiceAnswerBody(type, problem, answer) {
  assertType(type)
  const id = String(problem?.id ?? '')
  if (!id) throw new Error('제출할 문제 ID가 없습니다.')

  if (type === 'mcq') {
    if (!Number.isInteger(answer) || answer < 0) throw new Error('답안을 선택해 주세요.')
    return { id, answer }
  }
  if (type === 'parsons') {
    if (!Array.isArray(answer) || !answer.every(Number.isInteger)) {
      throw new Error('코드 조각의 순서를 완성해 주세요.')
    }
    return { id, answer }
  }
  if (type === 'blank') {
    const blanks = problem.content?.blanks ?? []
    if (!Array.isArray(blanks) || !blanks.length) throw new Error('빈칸 정보가 없습니다.')
    const values = blanks.map(({ no }) => String(answer?.[no] ?? '').trim())
    if (values.some((value) => !value)) throw new Error('모든 빈칸을 채워 주세요.')
    return { id, answer: values }
  }
  const shortAnswer = String(answer ?? '').trim()
  if (!shortAnswer) throw new Error('답을 입력해 주세요.')
  return { id, answer: shortAnswer }
}

export async function submitPracticeAnswer(type, problem, answer, { signal } = {}) {
  const body = practiceAnswerBody(type, problem, answer)
  const payload = await requestProblem(type, {
    method: 'POST',
    data: body,
    signal,
  })
  const result = payload?.data && typeof payload.data === 'object' ? payload.data : payload
  if (!result || typeof result !== 'object') throw new Error('채점 응답 형식이 올바르지 않습니다.')
  const correct = typeof result.isAnswer === 'boolean'
    ? result.isAnswer
    : typeof result.result === 'boolean'
      ? result.result
      : (result.answer !== undefined || result.answerText !== undefined) ? false : null
  if (correct === null) throw new Error('채점 결과를 확인할 수 없습니다.')
  return {
    correct,
    answer: result.answer ?? result.answerText,
    explanation: result.explanation ?? problem.content?.explanation ?? '',
    results: Array.isArray(result.results) ? result.results : [],
  }
}

// 레슨에 붙은 문제 전체(객관식 → 파슨스 → 단답 → 코드 작성)를 한 번에 가져옵니다.
const lessonProblemCache = new Map()

export function fetchLessonProblems(lessonId, { signal } = {}) {
  if (!lessonId) return Promise.reject(new Error('레슨 ID가 없습니다.'))
  if (signal?.aborted) return Promise.reject(new DOMException('요청이 취소되었습니다.', 'AbortError'))
  const cached = lessonProblemCache.get(lessonId)
  if (cached) return cached
  const request = apiRequest({
    url: `/lessons/${encodeURIComponent(lessonId)}/problems`,
    method: 'GET',
  })
    .then((payload) => {
      const data = payload?.data && typeof payload.data === 'object' ? payload.data : payload
      const problems = Array.isArray(data?.problems) ? data.problems : []
      return { total: data?.total ?? problems.length, solved: data?.solved ?? 0, problems }
    })
    .catch((error) => {
      lessonProblemCache.delete(lessonId)
      throw error
    })
  lessonProblemCache.set(lessonId, request)
  return request
}

export function clearLessonProblemCache(lessonId) {
  if (lessonId) lessonProblemCache.delete(lessonId)
  else lessonProblemCache.clear()
}
