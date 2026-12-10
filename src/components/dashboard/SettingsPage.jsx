import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { useEffect, useRef, useState } from 'react'
import { authorizationHeaders, clearAccessToken } from '../../api/auth.js'
import { deleteMyAccount, fetchLearningSettings, updateLearningSettings } from '../../api/learning.js'
import { hasSavedStudyLevel, readStudyLevel, saveStudyLevel, studyLevels } from '../../lib/studyLevel.js'
import { codingLanguages } from '../../data/navigation.js'
import { selectCodingLanguage } from '../../hooks/useCodingLanguage.js'
import { DashboardPageHeader } from './DashboardPageHeader.jsx'
import { NotificationSettings } from './NotificationsPage.jsx'
import { useToast } from '../common/ToastContext.js'
import './SettingsPage.css'

export function SettingsPage({ language, onNavigate, onLogout }) {
  const notify = useToast()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [savingLearning, setSavingLearning] = useState(false)
  const learningRequest = useRef(false)
  const [level, setLevel] = useState(() => readStudyLevel(language.code))
  const loggedIn = Boolean(authorizationHeaders().Authorization)

  // 로그인 상태면 서버에 저장된 학습 등급을 불러옵니다.
  useEffect(() => {
    if (!loggedIn) return undefined
    const controller = new AbortController()
    fetchLearningSettings({ signal: controller.signal })
      .then((settings) => {
        if (controller.signal.aborted || !settings?.studyLevel || hasSavedStudyLevel(language.code)) return
        setLevel(settings.studyLevel)
        saveStudyLevel(settings.studyLevel, language.code)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [loggedIn, language.code])

  const saveLearning = async (change, apply) => {
    if (learningRequest.current) return
    learningRequest.current = true
    setSavingLearning(true)
    try {
      if (loggedIn) await updateLearningSettings(change)
      apply()
    } catch (requestError) {
      notify(requestError.status === 401
        ? '로그인 세션이 만료됐어요. 다시 로그인해 주세요.'
        : requestError.message || '학습 설정을 저장하지 못했어요.', { tone: 'error' })
    } finally {
      learningRequest.current = false
      setSavingLearning(false)
    }
  }

  const chooseLanguage = (option) => {
    if (option.code === language.code) return
    saveLearning({ language: option.code }, () => {
      selectCodingLanguage(option)
      setLevel(readStudyLevel(option.code))
    })
  }

  const chooseLevel = (code) => {
    if (code === level) return
    saveLearning({ language: language.code, level: code }, () => {
      saveStudyLevel(code, language.code)
      setLevel(code)
    })
  }

  const deleteAccount = async () => {
    setDeleting(true)
    try {
      await deleteMyAccount()
      clearAccessToken()
      localStorage.clear()
      location.replace('/')
    } catch (requestError) {
      notify(requestError.status === 401
        ? '로그인한 뒤에 탈퇴할 수 있어요.'
        : requestError.message || '탈퇴하지 못했어요.', { tone: 'error' })
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  return (
    <section className="settings-page">
      <DashboardPageHeader
        eyebrow="환경 설정"
        title="설정"
        description="나에게 맞는 학습 환경을 선택해 보세요."
      />

      <article className="settings-section-card">
        <div className="settings-section-heading">
          <span className="settings-section-symbol" aria-hidden="true"><MaterialIcon name="code" size={20} /></span>
          <div><h2>학습 언어</h2><p>언어를 바꾸면 해당 과정과 문제가 열려요.</p></div>
        </div>
        <div className="settings-language-list" role="group" aria-label="학습 언어 선택">
          {codingLanguages.map((option) => {
            const selected = language.code === option.code
            return (
              <button
                type="button"
                key={option.code}
                className={'settings-language-option' + (selected ? ' is-selected' : '')}
                aria-pressed={selected}
                disabled={savingLearning}
                onClick={() => chooseLanguage(option)}
              >
                <img src={option.icon} alt="" />
                <span><strong>{option.label}</strong><small>{option.description}</small></span>
                {selected && <MaterialIcon name="check" size={18} />}
              </button>
            )
          })}
        </div>
      </article>

      <article className="settings-section-card">
        <div className="settings-section-heading">
          <span className="settings-section-symbol" aria-hidden="true"><MaterialIcon name="bar_chart" size={20} /></span>
          <div><h2>학습 등급</h2><p>{language.label}의 등급이에요. 등급에 따라 열리는 섹션이 달라져요.</p></div>
        </div>
        <div className="settings-language-list" role="group" aria-label="학습 등급 선택">
          {studyLevels.map((option) => {
            const selected = level === option.code
            return (
              <button
                type="button"
                key={option.code}
                className={'settings-language-option' + (selected ? ' is-selected' : '')}
                aria-pressed={selected}
                disabled={savingLearning}
                onClick={() => chooseLevel(option.code)}
              >
                <span><strong>{option.label}</strong><small>{option.description}</small></span>
                {selected && <MaterialIcon name="check" size={18} />}
              </button>
            )
          })}
        </div>
        {!loggedIn && <p className="settings-learning-hint">로그인하면 학습 언어와 등급이 계정에 저장돼요.</p>}
      </article>

      <NotificationSettings loggedIn={loggedIn} />

      <article className="settings-section-card settings-account-card">
        <div className="settings-section-heading">
          <span className="settings-section-symbol account" aria-hidden="true"><MaterialIcon name="person" size={20} /></span>
          <div><h2>계정</h2><p>학습 기록을 계정에 안전하게 저장하세요.</p></div>
        </div>
        <div className="settings-action-list">
          <button type="button" onClick={() => onNavigate('프로필')}>
            <span><strong>프로필 보기</strong><small>닉네임과 학습 통계를 확인해요.</small></span>
          </button>
          <button type="button" onClick={() => onNavigate('도움말')}>
            <span><strong>도움말</strong><small>자주 묻는 질문과 문제 해결 방법</small></span>
          </button>
          <button type="button" className="settings-account-danger" onClick={onLogout}>
            <strong>로그아웃</strong>
          </button>
          <button type="button" className="settings-account-danger" onClick={() => setConfirmDelete((open) => !open)} aria-expanded={confirmDelete} disabled={deleting}>
            <strong>회원 탈퇴</strong>
          </button>
        </div>
        {confirmDelete && (
          <div className="settings-delete-confirm" role="alertdialog" aria-labelledby="settings-delete-title">
            <p id="settings-delete-title">정말 탈퇴할까요? 계정과 학습 기록이 삭제되며 되돌릴 수 없어요.</p>
            <div>
              <button type="button" onClick={() => setConfirmDelete(false)} disabled={deleting}>취소</button>
              <button type="button" className="is-danger" onClick={deleteAccount} disabled={deleting}>{deleting ? '처리 중…' : '탈퇴하기'}</button>
            </div>
          </div>
        )}
      </article>
    </section>
  )
}
