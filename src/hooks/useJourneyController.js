import { useEffect, useMemo, useState } from 'react';
import { journeyFor } from '../data/curricula.js';
import { statusFor } from '../data/journey.js';
import { readSaved, saveProgress } from '../lib/progress.js';
import { authorizationHeaders } from '../api/auth.js';
import { completeLesson as saveLessonCompletion, fetchCompletedLessons, fetchLanguageLevel } from '../api/learning.js';
import { readStudyLevel, studyLevelChangeEvent } from '../lib/studyLevel.js';

function journeyPath(language) {
  return `/journeys/${language}/fundamentals`;
}

function lessonFromPath(language) {
  const prefix = journeyPath(language) + '/';
  if (!location.pathname.startsWith(prefix)) return null;
  const id = location.pathname.slice(prefix.length);
  return id && journeyFor(language).allNodes.some((node) => node.id === id) ? id : null;
}

function initialSession(language, loggedIn) {
  return loggedIn
    ? { language, completed: [], status: 'loading' }
    : { language, ...readSaved(language), status: 'ready' };
}

export function useJourneyController(language) {
  const [loggedIn] = useState(() => Boolean(authorizationHeaders().Authorization));
  const [savedLevel, setSavedLevel] = useState(() => loggedIn ? undefined : readStudyLevel(language));
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const onLevel = ({ detail }) => {
      if (detail.language !== language) return;
      // 저장에 성공한 뒤 이전 조회 응답이 도착해도 저장한 등급을 유지합니다.
      controller.abort();
      setSavedLevel(detail.level);
    };
    window.addEventListener(studyLevelChangeEvent, onLevel);
    if (loggedIn) {
      fetchLanguageLevel(language, { signal })
        .then(({ level }) => { if (!signal.aborted) setSavedLevel(level); })
        .catch(() => { if (!signal.aborted) setSavedLevel(null); });
    }
    return () => {
      controller.abort();
      window.removeEventListener(studyLevelChangeEvent, onLevel);
    };
  }, [language, loggedIn]);
  const level = savedLevel ?? 'beginner';
  const [progress, setProgress] = useState(() => initialSession(language, loggedIn));
  const journey = useMemo(
    () => journeyFor(language, level, progress.completed),
    [language, level, progress.completed],
  );
  // 낮은 섹션은 완료된 것으로 열어 두고, 현재 위치가 그 안에 있으면 등급의 시작 지점으로 옮깁니다.
  const completed = useMemo(
    () => [...new Set([...progress.completed, ...journey.preCompleted])],
    [progress.completed, journey],
  );
  const savedActive = journey.allNodes.some((node) => node.id === progress.active) &&
    !journey.preCompleted.includes(progress.active) ? progress.active : undefined;
  const nextLesson = loggedIn
    ? journey.allMainLessons.find((node) => !completed.includes(node.id) && node.initial !== 'special')
    : undefined;
  const active = nextLesson?.id ?? savedActive ?? journey.defaultActive;
  const [selectedId, setSelectedId] = useState(active);
  const [lessonId, setLessonId] = useState(() => lessonFromPath(language));
  const canOpenLesson = (id) => {
    const node = journey.allNodes.find((item) => item.id === id);
    if (!node) return loggedIn && progress.completed.includes(id);
    return statusFor(node, completed, active) !== 'locked';
  };
  let view = 'home';
  if (lessonId !== null) {
    if (progress.status !== 'ready') view = progress.status;
    else if (savedLevel === undefined) view = 'loading';
    else view = canOpenLesson(lessonId) ? 'lesson' : 'locked';
  }
  const [searchOpen, setSearchOpen] = useState(false);
  const [syllabusOpen, setSyllabusOpen] = useState(false);
  const [jumpTo, setJumpTo] = useState(null);

  // 언어별 학습 상태만 초기화하고 공통 레이아웃은 그대로 유지합니다.
  if (progress.language !== language) {
    const nextProgress = initialSession(language, loggedIn);
    setProgress(nextProgress);
    setSavedLevel(loggedIn ? undefined : readStudyLevel(language));
    setSelectedId(nextProgress.active ?? null);
    setLessonId(lessonFromPath(language));
    setSearchOpen(false);
    setSyllabusOpen(false);
    setJumpTo(null);
  }

  useEffect(() => {
    if (progress.status !== 'loading') return undefined;
    const controller = new AbortController();
    fetchCompletedLessons(language, { signal: controller.signal })
      .then((completedIds) => {
        if (controller.signal.aborted) return;
        setProgress({ language, completed: completedIds, status: 'ready' });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setProgress((current) => ({ ...current, status: 'progress-error', needsLogin: error.status === 401 }));
      });
    return () => controller.abort();
  }, [language, progress.status]);

  useEffect(() => {
    if (loggedIn) return;
    saveProgress(language, { completed: progress.completed, active: progress.active });
  }, [language, loggedIn, progress]);

  useEffect(() => {
    const isJourneyRoute = /^\/journeys\/(?:html|javascript|python|java)\/fundamentals(?:\/|$)/.test(
      window.location.pathname,
    );
    const selectedPath = journeyPath(language);
    if (isJourneyRoute && !window.location.pathname.startsWith(selectedPath)) {
      window.history.replaceState({}, '', selectedPath);
    }
  }, [language]);

  useEffect(() => {
    const onPop = () => {
      const id = lessonFromPath(language);
      setLessonId(id);
      if (!id) setJumpTo(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [language]);

  useEffect(() => {
    const onKeys = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setSyllabusOpen(false);
      }
    };
    window.addEventListener('keydown', onKeys);
    return () => window.removeEventListener('keydown', onKeys);
  }, []);

  const openLesson = (id) => {
    if (!canOpenLesson(id)) return;
    setLessonId(id);
    const home = journeyPath(language);
    const destination = home + '/' + id;
    if (window.location.pathname !== destination) {
      window.history.pushState({ fromJourneyMap: window.location.pathname === home }, '', destination);
    }
  };

  const goHome = () => {
    setLessonId(null);
    setSelectedId(active);
    setJumpTo(null);
    if (window.history.state?.fromJourneyMap && lessonFromPath(language)) {
      window.history.back();
    } else {
      window.history.replaceState({}, '', journeyPath(language));
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const completeLesson = async (id, options) => {
    await saveLessonCompletion(id, language, options);
    setProgress((current) => {
      if (current.language !== language || current.completed.includes(id)) return current;
      const nextCompleted = [...current.completed, id];
      if (loggedIn) return { ...current, completed: nextCompleted };
      // 방금 섹션을 모두 풀었다면 새로 열린 섹션까지 포함해 다음 레슨을 찾습니다.
      const nextJourney = journeyFor(language, level, nextCompleted);
      const doneIds = new Set([...nextCompleted, ...nextJourney.preCompleted]);
      const index = nextJourney.allMainLessons.findIndex((lesson) => lesson.id === id);
      const next = nextJourney.allMainLessons
        .slice(index + 1)
        .find((lesson) => !doneIds.has(lesson.id) && lesson.initial !== 'special');
      return { ...current, completed: nextCompleted, active: next?.id ?? current.active };
    });
  };

  const pickSearch = (item) => {
    setSearchOpen(false);
    setLessonId(null);
    const home = journeyPath(language);
    if (window.location.pathname !== home) window.history.pushState({}, '', home);
    if (item.id) setSelectedId(item.id);
    setJumpTo({ chapter: item.chapter });
  };

  return {
    journey,
    savedLevel,
    view,
    needsLogin: progress.needsLogin,
    lessonId,
    completed,
    active,
    selectedId,
    searchOpen,
    syllabusOpen,
    jumpTo,
    setSelectedId,
    setSearchOpen,
    setSyllabusOpen,
    setJumpTo,
    openLesson,
    goHome,
    completeLesson,
    retryProgress: () => setProgress((current) => ({ ...current, status: 'loading' })),
    pickSearch,
  };
}
