import { CodeSample } from './CodeSample.jsx';
import './FillBlankQuestion.css';

export function FillBlankQuestion({ problem, language, values, onChange, disabled }) {
  function renderBlank(no) {
    const hint = problem.content.blanks.find((item) => item.no === no)?.hint;
    const value = values[no] ?? '';
    const length = [...(value || hint || '')].reduce((width, char) => width + (char.codePointAt(0) > 127 ? 2 : 1), 0);

    return (
      <input
        aria-label={`${no}번 빈칸${hint ? `, ${hint}` : ''}`}
        value={value}
        onChange={(event) => onChange({ ...values, [no]: event.target.value })}
        disabled={disabled}
        placeholder={hint || undefined}
        autoComplete="off"
        spellCheck={false}
        style={{ width: `${Math.max(8, length + 1)}ch` }}
      />
    );
  }

  return (
    <>
      <CodeSample code={problem.content.template} language={language} renderBlank={renderBlank} />
      <p className="practice-help">{problem.hint || '각 빈칸에 들어갈 코드를 입력하세요.'}</p>
    </>
  );
}
