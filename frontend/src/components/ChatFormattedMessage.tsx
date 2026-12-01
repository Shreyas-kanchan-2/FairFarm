import React from 'react';

interface ChatFormattedMessageProps {
  text: string;
}

function renderInline(line: string): React.ReactNode {
  const parts = line.split(/(\*\*.*?\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic opacity-90">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseTableCells(row: string): string[] {
  return row
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

/**
 * Renders SVS chatbot markdown text cleanly, including structured eNAM tables,
 * section headings, bullet items, and inline bold/italic formatting.
 */
export const ChatFormattedMessage: React.FC<ChatFormattedMessageProps> = ({ text }) => {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Detect markdown table block: header line + separator line (|---|...)
    if (
      line.trim().startsWith('|') &&
      i + 1 < lines.length &&
      /^\|[\s:|-]+\|/.test(lines[i + 1].trim())
    ) {
      const headers = parseTableCells(line);
      i += 2; // Skip header and separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={`tbl-${i}`}
          className="my-2 overflow-x-auto rounded-lg border border-cream-200 bg-cream-50/60"
        >
          <table className="w-full text-[11px] border-collapse text-left">
            <thead>
              <tr className="bg-forest-900/5 border-b border-cream-200">
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-2 py-1.5 font-bold text-forest-900 whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((cells, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b border-cream-100 last:border-b-0 odd:bg-white even:bg-cream-50/40"
                >
                  {cells.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-2 py-1.5 text-forest-900 whitespace-nowrap"
                    >
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    if (line.trim().startsWith('### ')) {
      blocks.push(
        <div
          key={`h3-${i}`}
          className="mt-2 mb-1 text-xs font-extrabold text-forest-900 border-b border-cream-200 pb-0.5"
        >
          {renderInline(line.trim().slice(4))}
        </div>
      );
      i++;
      continue;
    }

    if (line.trim() === '') {
      blocks.push(<div key={`sp-${i}`} className="h-1.5" />);
      i++;
      continue;
    }

    blocks.push(
      <div key={`ln-${i}`} className="leading-relaxed">
        {renderInline(line)}
      </div>
    );
    i++;
  }

  return <div className="space-y-0.5">{blocks}</div>;
};
