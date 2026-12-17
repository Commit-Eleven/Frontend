import { BounceLoader } from '../common/BounceLoader.jsx';
import { StandardModal } from '../common/StandardModal.jsx';
import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { useEffect, useRef, useState } from 'react'
import { authorizationHeaders, clearAccessToken } from '../../api/auth.js'
import {
  deleteMyAccount,
  fetchLanguageLevel,
  fetchLanguageLevels,
  toLanguageCode,
  updateLanguageLevel,
  updateLearningSettings,
} from '../../api/learning.js'
import { hasSavedStudyLevel, readStudyLevel, saveStudyLevel, studyLevels } from '../../lib/studyLevel.js'
import { codingLanguages } from '../../data/navigation.js'
import { selectCodingLanguage } from '../../hooks/useCodingLanguage.js'
import { DashboardPageHeader } from './DashboardPageHeader.jsx'
import { NotificationSettings } from './NotificationsPage.jsx'
import { useToast } from '../common/ToastContext.js'
import './SettingsPage.css'

export function SettingsPage({ language, onNavigate, onLogout }) {
  const notify = useToast()
  const loggedIn = Boolean(authorizationHeaders().Authorization)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [savingLearning, setSavingLearning] = useState(false)
  const learningRequest = useRef(false)
  const [localLevels, setLocalLevels] = useState(() => Object.fromEntries(codingLanguages
    .filter((option) => hasSavedStudyLevel(option.code))
    .map((option) => [option.code, readStudyLevel(option.code)])))
  const [levelsByLanguage, setLevelsByLanguage] = useState({})
  const [levelsStatus, setLevelsStatus] = useState(loggedIn ? 'loading' : 'ready')
  const [pendingLanguage, setPendingLanguage] = useState(null)
  const [pendingLevel, setPendingLevel] = useState('')
  const [languageLevelError, setLanguageLevelError] = useState('')
  const level = loggedIn
    ? Object.hasOwn(levelsByLanguage, language.code)
      ? levelsByLanguage[language.code].level
      : levelsStatus === 'ready' ? null : localLevels[language.code] ?? null
    : localLevels[language.code] ?? null

  // 로그인 상태면 백엔드에서 언어별 등급을 불러옵니다.
  useEffect(() => {
    if (!loggedIn) return undefined
    const controller = new AbortController()
    fetchLanguageLevels({ signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return
        const entries = Array.isArray(result?.levels) ? result.levels : []
        const nextLevels = Object.fromEntries(entries
          .filter((entry) => typeof entry?.language === 'string')
          .map((entry) => {
            const code = toLanguageCode(entry.language)
            const savedLevel = studyLevels.some((option) => option.code === entry.level) ? entry.level : null
            if (savedLevel) saveStudyLevel(savedLevel, code)
            return [code, { level: savedLevel, required: Boolean(entry.required) }]
          }))
        setLevelsByLanguage(nextLevels)
        setLevelsStatus('ready')
      })
      .catch((requestError) => {
        if (controller.signal.aborted) return
        setLevelsStatus('error')
        notify(requestError.message || '언어별 학습 수준을 불러오지 못했어요.', { tone: 'error' })
      })
    return () => controller.abort()
  }, [loggedIn, notify])

  const runLearningRequest = async (operation, onError) => {
    if (learningRequest.current) return
    learningRequest.current = true
    setSavingLearning(true)
    try {
      await operation()
    } catch (requestError) {
      if (onError) {
        onError(requestError)
      } else {
        notify(requestError.status === 401
          ? '로그인 세션이 만료됐어요. 다시 로그인해 주세요.'
          : requestError.message || '학습 설정을 저장하지 못했어요.', { tone: 'error' })
      }
    } finally {
      learningRequest.current = false
      setSavingLearning(false)
    }
  }

  const saveLanguageSelection = async (option, code) => {
    if (loggedIn) await updateLearningSettings({ language: option.code, level: code })
    saveStudyLevel(code, option.code)
    setLocalLevels((current) => ({ ...current, [option.code]: code }))
    selectCodingLanguage(option)
    setPendingLanguage(null)
    setPendingLevel('')
    setLanguageLevelError('')
    notify(`${option.label} 학습 언어로 변경했어요.`, { tone: 'success' })
  }

  const chooseLanguage = (option) => {
    if (option.code === language.code || learningRequest.current || levelsStatus === 'loading') return
    runLearningRequest(async () => {
      let savedLevel = null
      if (loggedIn) {
        let saved = levelsByLanguage[option.code]
        if (!saved) {
          saved = await fetchLanguageLevel(option.code)
          savedLevel = studyLevels.some((item) => item.code === saved.level) ? saved.level : null
          saved = { level: savedLevel, required: savedLevel === null }
          setLevelsByLanguage((current) => ({ ...current, [option.code]: saved }))
        }
        savedLevel = saved.level
      } else if (hasSavedStudyLevel(option.code)) {
        savedLevel = readStudyLevel(option.code)
      }

      if (!savedLevel) {
        setPendingLanguage(option)
        setPendingLevel('')
        setLanguageLevelError('')
        return
      }

      await saveLanguageSelection(option, savedLevel)
    })
  }

  const chooseLevel = (code) => {
    const hasCurrentLevel = loggedIn
      ? Boolean(levelsByLanguage[language.code]?.level)
      : hasSavedStudyLevel(language.code)
    if ((code === level && hasCurrentLevel) || learningRequest.current) return
    runLearningRequest(async () => {
      if (loggedIn) {
        await updateLanguageLevel(language.code, code)
        setLevelsByLanguage((current) => ({ ...current, [language.code]: { level: code, required: false } }))
      }
      saveStudyLevel(code, language.code)
      setLocalLevels((current) => ({ ...current, [language.code]: code }))
      notify(`${language.label} 학습 수준을 ${studyLevels.find((item) => item.code === code)?.label}으로 저장했어요.`, { tone: 'success' })
    })
  }

  const confirmLanguageLevel = () => {
    if (!pendingLanguage || !pendingLevel || learningRequest.current) return
    const target = pendingLanguage
    const selectedLevel = pendingLevel
    runLearningRequest(async () => {
      if (loggedIn) {
        await updateLanguageLevel(target.code, selectedLevel)
        setLevelsByLanguage((current) => ({ ...current, [target.code]: { level: selectedLevel, required: false } }))
      }
      await saveLanguageSelection(target, selectedLevel)
    }, (requestError) => {
      const message = requestError.status === 401
        ? '로그인 세션이 만료됐어요. 다시 로그인해 주세요.'
        : requestError.message || '학습 수준을 저장하지 못했어요. 다시 시도해 주세요.'
      setLanguageLevelError(message)
      notify(message, { tone: 'error' })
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
          <div><h2>학습 언어</h2><p>언어마다 학습 수준을 따로 저장해요.</p></div>
        </div>
        <div className="settings-language-list" role="group" aria-label="학습 언어 선택">
          {codingLanguages.map((option) => {
            const selected = language.code === option.code
            const serverLevel = levelsByLanguage[option.code]?.level
            const savedLevel = loggedIn
              ? Object.hasOwn(levelsByLanguage, option.code)
                ? serverLevel
                : levelsStatus === 'ready' ? null : localLevels[option.code] ?? null
              : localLevels[option.code] ?? null
            const levelStatus = levelsStatus === 'loading'
              ? '등급 확인 중…'
              : savedLevel
                ? studyLevels.find((item) => item.code === savedLevel)?.label
                : levelsStatus === 'error' && loggedIn
                  ? '등급 정보를 다시 확인해 주세요'
                  : '등급 선택'
            return (
              <button
                type="button"
                key={option.code}
                className={'settings-language-option' + (selected ? ' is-selected' : '')}
                aria-pressed={selected}
                disabled={savingLearning || levelsStatus === 'loading'}
                onClick={() => chooseLanguage(option)}
              >
                <img src={option.icon} alt="" />
                <span>
                  <strong>{option.label}</strong>
                  <small>{option.description}</small>
                  <small className="settings-language-level-status">{levelStatus}</small>
                </span>
                {selected && <MaterialIcon name="check" size={18} />}
              </button>
            )
          })}
        </div>
      </article>

      <article className="settings-section-card">
        <div className="settings-section-heading">
          <div><h2>학습 등급</h2><p>{language.label}의 등급이에요. 언어별로 설정할 수 있어요.</p></div>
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
                disabled={savingLearning || levelsStatus === 'loading'}
                onClick={() => chooseLevel(option.code)}
              >
                <span><strong>{option.label}</strong><small>{option.description}</small></span>
                {selected && <MaterialIcon name="check" size={18} />}
              </button>
            )
          })}
        </div>
        {!level && loggedIn && levelsStatus === 'ready' && <p className="settings-learning-hint">이 언어의 학습 수준을 선택해 주세요.</p>}
        {!loggedIn && <p className="settings-learning-hint">현재 선택은 이 기기에 저장돼요. 로그인하면 계정에도 저장할 수 있어요.</p>}
      </article>

      {pendingLanguage && (
        <StandardModal
          title={`${pendingLanguage.label} 학습 수준 설정`}
          className="settings-language-level-modal"
          descriptionId="settings-language-level-copy"
          onClose={() => { setPendingLanguage(null); setPendingLevel(''); setLanguageLevelError('') }}
          closeDisabled={savingLearning}
        >
          <form onSubmit={(event) => { event.preventDefault(); confirmLanguageLevel() }}>
            <p id="settings-language-level-copy" className="settings-level-prompt-copy">
              {pendingLanguage.label}의 학습 수준을 선택해 주세요. 선택한 수준으로 저장한 뒤 학습 언어를 바꿉니다.
            </p>
            <div className="settings-language-list settings-level-prompt-options" role="group" aria-label={`${pendingLanguage.label} 학습 수준`}>
              {studyLevels.map((option) => {
                const selected = pendingLevel === option.code
                return (
                  <button
                    type="button"
                    key={option.code}
                    className={'settings-language-option settings-level-option' + (selected ? ' is-selected' : '')}
                    aria-pressed={selected}
                    disabled={savingLearning}
                    onClick={() => setPendingLevel(option.code)}
                  >
                    <span><strong>{option.label}</strong><small>{option.description}</small></span>
                    {selected && <MaterialIcon name="check" size={18} />}
                  </button>
                )
              })}
            </div>
            {languageLevelError && <p className="settings-language-level-error" role="alert">{languageLevelError}</p>}
            <div className="standard-modal-actions">
              <button type="submit" className="standard-modal-primary" disabled={!pendingLevel || savingLearning}>
                {savingLearning ? <BounceLoader label="저장 중…" /> : '저장하기'}
              </button>
              <button
                type="button"
                className="standard-modal-secondary"
                onClick={() => { setPendingLanguage(null); setPendingLevel(''); setLanguageLevelError('') }}
                disabled={savingLearning}
              >취소</button>
            </div>
          </form>
        </StandardModal>
      )}

      <NotificationSettings loggedIn={loggedIn} />

      <article className="settings-section-card settings-account-card">
        <div className="settings-section-heading">
          <div><h2>계정</h2><p>학습 기록을 계정에 안전하게 저장하세요.</p></div>
        </div>
        <div className="settings-action-list">
          <button type="button" onClick={() => onNavigate('프로필')}>
            <strong>프로필 보기</strong>
          </button>
          <button type="button" onClick={() => onNavigate('도움말')}>
            <strong>도움말</strong>
          </button>
          {loggedIn && <>
            <button type="button" className="settings-account-danger" onClick={onLogout}>
              <strong>로그아웃</strong>
            </button>
            <button type="button" className="settings-account-danger" onClick={() => setConfirmDelete((open) => !open)} aria-haspopup="dialog" disabled={deleting}>
              <strong>회원 탈퇴</strong>
            </button>
          </>}
        </div>
        {confirmDelete && (
          <StandardModal title="회원 탈퇴" role="alertdialog" descriptionId="settings-delete-copy" onClose={() => setConfirmDelete(false)} closeDisabled={deleting}>
            <p id="settings-delete-copy" className="standard-modal-copy">정말 탈퇴할까요? 계정과 학습 기록이 삭제되며 되돌릴 수 없어요.</p>
            <div className="standard-modal-actions">
              <button type="button" className="standard-modal-danger" onClick={deleteAccount} disabled={deleting}>{deleting ? <BounceLoader label="처리 중…" /> : '탈퇴하기'}</button>
              <button type="button" className="standard-modal-secondary" onClick={() => setConfirmDelete(false)} disabled={deleting}>취소하기</button>
            </div>
          </StandardModal>
        )}
      </article>
    </section>
  )
}
