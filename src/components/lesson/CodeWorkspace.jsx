import { BounceLoader } from '../common/BounceLoader.jsx';
import { MaterialIcon } from '../common/MaterialIcon.jsx';
import { useEffect, useRef, useState } from 'react';
import { HtmlEditor } from './HtmlEditor.jsx';
import { TextCodeEditor } from './TextCodeEditor.jsx';
import { TestPanel } from './TestPanel.jsx';
import { PreviewPane } from './PreviewPane.jsx';
import { PanelEdgeToggle } from './PanelEdgeToggle.jsx';
import { PanelResizeHandle } from './PanelResizeHandle.jsx';
import './CodeWorkspace.css';

const languageLabels = { html: 'HTML', javascript: 'JavaScript', python: 'Python', java: 'Java' };

export function CodeWorkspace({ code, onCodeChange, onRun, result, busy, error, authRequired, onLogin, completionAction, language = 'html' }) {
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(language === 'html');
  const [testOpen, setTestOpen] = useState(true);
  const [previewWidth, setPreviewWidth] = useState(null);
  const [workspaceWidth, setWorkspaceWidth] = useState(() => window.innerWidth * 0.5);
  const [isResizingPreview, setIsResizingPreview] = useState(false);
  const workspaceRef = useRef(null);
  const isHtml = language === 'html';
  const previewMinWidth = 280;
  const previewMaxWidth = Math.max(
    previewMinWidth,
    Math.min(720, workspaceWidth - 320 - 10),
  );
  const defaultPreviewWidth = Math.max(previewMinWidth, (workspaceWidth - 10) / 2);
  const boundedPreviewWidth = previewWidth === null
    ? defaultPreviewWidth
    : Math.max(previewMinWidth, Math.min(previewMaxWidth, previewWidth));

  useEffect(() => {
    const element = workspaceRef.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(([entry]) => setWorkspaceWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const resizePreview = (width) =>
    setPreviewWidth(Math.max(previewMinWidth, Math.min(previewMaxWidth, width)));
  const previewWidthFromPointer = (clientX) => {
    const bounds = workspaceRef.current?.getBoundingClientRect();
    return bounds ? bounds.right - clientX - 5 : boundedPreviewWidth;
  };

  const closePreview = () => {
    if (window.matchMedia('(max-width: 980px)').matches) setMobilePreviewOpen(false);
    else setPreviewOpen(false);
  };

  const run = () => {
    if (busy || completionAction || !code.trim()) return;
    setTestOpen(true);
    onRun();
  };

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        event.preventDefault();
        if (busy || completionAction || !code.trim()) return;
        setTestOpen(true);
        onRun();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onRun, busy, code, completionAction]);

  return (
    <div
      ref={workspaceRef}
      className={
        'coding-workspace' +
        (!isHtml ? ' no-preview' : '') +
        (mobilePreviewOpen ? ' show-mobile-preview' : '') +
        (previewOpen ? '' : ' preview-collapsed') +
        (isResizingPreview ? ' is-resizing' : '')
      }
      style={{ '--preview-pane-width': `${boundedPreviewWidth}px` }}
    >
      <div className="code-pane">
        <div className="code-toolbar">
          <span className="code-language">
            {languageLabels[language] || language}
          </span>
          <div className="code-toolbar-actions">
            {isHtml && (
              <button
                type="button"
                className="mobile-preview-trigger"
                aria-label="웹 뷰 미리보기 열기"
                title="웹 뷰 미리보기 열기"
                onClick={() => {
                  setPreviewOpen(true);
                  setMobilePreviewOpen(true);
                }}
              >
                <MaterialIcon name="chevron_right" />
              </button>
            )}
            {completionAction ?? <button type="button" className="run-button" onClick={run} disabled={busy || !code.trim()}>
              {busy ? <BounceLoader label="처리 중…" /> : '코드 제출'}
            </button>}
          </div>
        </div>
        <div className="editor-region" inert={busy || Boolean(completionAction)}>
          {isHtml ? (
            <HtmlEditor value={code} onChange={onCodeChange} />
          ) : (
            <TextCodeEditor value={code} onChange={onCodeChange} language={language} />
          )}
        </div>
        <TestPanel
          result={result}
          submitting={busy && !result}
          error={error}
          authRequired={authRequired}
          onLogin={onLogin}
          open={testOpen}
          onToggle={() => setTestOpen(!testOpen)}
        />
      </div>
      {isHtml && previewOpen && (
        <>
          <PanelResizeHandle
            className="preview-resizer"
            label="웹 미리보기 너비 조절"
            value={boundedPreviewWidth}
            min={previewMinWidth}
            max={previewMaxWidth}
            onResize={resizePreview}
            getPointerValue={previewWidthFromPointer}
            onDragChange={setIsResizingPreview}
          />
          <PreviewPane code={code} onClose={closePreview} />
        </>
      )}
      {isHtml && !previewOpen && (
        <PanelEdgeToggle open={false} onToggle={() => setPreviewOpen(true)} />
      )}
    </div>
  );
}
