import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { StandardModal } from '../common/StandardModal.jsx';
import './SyllabusModal.css';

export function SyllabusModal({ journey, onClose, onJump, completedCount, currentChapter }) {
  const { chapterData } = journey;

  return (
    <StandardModal title={journey.title} className="syllabus-modal" onClose={onClose}>
        <div className="syllabus-heading">
          <div>
            <small>{chapterData[0]?.sectionTitle ? `섹션 1 · ${chapterData[0].sectionTitle}` : '섹션 1'}</small>
            <p>각 단계를 따라가며 핵심 개념을 배우고 직접 코드를 작성해 보세요.</p>
          </div>
        </div>
        <div className="syllabus-progress">
          <span>{completedCount}/{journey.allMainLessons.length} 레슨 완료</span>
          <div>
            <i
              style={{
                width:
                  Math.min(100, (completedCount / Math.max(1, journey.allMainLessons.length)) * 100) +
                  '%',
              }}
            />
          </div>
        </div>
        <div className="syllabus-list">
          {chapterData.map((chapter, index) => (
            <button key={chapter.title + index} aria-current={index === currentChapter ? 'step' : undefined} onClick={() => onJump(index)}>
              <span className="syllabus-number">{index + 1}</span>
              <span>
                <b>{chapter.title}</b>
                <small>
                  {chapter.section ? `섹션 ${chapter.section} · ${chapter.sectionTitle} · ` : ''}
                  {chapter.rows.length}개 레슨
                </small>
              </span>
              <MaterialIcon name="chevron_right" size={20} />
            </button>
          ))}
        </div>
    </StandardModal>
  );
}
