import { lazy, Suspense, useEffect, useState } from 'react';
import { useJourneyController } from '../hooks/useJourneyController.js';
import { Home } from '../components/home/Home.jsx';
import { SearchModal } from '../components/home/SearchModal.jsx';
import { SyllabusModal } from '../components/home/SyllabusModal.jsx';
import { useCodingLanguage } from '../hooks/useCodingLanguage.js';
import { journeyFor } from '../data/curricula.js';
import { getViewFromPath, homeItemFromPath } from './routes.js';
import { AuthErrorPage } from '../pages/AuthErrorPage.jsx';
import { AuthPage } from '../pages/AuthPage.jsx';
import { beginGoogleLogin } from '../api/auth.js';
import { logoutFromApp } from '../api/authSession.js';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton.jsx';
import { OnboardingModal } from '../components/onboarding/OnboardingModal.jsx';
import './App.css';

const Lesson = lazy(() =>
  import('../components/lesson/Lesson.jsx').then(({ Lesson: Screen }) => ({ default: Screen })),
);

export default function App() {
  const language = useCodingLanguage();
  const [activeHomeItem, setActiveHomeItemState] = useState(() => homeItemFromPath(window.location.pathname));
  const setActiveHomeItem = (item) => setActiveHomeItemState(item);
  const [currentUrl, setCurrentUrl] = useState(() => window.location.href);
  const { pathname, searchParams } = new URL(currentUrl);
  const view = getViewFromPath(pathname);

  useEffect(() => {
    const syncRoute = () => {
      setCurrentUrl(window.location.href);
      setActiveHomeItemState(homeItemFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', syncRoute);
    return () => window.removeEventListener('popstate', syncRoute);
  }, []);

  if (view === 'auth-error') return <AuthErrorPage reason={searchParams.get('reason')} />;
  if (view === 'auth') return <AuthPage />;

  return (
    <JourneyApp
      language={language}
      activeHomeItem={activeHomeItem}
      onHomeItemChange={setActiveHomeItem}
    />
  );
}

function JourneyApp({ language, activeHomeItem, onHomeItemChange }) {
  const [syllabusChapter, setSyllabusChapter] = useState(null);
  const journey = useJourneyController(language.code);
  useEffect(() => {
    document.title = 'Codegram';
  }, [journey.journey.title]);

  const goBack = () => {
    onHomeItemChange('학습');
    journey.goHome();
  };

  if (journey.view === 'loading') {
    return <LoadingSkeleton variant="lesson" label="학습 기록을 확인하는 중" />;
  }

  if (journey.view === 'progress-error') {
    return (
      <main className="lesson-loading">
        <div>
          <p role="alert">{journey.needsLogin ? '로그인이 필요해요.' : '학습 기록을 불러오지 못했어요.'}</p>
          {journey.needsLogin ? (
            <button type="button" onClick={() => beginGoogleLogin('quiz')}>Google로 로그인</button>
          ) : (
            <button type="button" onClick={journey.retryProgress}>다시 시도</button>
          )}
          <button type="button" onClick={goBack}>여정으로 돌아가기</button>
        </div>
      </main>
    );
  }

  const locked = journey.view === 'locked';
  const lessonJourney = journey.lessonId && !journey.journey.allNodes.some((node) => node.id === journey.lessonId)
    ? journeyFor(language.code)
    : journey.journey;

  return (
    <>
      {journey.view === 'home' ? (
        <Home
          language={language}
          activeItem={activeHomeItem}
          onActiveItemChange={onHomeItemChange}
          journey={journey.journey}
          savedLevel={journey.savedLevel}
          completed={journey.completed}
          active={journey.active}
          selectedId={journey.selectedId}
          onSelect={journey.setSelectedId}
          onOpen={journey.openLesson}
          onLogout={logoutFromApp}
          onSearch={() => journey.setSearchOpen(true)}
          onSyllabus={(index) => {
            setSyllabusChapter(Number.isInteger(index) ? index : journey.journey.chapterData.findIndex(
              (chapter) => chapter.rows.some((row) => row.main.id === journey.active),
            ));
            journey.setSyllabusOpen(true);
          }}
          jumpTo={journey.jumpTo}
        />
      ) : (
        <Suspense fallback={<LoadingSkeleton variant="lesson" label="문제 화면을 불러오는 중" />}>
          <Lesson
            key={language.code + '-' + journey.lessonId + '-' + journey.view}
            lessonId={journey.lessonId}
            language={language.code}
            journey={lessonJourney}
            locked={locked}
            onBack={locked ? goBack : journey.goHome}
            onSuccess={journey.completeLesson}
          />
        </Suspense>
      )}
      <OnboardingModal />
      {journey.searchOpen && (
        <SearchModal
          journey={journey.journey}
          onClose={() => journey.setSearchOpen(false)}
          onPick={journey.pickSearch}
        />
      )}
      {journey.syllabusOpen && (
        <SyllabusModal
          onClose={() => journey.setSyllabusOpen(false)}
          completedCount={journey.completed.length}
          currentChapter={syllabusChapter}
          journey={journey.journey}
          onJump={(index) => {
            journey.setSyllabusOpen(false);
            onHomeItemChange('학습');
            journey.setSelectedId(null);
            journey.setJumpTo({ chapter: index });
          }}
        />
      )}
    </>
  );
}
