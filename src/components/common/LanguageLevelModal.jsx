import { useId } from 'react'
import { MaterialIcon } from './MaterialIcon.jsx'
import { StandardModal } from './StandardModal.jsx'
import { BounceLoader } from './BounceLoader.jsx'
import { studyLevels } from '../../lib/studyLevel.js'
import './LanguageLevelModal.css'

export function LanguageLevelModal({ languageLabel, description, selectedLevel, onSelectLevel, onSubmit, onClose, saving = false, error = '' }) {
  const descriptionId = useId()

  return (
    <StandardModal
      title={`${languageLabel} 학습 수준 설정`}
      className="language-level-modal"
      descriptionId={descriptionId}
      onClose={onClose}
      closeDisabled={saving}
    >
      <form onSubmit={(event) => { event.preventDefault(); onSubmit() }}>
        <p id={descriptionId} className="language-level-modal-copy">
          {description || `${languageLabel}의 학습 수준을 선택해 주세요. 선택한 수준으로 저장합니다.`}
        </p>
        <div className="language-level-modal-options" role="group" aria-label={`${languageLabel} 학습 수준`}>
          {studyLevels.map((option) => {
            const selected = selectedLevel === option.code
            return (
              <button
                type="button"
                key={option.code}
                className={'settings-language-option language-level-option' + (selected ? ' is-selected' : '')}
                aria-pressed={selected}
                disabled={saving}
                onClick={() => onSelectLevel(option.code)}
              >
                <span><strong>{option.label}</strong><small>{option.description}</small></span>
                {selected && <MaterialIcon name="check" size={18} />}
              </button>
            )
          })}
        </div>
        {error && <p className="language-level-modal-error" role="alert">{error}</p>}
        <div className="standard-modal-actions language-level-modal-actions">
          <button type="submit" className="standard-modal-primary" disabled={!selectedLevel || saving}>
            {saving ? <BounceLoader label="저장 중…" /> : '저장하기'}
          </button>
          <button type="button" className="standard-modal-secondary" onClick={onClose} disabled={saving}>취소</button>
        </div>
      </form>
    </StandardModal>
  )
}
