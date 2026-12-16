import { useEffect, useRef, useState } from 'react';
import { fetchMySubmissions } from '../../api/learning.js';
import { icon } from '../../lib/assets.js';
import { formatDate } from '../../lib/formatDate.js';
import { localDateKey } from '../../lib/studyActivity.js';
import { LoadingSkeleton } from './LoadingSkeleton.jsx';
import { MaterialIcon } from './MaterialIcon.jsx';
import { StandardModal } from './StandardModal.jsx';
import './StudyCalendarModal.css';

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

function submissionDay(item) {
  if (!item.createdAt) return '';
  const date = new Date(item.createdAt);
  return Number.isNaN(date.getTime()) ? '' : localDateKey(date);
}

export function StudyCalendarModal({ loggedIn, onClose }) {
  const [today] = useState(() => new Date());
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(today);
  const [history, setHistory] = useState({ solvedByDay: new Map(), cursor: undefined, oldestDay: '' });
  const [error, setError] = useState(false);
  const seenCursors = useRef(new Set());
  const firstDay = localDateKey(month);
  const todayKey = localDateKey(today);
  const { cursor, oldestDay } = history;
  const needsHistory = loggedIn && cursor !== null && (!oldestDay || oldestDay >= firstDay);

  useEffect(() => {
    if (!needsHistory || error) return undefined;
    const controller = new AbortController();
    const { signal } = controller;
    fetchMySubmissions({ cursor, limit: 20 }, { signal })
      .then((page) => {
        if (signal.aborted) return;
        const days = page.items.map(submissionDay).filter(Boolean).sort();
        const pageOldest = days[0];
        seenCursors.current.add(cursor);
        const nextCursor = seenCursors.current.has(page.nextCursor) ? null : page.nextCursor;
        setHistory((current) => {
          const solvedByDay = new Map(current.solvedByDay);
          for (const item of page.items) {
            if (!item.isCorrect) continue;
            const day = submissionDay(item);
            const problem = item.problemId ?? item.title ?? item.id;
            if (!day || problem == null) continue;
            solvedByDay.set(day, new Set(solvedByDay.get(day)).add(problem));
          }
          return {
            solvedByDay,
            cursor: nextCursor,
            oldestDay: pageOldest && (!current.oldestDay || pageOldest < current.oldestDay)
              ? pageOldest : current.oldestDay,
          };
        });
      })
      .catch(() => { if (!signal.aborted) setError(true); });
    return () => controller.abort();
  }, [cursor, error, needsHistory]);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const dayCount = new Date(year, monthIndex + 1, 0).getDate();
  const currentMonth = year === today.getFullYear() && monthIndex === today.getMonth();
  const selectedKey = selectedDate ? localDateKey(selectedDate) : null;
  const solvedCount = history.solvedByDay.get(selectedKey)?.size ?? 0;

  function moveMonth(offset) {
    setMonth(new Date(year, monthIndex + offset, 1));
    setSelectedDate(null);
    setError(false);
  }

  return (
    <StandardModal title="출석 기록" className="study-calendar-modal" onClose={onClose}>
      <div className="study-calendar-heading">
        <button type="button" aria-label="이전 달" onClick={() => moveMonth(-1)}>
          <MaterialIcon name="chevron_left" size={22} />
        </button>
        <strong aria-live="polite">{year}년 {monthIndex + 1}월</strong>
        <button type="button" aria-label="다음 달" disabled={currentMonth} onClick={() => moveMonth(1)}>
          <MaterialIcon name="chevron_right" size={22} />
        </button>
      </div>
      <div className="study-calendar-grid" role="group" aria-label="월별 출석일">
        {weekdays.map((weekday) => <span className="study-calendar-weekday" key={weekday}>{weekday}</span>)}
        {Array.from({ length: month.getDay() }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
        {Array.from({ length: dayCount }, (_, index) => {
          const date = new Date(year, monthIndex, index + 1);
          const key = localDateKey(date);
          const count = history.solvedByDay.get(key)?.size ?? 0;
          const current = key === todayKey ? 'date' : undefined;
          return count > 0 ? (
            <button type="button" key={key} className="study-calendar-date"
              aria-label={`${formatDate(date)} ${count}문제 풀이`}
              aria-current={current} aria-pressed={key === selectedKey}
              onClick={() => setSelectedDate(date)}>
              <span>{index + 1}</span>
              <img className="study-calendar-fire" src={icon('fire-active')} alt="" />
            </button>
          ) : (
            <span key={key} className={`study-calendar-date${key > todayKey ? ' is-future' : ''}`}
              aria-current={current}>
              <span aria-hidden="true">{index + 1}</span>
              <span className="study-calendar-sr-only">{formatDate(date)}</span>
            </span>
          );
        })}
      </div>
      {!loggedIn ? <p className="study-calendar-status">로그인하면 출석 기록을 볼 수 있어요.</p>
        : error ? <p className="study-calendar-status" role="alert">출석 기록을 불러오지 못했어요. <button type="button" onClick={() => setError(false)}>다시 시도하기</button></p>
        : (selectedDate || needsHistory) && (
          <div className="study-calendar-count">
            {selectedDate && <span>{formatDate(selectedDate)}</span>}
            {needsHistory
              ? <LoadingSkeleton variant="stat-value" label="출석 기록을 불러오는 중" />
              : <strong role="status">{solvedCount.toLocaleString('ko-KR')}문제 풀이</strong>}
          </div>
        )}
    </StandardModal>
  );
}
