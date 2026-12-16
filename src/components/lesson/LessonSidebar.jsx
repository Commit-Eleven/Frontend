import { useId, useState } from 'react';
import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { CodeSample } from './questions/CodeSample.jsx';
import './LessonSidebar.css';

export function LessonSidebar({ lesson, challenge, language, codeMode = false, codeProblem, onStart }) {
  const contentId = useId();
  const [expanded, setExpanded] = useState(codeMode);
  const label = codeMode ? '코드 실습' : '이론';
  const title = codeMode ? codeProblem?.title || '코드 작성' : lesson.title;
  const instruction = codeMode ? codeProblem?.description || '문제에 맞는 코드를 작성하고 제출하세요.' : challenge.instruction;

  return (
    <aside className="lesson-info" data-expanded={expanded}>
      <button
        type="button"
        className="lesson-theory-toggle"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => setExpanded((value) => !value)}
      >
        <span>{label}</span>
        <strong>{title}</strong>
        <MaterialIcon name={expanded ? 'expand_less' : 'expand_more'} size={20} />
      </button>
      <div className="theory-content" id={contentId}>
        <div className="theory-heading"><span className="theory-label">{label}</span></div>
        <h2>{title}</h2>
        {!codeMode && <>
          <p>{challenge.theory}</p>
          {challenge.theoryGuide && <p>{challenge.theoryGuide}</p>}
          {challenge.example && <CodeSample code={challenge.example} language={language} />}
        </>}
        {(!codeMode || codeProblem) && (
          <section className="theory-practice">
            <h3>실습 목표</h3>
            <p className={codeMode ? 'code-problem-description' : undefined}>{instruction}</p>
          </section>
        )}
        {codeMode && challenge?.theory && (
          <details className="code-theory-reference">
            <summary>
              <MaterialIcon name="school" size={19} />
              <span>이론 보기</span>
              <MaterialIcon name="expand_more" className="code-theory-chevron" size={20} />
            </summary>
            <div className="code-theory-copy">
              <p>{challenge.theory}</p>
              {challenge.theoryGuide && <p>{challenge.theoryGuide}</p>}
            </div>
          </details>
        )}
      </div>
      {!codeMode && (
        <button type="button" className="lesson-theory-start" onClick={onStart}>문제 풀기</button>
      )}
    </aside>
  );
}
