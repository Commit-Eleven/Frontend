import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDashboardSummary } from '../../hooks/useDashboardSummary.js';
import { authorizationHeaders } from '../../api/auth.js';
import { updateLanguageLevel } from '../../api/learning.js';
import { useToast } from '../common/ToastContext.js';
import { LanguageLevelModal } from '../common/LanguageLevelModal.jsx';
import { hasSavedStudyLevel, readStudyLevel, saveStudyLevel } from '../../lib/studyLevel.js';
import { Stats } from '../common/Stats.jsx';
import { Sidebar } from './Sidebar.jsx';
import { MobileNav } from './MobileNav.jsx';
import { RightRail } from './RightRail.jsx';
import { MapChapter } from './JourneyMap.jsx';
import { WrongNotes } from './WrongNotes.jsx';
import { FriendsPage } from '../dashboard/FriendsPage.jsx';
import { ProfilePage } from '../dashboard/ProfilePage.jsx';
import { SettingsPage } from '../dashboard/SettingsPage.jsx';
import { HelpPage } from '../dashboard/HelpPage.jsx';
import { NotificationsPage } from '../dashboard/NotificationsPage.jsx';
import { RankingPage } from '../dashboard/RankingPage.jsx';
import { Groups } from '../groups/Groups.jsx';
import { pathForHomeItem } from '../../app/routes.js';
import './Home.css';

export function Home(props) {
  const { language, activeItem, onActiveItemChange, onSelect, onLogout } = props;
  const summary = useDashboardSummary();
  const notify = useToast();
  const loggedIn = Boolean(authorizationHeaders().Authorization);
  const [transitionStage, setTransitionStage] = useState('entering');
  const [levelModalOpen, setLevelModalOpen] = useState(false);
  const [selectedLevel, setSelectedLevel] = useState('');
  const [savingLevel, setSavingLevel] = useState(false);
  const [levelError, setLevelError] = useState('');
  const levelRequest = useRef(false);
  const transitionTimer = useRef(null);
  const navigate = useCallback((label) => {
    window.clearTimeout(transitionTimer.current);
    const nextPath = pathForHomeItem(label, language.code);
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    if (label === activeItem || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTransitionStage('idle');
      onActiveItemChange(label);
      onSelect(null);
      return;
    }

    setTransitionStage('leaving');
    transitionTimer.current = window.setTimeout(() => {
      onActiveItemChange(label);
      onSelect(null);
      setTransitionStage('entering');
      transitionTimer.current = window.setTimeout(() => setTransitionStage('idle'), 200);
    }, 100);
  }, [activeItem, language.code, onActiveItemChange, onSelect]);

  const openLevelModal = useCallback(() => {
    setSelectedLevel(hasSavedStudyLevel(language.code) ? readStudyLevel(language.code) : '');
    setLevelError('');
    setLevelModalOpen(true);
  }, [language.code]);

  const openLearning = useCallback(() => {
    if (levelRequest.current) return;
    navigate('학습');
    openLevelModal();
  }, [navigate, openLevelModal]);

  const closeLevelModal = () => {
    setLevelModalOpen(false);
    setSelectedLevel('');
    setLevelError('');
  };

  const saveSelectedLevel = async () => {
    if (!selectedLevel || levelRequest.current) return;
    levelRequest.current = true;
    setSavingLevel(true);
    try {
      if (loggedIn) await updateLanguageLevel(language.code, selectedLevel);
      saveStudyLevel(selectedLevel, language.code);
      closeLevelModal();
      notify('학습 수준을 저장했어요.', { tone: 'success' });
    } catch (requestError) {
      const message = requestError.status === 401
        ? '로그인 세션이 만료됐어요. 다시 로그인해 주세요.'
        : requestError.message || '학습 수준을 저장하지 못했어요. 다시 시도해 주세요.';
      setLevelError(message);
      notify(message, { tone: 'error' });
    } finally {
      levelRequest.current = false;
      setSavingLevel(false);
    }
  };

  useEffect(() => {
    transitionTimer.current = window.setTimeout(() => setTransitionStage('idle'), 200);
    return () => window.clearTimeout(transitionTimer.current);
  }, []);

  return (
    <div className={'home-layout' + (activeItem === '그룹' ? ' groups-page' : '')}>
      <Sidebar activeItem={activeItem} onNavigate={navigate} onLearningSelect={openLearning} onLogout={onLogout} homePath={`/journeys/${language.code}/fundamentals`} />
      <HomeContent key={activeItem === '학습' ? language.code : 'dashboard'} {...props} onNavigate={navigate} transitionStage={transitionStage} />
      <RightRail onNavigate={navigate} summary={summary} journey={props.journey} completed={props.completed} active={props.active} onSyllabus={props.onSyllabus} />
      <div className="mobile-stats">
        <Stats compact streakDays={summary.home?.stats.streakDays ?? 0} />
      </div>
      <MobileNav activeItem={activeItem} onNavigate={navigate} onLearningSelect={openLearning} onLogout={onLogout} />
      {levelModalOpen && (
        <LanguageLevelModal
          languageLabel={language.label}
          selectedLevel={selectedLevel}
          onSelectLevel={(code) => { setSelectedLevel(code); setLevelError('') }}
          onSubmit={saveSelectedLevel}
          onClose={closeLevelModal}
          saving={savingLevel}
          error={levelError}
        />
      )}
    </div>
  );
}

