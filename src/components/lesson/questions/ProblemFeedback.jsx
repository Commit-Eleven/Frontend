import './ProblemFeedback.css';

function feedbackDetail(feedback) {
  if (feedback.correct) return feedback.explanation ? <p>{feedback.explanation}</p> : null;
  return <>{feedback.answer != null && <p>정답: {Array.isArray(feedback.answer) ? feedback.answer.join(', ') : String(feedback.answer)}</p>}{feedback.explanation && <p>{feedback.explanation}</p>}<p>답을 고쳐 다시 풀어보세요.</p></>;
}

export function ProblemFeedback({ feedback }) {
  if (!feedback) return null;

  return (
    <div className={`precheck-feedback ${feedback.correct ? 'is-correct' : 'is-wrong'}`} role="status">
      <strong>{feedback.correct ? '정답이에요!' : '오답이에요.'}</strong>
      {feedbackDetail(feedback)}
    </div>
  );
}
