export function LessonProgress({ current, total }) {
  return (
    <div className="practice-progress-track" role="progressbar" aria-label="레슨 진행"
      aria-valuemin={1} aria-valuemax={total} aria-valuenow={current} aria-valuetext={`${current} / ${total}`}>
      <div className="practice-progress-fill" style={{ width: `${current / total * 100}%` }}>
        {current}/{total}
      </div>
    </div>
  );
}