function HomeContent({
  language,
  activeItem,
  onNavigate,
  journey,
  completed,
  active,
  selectedId,
  onSelect,
  onOpen,
  onLogout,
  onSearch,
  onSyllabus,
  jumpTo,
  transitionStage,
}) {
  const { chapterData } = journey;
  const centerRef = useRef(null);
  const activeRef = useRef(null);
  const sectionScrollTimer = useRef(null);
  const pendingSection = useRef(null);
  const [visibleChapter, setVisibleChapter] = useState(0);
  // 등급을 낮추면 이전에 보던 챕터가 새 목록에 없을 수 있습니다.
  const currentChapterIndex = chapterData[visibleChapter]
    ? visibleChapter
    : Math.max(0, chapterData.findIndex((chapter) => chapter.rows.some((row) => row.main.id === active)));
  const currentChapter = chapterData[currentChapterIndex];
  const currentSection = currentChapter?.section ?? 1;
  useEffect(() => {
    if (!selectedId) return;

    const dismissPopover = (event) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest('.node-popover, .hex-node')) return;
      onSelect(null);
    };
    const dismissOnEscape = (event) => {
      if (event.key === 'Escape') onSelect(null);
    };

    document.addEventListener('pointerdown', dismissPopover);
    document.addEventListener('keydown', dismissOnEscape);
    return () => {
      document.removeEventListener('pointerdown', dismissPopover);
      document.removeEventListener('keydown', dismissOnEscape);
    };
  }, [selectedId, onSelect]);

  useEffect(() => {
    if (activeItem !== '학습') {
      centerRef.current?.scrollTo(0, 0);
      return;
    }
    if (jumpTo && chapterData[jumpTo.chapter]) return;
    const timer = requestAnimationFrame(() => {
      const scroller = centerRef.current;
      if (!scroller) return;

      // 첫 챕터에서는 진행 중인 레슨과 상관없이 지도 맨 위를 보여줍니다.
      const inFirstChapter = chapterData[0]?.rows.some(
        ({ main, side }) => main.id === active || side?.id === active,
      );
      if (inFirstChapter) {
        scroller.scrollTop = 0;
        return;
      }

      if (!activeRef.current) return;
      const nodeTop = activeRef.current.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      scroller.scrollTop += nodeTop - 315;
    });
    return () => cancelAnimationFrame(timer);
  }, [active, activeItem, chapterData, jumpTo]);
  useEffect(() => {
    if (!jumpTo || activeItem !== '학습') return;
    const target = document.getElementById('chapter-' + jumpTo.chapter);
    if (!target || !centerRef.current) return;
    pendingSection.current = jumpTo.chapter;
    window.clearTimeout(sectionScrollTimer.current);
    centerRef.current.scrollTo({ top: target.offsetTop - 150, behavior: 'smooth' });
    setVisibleChapter(jumpTo.chapter);
    sectionScrollTimer.current = window.setTimeout(() => {
      setVisibleChapter(jumpTo.chapter);
      pendingSection.current = null;
    }, 700);
  }, [activeItem, jumpTo]);
  const handleScroll = () => {
    if (!centerRef.current) return;
    if (pendingSection.current !== null) return;
    const rect = centerRef.current.getBoundingClientRect();
    let found = 0;
    chapterData.forEach((_, index) => {
      const target = document.getElementById('chapter-' + index);
      if (target && target.getBoundingClientRect().top - rect.top < 230) found = index;
    });
    setVisibleChapter(found);
  };
  useEffect(() => () => window.clearTimeout(sectionScrollTimer.current), []);
  return (
    <main className="center-pane" ref={centerRef} onScroll={activeItem === '학습' ? handleScroll : undefined}>
      <div
        className={`center-content${transitionStage === 'leaving' ? ' is-leaving' : transitionStage === 'entering' ? ' is-entering' : ''}`}
        inert={transitionStage === 'leaving'}
      >
        {activeItem === '그룹' ? (
          <Groups scrollRef={centerRef} />
        ) : activeItem === '오답 노트' ? (
          <WrongNotes language={language} />
        ) : activeItem === '친구' ? (
          <FriendsPage />
        ) : activeItem === '프로필' ? (
          <ProfilePage languageCode={language.code} onNavigate={onNavigate} journey={journey} completed={completed} />
        ) : activeItem === '설정' ? (
          <SettingsPage language={language} onNavigate={onNavigate} onLogout={onLogout} />
        ) : activeItem === '도움말' ? (
          <HelpPage />
        ) : activeItem === '랭킹' ? (
          <RankingPage />
        ) : activeItem === '알림' ? (
          <NotificationsPage onNavigate={onNavigate} />
        ) : (
          <>
            <div className="floating-course-card">
              <div>
                <button className="course-link" onClick={() => onSyllabus(currentChapterIndex)}>
                  강의 계획
                </button>
                <span className="course-breadcrumb">
                  <MaterialIcon name="chevron_right" size={14} /> 섹션 {currentSection} · 챕터 {currentChapter?.sectionChapter ?? currentChapterIndex + 1}
                </span>
                <h1>{currentChapter?.title ?? journey.title}</h1>
              </div>
              <button type="button" className="course-search" onClick={onSearch} aria-label="강의 검색" title="강의 검색 (⌘K / Ctrl+K)">
                <MaterialIcon name="search" size={18} />
              </button>
            </div>
            {chapterData.map((chapter, index) => (
              <MapChapter
                key={chapter.title + index}
                chapter={chapter}
                chapterIndex={index}
                completed={completed}
                active={active}
                selectedId={selectedId}
                onSelect={onSelect}
                onOpen={onOpen}
                activeRef={activeRef}
              />
            ))}
            {journey.hiddenSections > 0 && (
              <div className="next-section">
                <small>잠긴 섹션 {journey.hiddenSections}개</small>
                <h2>이 섹션을 모두 풀면 열려요</h2>
                <p>위 레슨을 끝까지 풀면 다음 섹션으로 넘어가요.</p>
                <span>설정에서 등급을 올려도 열 수 있어요</span>
              </div>
            )}
            {journey.nextSectionTitle && (
              <div className="next-section">
                <small>다음 섹션 {(chapterData[chapterData.length - 1].section ?? 1) + 1}</small>
                <h2>{journey.nextSectionTitle}</h2>
                <p>{language.description}</p>
                <span>다음 과정</span>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
