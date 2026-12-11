import { CodeSample } from './CodeSample.jsx';

const htmlLine = /^\s*<(?:\/?[a-z][\w:-]*(?=[\s/>])|!doctype\s|!--).*?>/i;

export function QuestionDescription({ text, language, className }) {
  const lines = text.split(/\r?\n/);
  const start = ['html', 'html_css'].includes(language) ? lines.findIndex((line) => htmlLine.test(line)) : -1;
  if (start === -1) return <p className={className}>{text}</p>;

  let end = lines.length - 1;
  while (!htmlLine.test(lines[end])) end -= 1;

  const before = lines.slice(0, start).join('\n').trimEnd();
  const after = lines.slice(end + 1).join('\n').trimStart();
  return (
    <div className={className}>
      {before && <p>{before}</p>}
      <CodeSample code={lines.slice(start, end + 1).join('\n')} language={language} />
      {after && <p>{after}</p>}
    </div>
  );
}
