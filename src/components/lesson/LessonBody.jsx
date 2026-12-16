import { useEffect, useRef, useState } from 'react';
import { PanelResizeHandle } from './PanelResizeHandle.jsx';
import './Lesson.css';

export function LessonBody({ sidebar, showTheoryIntro = false, children }) {
  const lessonBodyRef = useRef(null);
  const [lessonBodyWidth, setLessonBodyWidth] = useState(() => window.innerWidth - 49);
  const [theoryWidth, setTheoryWidth] = useState(() => window.innerWidth <= 980 ? 300 : 400);
  const [isResizingTheory, setIsResizingTheory] = useState(false);

  useEffect(() => {
    const element = lessonBodyRef.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(([entry]) => setLessonBodyWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const narrowLayout = lessonBodyWidth <= 980;
  const theoryMinWidth = narrowLayout ? 220 : 260;
  const workspaceMinWidth = narrowLayout ? 420 : 620;
  const theoryMaxWidth = Math.max(
    theoryMinWidth,
    Math.min(narrowLayout ? 400 : 520, lessonBodyWidth - workspaceMinWidth - 10),
  );

  const boundedTheoryWidth = Math.max(theoryMinWidth, Math.min(theoryMaxWidth, theoryWidth));
  const resizeTheory = (width) =>
    setTheoryWidth(Math.max(theoryMinWidth, Math.min(theoryMaxWidth, width)));
  const theoryWidthFromPointer = (clientX) => {
    const bounds = lessonBodyRef.current?.getBoundingClientRect();
    return bounds ? clientX - bounds.left - 5 : boundedTheoryWidth;
  };

  return (
    <div
      className={`lesson-body${showTheoryIntro ? ' show-theory-intro' : ''}${isResizingTheory ? ' is-resizing' : ''}`}
      ref={lessonBodyRef}
      style={{
        '--theory-width': `${boundedTheoryWidth}px`,
        '--theory-min-width': `${theoryMinWidth}px`,
        '--theory-max-width': `${theoryMaxWidth}px`,
      }}
    >
      {sidebar}
      <PanelResizeHandle
        className="lesson-theory-resizer"
        label="이론 패널 너비 조절"
        value={boundedTheoryWidth}
        min={theoryMinWidth}
        max={theoryMaxWidth}
        onResize={resizeTheory}
        getPointerValue={theoryWidthFromPointer}
        onDragChange={setIsResizingTheory}
      />
      {children}
    </div>
  );
}
