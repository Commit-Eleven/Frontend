import { useMemo } from 'react';
import { htmlLanguage } from '@codemirror/lang-html';
import { highlightTree, tagHighlighter, tags } from '@lezer/highlight';
import './CodeSample.css';

const htmlHighlighter = tagHighlighter([
  { tag: tags.tagName, class: 'sample-tag' },
  { tag: tags.attributeName, class: 'sample-attribute' },
  { tag: tags.string, class: 'sample-string' },
  { tag: tags.comment, class: 'sample-comment' },
  { tag: tags.angleBracket, class: 'sample-bracket' },
]);

function getCodeLines(code, language, hasBlanks) {
  const source = code.replace(/\r\n?/g, '\n');
  const tokens = [];
  const blanks = hasBlanks ? [...source.matchAll(/\{\{(\d+)\}\}/g)] : [];
  if (language === 'html' || language === 'html_css') {
    highlightTree(htmlLanguage.parser.parse(source), htmlHighlighter, (from, to, style) => {
      tokens.push({ from, to, style });
    });
  }

  let offset = 0;
  let tokenIndex = 0;
  let blankIndex = 0;
  return source.split('\n').map((line) => {
    const end = offset + line.length;
    const parts = [];
    let cursor = offset;
    while (cursor < end) {
      while (tokens[tokenIndex]?.to <= cursor) tokenIndex += 1;
      const token = tokens[tokenIndex];
      const blank = blanks[blankIndex];
      if (blank?.index === cursor) {
        parts.push({ from: cursor, blank: Number(blank[1]) });
        cursor += blank[0].length;
        blankIndex += 1;
        continue;
      }

      const isStyled = token?.from <= cursor;
      const next = Math.min(end, blank?.index ?? end, (isStyled ? token.to : token?.from) ?? end);
      parts.push({ from: cursor, text: source.slice(cursor, next), style: isStyled ? token.style : undefined });
      cursor = next;
    }
    offset = end + 1;
    return parts;
  });
}

export function CodeSample({ code, language, renderBlank }) {
  const hasBlanks = Boolean(renderBlank);
  const lines = useMemo(() => getCodeLines(code, language, hasBlanks), [code, language, hasBlanks]);

  return (
    <div className="practice-code-sample">
      <code>
        {lines.map((parts, index) => (
          <span className="practice-code-line" key={index}>
            <span className="practice-code-number" aria-hidden="true">{index + 1}</span>
            <span className="practice-code-text">
              {parts.map(({ from, text, style, blank }) => (
                <span key={from} className={style}>{blank === undefined ? text : renderBlank(blank)}</span>
              ))}
            </span>
          </span>
        ))}
      </code>
    </div>
  );
}
