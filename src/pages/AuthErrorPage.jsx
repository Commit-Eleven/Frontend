import { useEffect } from 'react';
import { googleLoginUrl } from '../api/auth.js';
import './ErrorPage.css';

const authErrors = {
  invalid_callback: {
    title: '로그인을 다시 시작해 주세요',
    description: [
      '이전 로그인 요청은 이미 사용했거나 만료됐을 수 있어요.',
      '아래 버튼을 눌러 새 로그인을 시작할 수 있어요.',
    ],
  },
  login_canceled: {
    title: '로그인이 취소됐어요',
    description: [
      'Google 로그인이 완료되지 않았어요.',
      '아래 버튼을 눌러 다시 시도할 수 있어요.',
    ],
  },
  exchange_failed: {
    title: '로그인을 완료하지 못했어요',
    description: [
      '로그인 정보를 확인하는 중 문제가 발생했어요.',
      '아래 버튼을 눌러 다시 시도해 주세요.',
    ],
  },
};

const defaultError = {
  title: '문제가 발생했어요',
  description: ['요청을 처리하지 못했어요.', '시작 화면으로 돌아가 다시 시도해 주세요.'],
};

export function ErrorPage({ title, description, actionLabel, actionHref, onAction }) {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = title + ' · Codegram';
    return () => { document.title = previousTitle; };
  }, [title]);

  return (
    <main className="error-page" aria-labelledby="error-title">
      <h1 id="error-title">{title}</h1>
      <p>{description.map((line) => <span key={line}>{line}</span>)}</p>
      <img src="/images/error-illustration.png" width="1254" height="1254" alt="" />
      <a href={actionHref} onClick={onAction}>{actionLabel}</a>
    </main>
  );
}

export function AuthErrorPage({ reason }) {
  const isKnownError = Object.hasOwn(authErrors, reason);
  return (
    <ErrorPage
      {...(isKnownError ? authErrors[reason] : defaultError)}
      actionLabel={isKnownError ? 'Google로 다시 로그인' : '시작 화면으로 돌아가기'}
      actionHref={isKnownError ? googleLoginUrl() : '/auth'}
    />
  );
}
