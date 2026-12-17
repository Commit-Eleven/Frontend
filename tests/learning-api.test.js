import test from 'node:test'
import assert from 'node:assert/strict'
import { apiClient } from '../src/api/client.js'
import {
  expSummary,
  fetchLanguageLevel,
  fetchLanguageLevels,
  normalizeHome,
  normalizeRanking,
  normalizeServerWrongNotes,
  normalizeUnit,
  toLanguageCode,
  updateLanguageLevel,
  updateLearningSettings,
} from '../src/api/learning.js'

function mockApi(context, respond) {
  const original = apiClient.request
  apiClient.request = respond
  context.after(() => { apiClient.request = original })
}

test('내 경험치 응답을 화면용으로 맞춘다', () => {
  const summary = expSummary({ totalExp: 120, tier: 'normal', recent: [{ amount: 10, reason: 'solve', problemTitle: '변수' }] })
  assert.equal(summary.totalExp, 120)
  assert.equal(summary.recent[0].amount, 10)
  assert.equal(expSummary(null), null)
})

test('서버 오답 노트는 다시 풀 수 없는 읽기 전용 기록이 된다', () => {
  const [note] = normalizeServerWrongNotes({ items: [{ problemId: 5, tag: 'js', title: '변수 선언', wrongCount: 2 }] })
  assert.equal(note.id, 'server::5')
  assert.equal(note.language, 'javascript')
  assert.equal(note.readOnly, true)
  assert.equal(note.problem.title, '변수 선언')
})

test('js 태그는 javascript로 맞춘다', () => {
  assert.equal(toLanguageCode('JS'), 'javascript')
})

test('언어별 등급 목록을 최신 API에서 불러온다', async (context) => {
  mockApi(context, async (config) => {
    assert.equal(apiClient.getUri(config), '/api/users/levels')
    assert.equal(config.method, 'GET')
    return { data: { data: { levels: [
      { language: 'html', level: 'beginner', required: false },
      { language: 'javascript', level: null, required: true },
    ] } } }
  })
  assert.deepEqual(await fetchLanguageLevels(), {
    levels: [
      { language: 'html', level: 'beginner', required: false },
      { language: 'javascript', level: null, required: true },
    ],
  })
})

test('언어별 등급 조회와 저장은 언어별 API 경로를 사용한다', async (context) => {
  let calls = 0
  mockApi(context, async (config) => {
    calls += 1
    assert.equal(apiClient.getUri(config), '/api/users/levels/javascript')
    if (calls === 1) {
      assert.equal(config.method, 'GET')
      return { data: { data: { language: 'javascript', level: 'intermediate', required: false } } }
    }
    assert.equal(config.method, 'PUT')
    assert.deepEqual(config.data, { level: 'advanced' })
    return { data: { data: { language: 'javascript', level: 'advanced', required: false } } }
  })
  assert.deepEqual(await fetchLanguageLevel('js'), {
    language: 'javascript', level: 'intermediate', required: false,
  })
  assert.deepEqual(await updateLanguageLevel('js', 'advanced'), {
    language: 'javascript', level: 'advanced', required: false,
  })
})

test('학습 언어를 변경할 때 언어와 등급을 한 요청에 전달한다', async (context) => {
  mockApi(context, async (config) => {
    assert.equal(apiClient.getUri(config), '/api/users/me/learning')
    assert.equal(config.method, 'PATCH')
    assert.deepEqual(config.data, { language: 'python', level: 'intermediate' })
    return { data: { data: { studyLanguage: 'python', studyLevel: 'intermediate' } } }
  })
  assert.deepEqual(await updateLearningSettings({ language: 'python', level: 'intermediate' }), {
    studyLanguage: 'python',
    studyLevel: 'intermediate',
  })
})

test('로그인 토큰에서 내 사용자 ID를 꺼낸다', async () => {
  const { tokenUserId } = await import('../src/api/community.js')
  const payload = btoa(JSON.stringify({ sub: 12 })).replace(/=+$/, '')
  assert.equal(tokenUserId({ Authorization: 'Bearer head.' + payload + '.sign' }), 12)
  assert.equal(tokenUserId({}), null)
})

test('메인 페이지 응답에서 연속 학습과 현재 단원을 꺼낸다', () => {
  const home = normalizeHome({
    stats: { solvedCount: 3, accuracy: 75, streakDays: 2, totalExp: 30 },
    currentUnit: { unitId: 'vars-types', title: '변수와 자료형', courseTitle: 'Python 초급', solved: 3, total: 10, remainingToUnlock: 7, nextStageTitle: '조건문' },
    recommendations: [{ problemId: 'mc-001', title: '변수', type: 'mcq', typeLabel: '객관식', xp: 10, progress: { solved: 1, total: 4 } }],
  })
  assert.equal(home.stats.streakDays, 2)
  assert.equal(home.currentUnit.unitId, 'vars-types')
  assert.equal(home.recommendations[0].total, 4)
  assert.equal(normalizeHome({}).currentUnit, null)
})

test('랭킹 응답에서 내 행을 표시한다', () => {
  const ranking = normalizeRanking({ items: [{ rank: 1, userId: 7, nickname: '민트', tag: '0001', totalExp: 120 }, { rank: 2, userId: 9, nickname: '나', totalExp: 80 }], page: 1, size: 20, total: 2, me: { rank: 2, userId: 9, totalExp: 80 } })
  assert.equal(ranking.items[0].isMe, false)
  assert.equal(ranking.items[1].isMe, true)
  assert.equal(ranking.me.rank, 2)
})

test('단원 상세의 문제 상태와 다음 단원 잠금을 맞춘다', () => {
  const unit = normalizeUnit({ unitId: 'vars-types', title: '변수와 자료형', completePercent: 30, problems: [{ index: 1, id: 'mc-001', status: 'correct' }, { index: 2, id: 'mc-002', status: 'x' }], nextUnit: { unitId: 'conditionals', title: '조건문', unlocked: false } })
  assert.equal(unit.problems[1].status, 'todo')
  assert.equal(unit.nextUnit.unlocked, false)
})
