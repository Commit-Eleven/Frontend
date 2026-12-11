import './ProblemFeedback.css';

function correctChoiceIndex(choices, answer, selected, correct) {
  if (correct && Number.isInteger(selected)) return selected;
  if (typeof answer === 'string') {
    const textIndex = choices.findIndex((choice) => String(choice).trim() === answer.trim());
    if (textIndex !== -1) return textIndex;
    if (!/^\d+$/.test(answer.trim())) return -1;
    return Number(answer);
  }
  return Number.isInteger(answer) ? answer : -1;
}

function feedbackDetail(type, problem, feedback, selected) {
  const { correct, answer } = feedback;
  let explanation = feedback.explanation;
  let answerLabel;

  if (type === 'mcq') {
    const choices = problem?.content?.choices ?? [];
    const index = correctChoiceIndex(choices, answer, selected, correct);
    if (index >= 0 && index < choices.length) {
      answerLabel = `${index + 1}번`;
      const prefix = `정답은 "${choices[index]}"예요.`;
      if (explanation?.startsWith(prefix)) explanation = explanation.slice(prefix.length).trimStart();
    }
  } else if (!correct && answer != null) {
    answerLabel = Array.isArray(answer) ? answer.join(', ') : String(answer);
  }

  return (
    <>
      {answerLabel && <p>정답: {answerLabel}</p>}
      {explanation && <p>{explanation}</p>}
      {!correct && <p>답을 고쳐 다시 풀어보세요.</p>}
    </>
  );
}

export function ProblemFeedback({ type, problem, feedback, selected }) {
  if (!feedback) return null;

  return (
    <div className={`precheck-feedback ${feedback.correct ? 'is-correct' : 'is-wrong'}`} role="status">
      <strong>{feedback.correct ? '정답이에요!' : '오답이에요.'}</strong>
      {feedbackDetail(type, problem, feedback, selected)}
    </div>
  );
}
