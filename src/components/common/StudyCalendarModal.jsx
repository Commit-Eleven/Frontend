import { useEffect, useRef, useState } from 'react';
import { fetchMySubmissions } from '../../api/learning.js';
import { formatDate } from '../../lib/formatDate.js';
import { localDateKey } from '../../lib/studyActivity.js';
import { BounceLoader } from './BounceLoader.jsx';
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
  const [selectedDate, setSelectedDate] = useState(today);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [history, setHistory] = useState({ items: [], cursor: undefined, oldestDay: '' });
  const [error, setError] = useState(false);
  const seenCursors = useRef(new Set());
  const firstDay = localDateKey(month);
  const todayKey = localDateKey(today);
  const selectedKey = localDateKey(selectedDate);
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
        setHistory((current) => ({
          items: [...current.items, ...page.items],
          cursor: seenCursors.current.has(page.nextCursor) ? null : page.nextCursor,
          oldestDay: pageOldest && (!current.oldestDay || pageOldest < current.oldestDay)
            ? pageOldest : current.oldestDay,
        }));
      })
      .catch(() => { if (!signal.aborted) setError(true); });
    return () => controller.abort();
  }, [cursor, error, needsHistory]);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const dayCount = new Date(year, monthIndex + 1, 0).getDate();
  const currentMonth = year === today.getFullYear() && monthIndex === today.getMonth();
  const solvedDays = new Set(history.items.filter((item) => item.isCorrect).map(submissionDay));
  const dayItems = history.items.filter((item) => submissionDay(item) === selectedKey);

  function moveMonth(offset) {
    const next = new Date(year, monthIndex + offset, 1);
    setMonth(next);
    setSelectedDate(offset > 0 && next.getMonth() === today.getMonth() &&
      next.getFullYear() === today.getFullYear() ? today : next);
    setError(false);
  }

  return (
    <StandardModal title="학습 기록" className="study-calendar-modal" onClose={onClose}>
      <div className="study-calendar-heading">
        <button type="button" aria-label="이전 달" onClick={() => moveMonth(-1)}>
          <MaterialIcon name="chevron_left" size={22} />
        </button>
        <strong aria-live="polite">{year}년 {monthIndex + 1}월</strong>
        <button type="button" aria-label="다음 달" disabled={currentMonth} onClick={() => moveMonth(1)}>
          <MaterialIcon name="chevron_right" size={22} />
        </button>
      </div>
      <div className="study-calendar-grid" role="group" aria-label="날짜 선택">
        {weekdays.map((weekday) => <span className="study-calendar-weekday" key={weekday}>{weekday}</span>)}
        {Array.from({ length: month.getDay() }, (_, index) => <span key={`blank-${index}`} aria-hidden="true" />)}
        {Array.from({ length: dayCount }, (_, index) => {
          const date = new Date(year, monthIndex, index + 1);
          const key = localDateKey(date);
          const solved = solvedDays.has(key);
          return (
            <button type="button" key={key} disabled={key > todayKey}
              aria-label={formatDate(date) + (solved ? ' 문제 풀이 완료' : '')}
              aria-current={key === todayKey ? 'date' : undefined}
              aria-pressed={key === selectedKey}
              className={solved ? 'is-solved' : undefined}
              onClick={() => setSelectedDate(date)}>
              {index + 1}
            </button>
          );
        })}
      </div>
      <p className="study-calendar-legend"><span aria-hidden="true" />정답을 맞힌 날</p>
      <section className="study-calendar-day">
        <h3>{formatDate(selectedDate)}</h3>
        {!loggedIn ? <p>로그인하면 학습 기록을 볼 수 있어요.</p>
          : error ? <p role="alert">기록을 불러오지 못했어요. <button type="button" onClick={() => setError(false)}>다시 시도하기</button></p>
          : needsHistory ? <p role="status"><BounceLoader label="학습 기록을 불러오는 중…" /></p>
          : !dayItems.length ? <p>이날 제출한 답안이 없어요.</p> : null}
        {dayItems.length > 0 && (
          <ul>
            {dayItems.map((item, index) => (
              <li key={item.id ?? index}>
                <span>{item.title || item.problemId || '문제'}</span>
                <small className={item.isCorrect ? 'is-correct' : undefined}>{item.isCorrect ? '정답' : '오답'}</small>
              </li>
            ))}
          </ul>
        )}
      </section>
    </StandardModal>
  );
}
