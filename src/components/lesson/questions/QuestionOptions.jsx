import { MaterialIcon } from '../../common/MaterialIcon.jsx';
import './QuestionOptions.css';

/** 객관식 답안 목록을 일관된 선택 UI로 표시합니다. */
export function QuestionOptions({
  choices,
  selectedIndex,
  correctChoiceIndex = -1,
  showResult = false,
  isCorrect = false,
  onSelect,
  disabled = false,
}) {
  return (
    <div className="precheck-options" role="radiogroup" aria-label="답 선택">
      {choices.map((choice, index) => {
        const lines = String(choice).split(/\r\n?|\n/);
        const chosen = selectedIndex === index;
        const correct = showResult && (index === correctChoiceIndex || (isCorrect && chosen));
        const wrong = showResult && !isCorrect && chosen;

        return (
          <button
            type="button"
            role="radio"
            aria-checked={chosen}
            aria-label={lines.length > 1 ? `${index + 1}번, ${lines.join(', 줄 바꿈, ')}${correct ? ', 정답' : wrong ? ', 오답' : ''}` : undefined}
            key={`${index}:${choice}`}
            className={[
              'precheck-option',
              chosen && 'is-selected',
              correct && 'is-correct',
              wrong && 'is-wrong',
            ]
              .filter(Boolean)
              .join(' ')}
            onClick={() => onSelect(index)}
            disabled={disabled}
          >
            <span className="precheck-option-number">{index + 1}</span>
            <code>{lines.length === 1 ? choice : lines.map((line, lineIndex) => (
              <span className="precheck-option-line" key={lineIndex}>{line || '\u00a0'}</span>
            ))}</code>
            {correct && <MaterialIcon name="check" className="precheck-result-icon" label="정답" />}
            {wrong && <MaterialIcon name="close" className="precheck-result-icon" label="오답" />}
          </button>
        );
      })}
    </div>
  );
}
