import React from 'react';

// Small, dependency-free Markdown renderer for Helping Hand AI answers.
// Supports fenced code blocks, headings, lists, bold, italic, inline code and links.

function renderInline(text, keyPrefix) {
  const nodes = [];
  const pattern = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*]+\*)|(\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match;
  let i = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));

    const token = match[0];
    const key = `${keyPrefix}-i${i++}`;
    if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-slate-100/10 font-mono text-[0.85em]">
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**')) {
      nodes.push(<strong key={key} className="font-bold">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('[')) {
      const [, label, href] = /\[([^\]]+)\]\(([^)]+)\)/.exec(token) || [];
      nodes.push(
        <a key={key} href={href} target="_blank" rel="noreferrer" className="text-[#0F766E] dark:text-[#7ed4d8] underline">
          {label}
        </a>
      );
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

export default function Markdown({ content }) {
  const blocks = String(content || '').split(/```/);

  return (
    <div className="space-y-3 text-sm leading-relaxed">
      {blocks.map((block, index) => {
        const isCode = index % 2 === 1;
        if (isCode) {
          const lines = block.replace(/^\n/, '').split('\n');
          const language = /^[a-zA-Z0-9+-]+$/.test(lines[0]?.trim() || '') ? lines.shift().trim() : '';
          return (
            <div key={index} className="rounded-2xl overflow-hidden border border-slate-700/40">
              <div className="flex items-center justify-between px-3 py-1.5 bg-slate-800 text-[11px] font-mono text-slate-300">
                <span>{language || 'code'}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(lines.join('\n'))}
                  className="hover:text-white"
                >
                  Copy
                </button>
              </div>
              <pre className="bg-slate-950 text-slate-100 p-3 overflow-x-auto text-xs leading-relaxed">
                <code>{lines.join('\n')}</code>
              </pre>
            </div>
          );
        }

        const paragraphs = block.split(/\n{2,}/).filter((p) => p.trim());
        return paragraphs.map((paragraph, pIndex) => {
          const ulMatch = paragraph.match(/^\s*([-*]|\d+\.)\s+/m);
          if (ulMatch) {
            const items = paragraph.split('\n').filter((l) => l.trim());
            const ordered = /^\s*\d+\./.test(ulMatch[0]);
            const ListTag = ordered ? 'ol' : 'ul';
            return (
              <ListTag
                key={`${index}-${pIndex}`}
                className={`${ordered ? 'list-decimal' : 'list-disc'} pl-5 space-y-1`}
              >
                {items.map((item, itemIndex) => (
                  <li key={itemIndex}>{renderInline(item.replace(/^\s*([-*]|\d+\.)\s+/, ''), `${index}-${pIndex}-${itemIndex}`)}</li>
                ))}
              </ListTag>
            );
          }

          const heading = paragraph.match(/^(#{1,4})\s+(.*)$/);
          if (heading) {
            const level = heading[1].length;
            const size = level <= 2 ? 'text-base font-bold' : 'text-sm font-bold';
            return (
              <p key={`${index}-${pIndex}`} className={`${size} text-[#121c2a] dark:text-white`}>
                {renderInline(heading[2], `${index}-${pIndex}`)}
              </p>
            );
          }

          return (
            <p key={`${index}-${pIndex}`} className="whitespace-pre-wrap">
              {renderInline(paragraph, `${index}-${pIndex}`)}
            </p>
          );
        });
      })}
    </div>
  );
}
