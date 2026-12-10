import { journeyFor } from '../data/curricula.js';

export const authPath = '/auth';

const homeItemPaths = {
  '오답 노트': 'wrong-notes',
  친구: 'friends',
  그룹: 'groups',
  프로필: 'profile',
  랭킹: 'ranking',
  설정: 'settings',
  도움말: 'help',
  알림: 'notifications',
};

const pathHomeItems = Object.fromEntries(
  Object.entries(homeItemPaths).map(([label, slug]) => [slug, label]),
);

export function homeItemFromPath(pathname) {
  const slug = pathname.startsWith('/dashboard/') ? pathname.slice('/dashboard/'.length).split('/')[0] : '';
  return pathHomeItems[slug] || '학습';
}

export function pathForHomeItem(label, language) {
  const slug = homeItemPaths[label];
  return slug ? `/dashboard/${slug}` : `/journeys/${language}/fundamentals`;
}

/** 현재 주소를 인증·오류·홈·레슨 화면으로 구분합니다. */
export function getViewFromPath(pathname) {
  if (pathname === '/auth/error') return 'auth-error';
  if (['/', authPath, '/login', '/auth/callback'].includes(pathname)) return 'auth';
  if (pathname.startsWith('/dashboard/') && homeItemFromPath(pathname) !== '학습') return 'home';
  const match = pathname.match(/^\/journeys\/(html|javascript|python|java)\/fundamentals\/([^/]+)$/);
  if (!match) return 'home';
  return journeyFor(match[1]).allNodes.some((node) => node.id === match[2]) ? 'lesson' : 'home';
}
