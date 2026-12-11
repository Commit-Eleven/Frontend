import { useMemo, useState } from 'react';
import './ParsonsQuestion.css';

/** 문제를 열 때마다 블록 표시 순서를 무작위로 섞습니다. */
function shuffledIndexes(fragments) {
  const indexes = fragments.map((_, index) => index);
  if (indexes.length < 2) return indexes;
  let attempts = 0;
  do {
    for (let i = indexes.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [indexes[i], indexes[j]] = [indexes[j], indexes[i]];
    }
    attempts += 1;
  } while (attempts < 10 && indexes.every((value, index) => value === index));
  return indexes;
}

function isInlineParsons(fragments) {
  if (!Array.isArray(fragments) || fragments.length === 0) return false;
  if (fragments.some((item) => /\n|^\s+|:\s*$/.test(String(item)))) return false;
  const texts = fragments.map((item) => String(item).trim());
  // ( ) ; . 처럼 기호만 있는 조각이 있으면 한 줄을 쪼갠 문제로 봅니다.
  if (texts.some((item) => /^[().,;:[\]'"=+\-*/<>!?]+$/.test(item))) return true;
  const lineLike = texts.filter((item) => /[;{}]$/.test(item) || /^<.*>$/.test(item));
  return fragments.length <= 6 && lineLike.length <= 1;
}

export function ParsonsQuestion({ problem, order, onChange, disabled }) {
  const [draggedFragment, setDraggedFragment] = useState(null);
  const [selectedFragment, setSelectedFragment] = useState(null);
  const fragments = problem.content.fragments;
  const bankOrder = useMemo(() => shuffledIndexes(fragments), [problem.id, fragments]);

  const placeFragment = (fragmentIndex, targetSlot) => {
    if (disabled || !Number.isInteger(fragmentIndex)) return;
    const next = [...order];
    const sourceSlot = next.indexOf(fragmentIndex);
    if (sourceSlot === targetSlot) return;
    const displacedFragment = next[targetSlot];
    if (sourceSlot !== -1) next[sourceSlot] = displacedFragment ?? null;
    next[targetSlot] = fragmentIndex;
    onChange(next);
    setSelectedFragment(null);
  };

  const handleDrop = (event, targetSlot) => {
    event.preventDefault();
    const data = event.dataTransfer.getData('text/plain');
    const fragmentIndex = data === '' ? draggedFragment : Number(data);
    placeFragment(fragmentIndex, targetSlot);
    setDraggedFragment(null);
  };

  const handleDropBackToBank = (event) => {
    event.preventDefault();
    const data = event.dataTransfer.getData('text/plain');
    const fragmentIndex = data === '' ? draggedFragment : Number(data);
    const sourceSlot = order.indexOf(fragmentIndex);
    if (!disabled && sourceSlot !== -1)
      onChange(order.map((item, index) => (index === sourceSlot ? null : item)));
    setDraggedFragment(null);
  };

  const addNext = (fragmentIndex) => {
    const emptySlot = order.indexOf(null);
    if (emptySlot !== -1) placeFragment(fragmentIndex, emptySlot);
  };

  return (
    <div className="practice-parsons">
      <p className="practice-parsons-instruction">
        코드 블록을 드래그하거나 눌러 빈칸에 배치하세요.
      </p>
      <ol
        className={`practice-parsons-slots${isInlineParsons(fragments) ? ' is-inline' : ''}`}
        aria-label="코드 블록을 놓을 순서">
        {order.map((fragmentIndex, position) => (
          <li key={position}>
            <button
              type="button"
              className={
                'practice-parsons-slot' +
                (fragmentIndex !== null ? ' is-filled' : '') +
                (draggedFragment === fragmentIndex ? ' is-dragging' : '')
              }
              aria-label={`${position + 1}번 위치${fragmentIndex === null ? ', 비어 있음' : `, ${fragments[fragmentIndex]}. 클릭하여 비우기`}`}
              disabled={disabled}
              draggable={fragmentIndex !== null && !disabled}
              data-slot-index={position}
              onClick={() => {
                if (selectedFragment !== null) {
                  placeFragment(selectedFragment, position);
                  return;
                }
                if (fragmentIndex !== null) {
                  setSelectedFragment(null);
                  onChange(order.map((item, index) => (index === position ? null : item)));
                }
              }}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', String(fragmentIndex));
                setDraggedFragment(fragmentIndex);
              }}
              onDragEnd={() => setDraggedFragment(null)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => handleDrop(event, position)}
            >
              {!isInlineParsons(fragments) && (
                <span className="practice-line-number" aria-hidden="true">
                  {position + 1}
                </span>
              )}
              {fragmentIndex === null ? (
                <span>{isInlineParsons(fragments) ? '여기에' : '여기에 놓아 주세요'}</span>
              ) : (
                <code>{fragments[fragmentIndex]}</code>
              )}
            </button>
          </li>
        ))}
      </ol>
      <div
        className={
          'practice-parsons-bank' +
          (Number.isInteger(draggedFragment) && order.includes(draggedFragment)
            ? ' is-drop-target'
            : '')
        }
        onDragOver={(event) => {
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
        }}
        onDrop={handleDropBackToBank}
      >
        <strong>코드 블록</strong>
        <div className="practice-parsons-blocks" aria-label="사용할 코드 블록">
          {bankOrder.map((fragmentIndex) =>
            order.includes(fragmentIndex) ? null : (
              <button
                type="button"
                key={fragmentIndex}
                className={`practice-parsons-block${draggedFragment === fragmentIndex ? ' is-dragging' : ''}`}
                data-fragment-index={fragmentIndex}
                disabled={disabled}
                draggable={!disabled}
                aria-pressed={selectedFragment === fragmentIndex}
                onClick={() => {
                  if (disabled) return;
                  const emptySlot = order.indexOf(null);
                  if (emptySlot !== -1) {
                    addNext(fragmentIndex);
                  } else {
                    setSelectedFragment((current) => current === fragmentIndex ? null : fragmentIndex);
                  }
                }}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = 'move';
                  event.dataTransfer.setData('text/plain', String(fragmentIndex));
                  setDraggedFragment(fragmentIndex);
                }}
                onDragEnd={() => setDraggedFragment(null)}
              >
                <code>{fragments[fragmentIndex]}</code>
              </button>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
