import { MaterialIcon } from './MaterialIcon.jsx';
import { memo, useEffect, useRef, useState } from 'react'
import { authorizationHeaders } from '../../api/auth.js'
import { fetchTags, toLanguageCode } from '../../api/learning.js'
import { updateStudyLanguage } from '../../api/community.js'
import { icon } from '../../lib/assets.js'
import { codingLanguages } from '../../data/navigation.js'
import { hasSolvedToday as readHasSolvedToday, solvedProblemEvent } from '../../lib/studyActivity.js'
import { selectCodingLanguage, useCodingLanguage } from '../../hooks/useCodingLanguage.js'
import { StudyCalendarModal } from './StudyCalendarModal.jsx'
import './Stats.css'

export const Stats = memo(function Stats({ compact = false, streakDays = 0, hasSolvedToday = false }) {
  const language = useCodingLanguage()
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [languageOpen, setLanguageOpen] = useState(false)
  const [languageError, setLanguageError] = useState('')
  const [savingLanguage, setSavingLanguage] = useState(false)
  const [availableLanguages, setAvailableLanguages] = useState(codingLanguages)
  const languageRef = useRef(null)
  const [solvedToday, setSolvedToday] = useState(readHasSolvedToday)
  const loggedIn = Boolean(authorizationHeaders().Authorization)
  const flameActive = solvedToday || hasSolvedToday

  useEffect(() => {
    const handleSolved = () => setSolvedToday(true)
    window.addEventListener(solvedProblemEvent, handleSolved)
    return () => window.removeEventListener(solvedProblemEvent, handleSolved)
  }, [])

  useEffect(() => {
    if (!languageOpen || !loggedIn) return undefined
    const controller = new AbortController()
    fetchTags({ signal: controller.signal })
      .then((tags) => {
        const codes = tags.map(toLanguageCode)
        setAvailableLanguages(codingLanguages.filter((option) => codes.includes(option.code)))
      })
      .catch(() => {
        if (!controller.signal.aborted) setLanguageError('사용 가능한 언어를 불러오지 못했어요.')
      })
    return () => controller.abort()
  }, [languageOpen, loggedIn])

  useEffect(() => {
    if (!languageOpen) return undefined

    const handlePointerDown = (event) => {
      if (!languageRef.current?.contains(event.target)) setLanguageOpen(false)
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setLanguageOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [languageOpen])

  const selectLanguage = async (nextLanguage) => {
    if (savingLanguage) return
    setLanguageError('')
    setSavingLanguage(true)
    try {
      if (loggedIn) await updateStudyLanguage(nextLanguage.code)
      selectCodingLanguage(nextLanguage)
      setLanguageOpen(false)
    } catch (error) {
      setLanguageError(error.message || '언어를 변경하지 못했어요.')
    } finally {
      setSavingLanguage(false)
    }
  }

  return (
    <div className={'stats ' + (compact ? 'stats-compact' : '')}>
      <div className="language-picker" ref={languageRef}>
        <button
          type="button"
          className="language-picker-trigger"
          aria-label={`현재 언어 ${language.label}, 언어 선택`}
          aria-expanded={languageOpen}
          aria-haspopup="menu"
          title={`${language.label} 언어 선택`}
          onClick={() => setLanguageOpen((open) => !open)}
        >
          <img className="html-badge" src={language.icon} alt="" />
          <span>{language.label}</span>
        </button>
        {languageOpen && (
          <div className="language-menu" role="menu" aria-label="코딩 언어 선택">
            <div className="language-menu-title">언어 선택</div>
            {languageError && <p role="alert">{languageError}</p>}
            {[...new Set(availableLanguages.map((option) => option.category))].map((category) => (
              <section className="language-menu-group" key={category} aria-label={category}>
                <h3>{category}</h3>
                {availableLanguages.filter((option) => option.category === category).map((option) => {
                  const isSelected = language.code === option.code
                  return (
                    <button
                      key={option.code}
                      type="button"
                      className={'language-menu-item' + (isSelected ? ' is-selected' : '')}
                      role="menuitemradio"
                      disabled={savingLanguage}
                      aria-checked={isSelected}
                      onClick={() => selectLanguage(option)}
                    >
                      <img src={option.icon} alt="" />
                      <span>{option.label}</span>
                      {isSelected && <span className="language-menu-check"><MaterialIcon name="check" size={16} /></span>}
                    </button>
                  )
                })}
              </section>
            ))}
          </div>
        )}
      </div>
      <button type="button" className={'stat stat-fire' + (flameActive ? ' is-active' : '')}
        aria-haspopup="dialog" aria-label={`연속 학습 ${streakDays}일, 학습 기록 보기`}
        onClick={() => { setLanguageOpen(false); setCalendarOpen(true) }}>
        <img src={icon(flameActive ? 'fire-active' : 'fire')} alt="" />
        <b>{streakDays}일</b>
      </button>
      {calendarOpen && <StudyCalendarModal loggedIn={loggedIn} onClose={() => setCalendarOpen(false)} />}
    </div>
  )
})
