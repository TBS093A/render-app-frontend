// A small, safe Markdown subset for plugin pages: headings, paragraphs, bullet / numbered lists,
// `code`, **bold**, *italic* and [links](https://…). Built as React elements (no HTML injection);
// only http(s) links, opened in a new tab.
import React from 'react';

const INLINE = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)\s]+\))/g;

function inline(text, keyPrefix) {
    return String(text)
        .split(INLINE)
        .filter((part) => part !== '')
        .map((part, index) => {
            const key = `${keyPrefix}-${index}`;
            if (part.startsWith('`') && part.endsWith('`')) return <code key={key}>{part.slice(1, -1)}</code>;
            if (part.startsWith('**') && part.endsWith('**')) return <strong key={key}>{part.slice(2, -2)}</strong>;
            if (part.startsWith('*') && part.endsWith('*') && part.length > 2) return <em key={key}>{part.slice(1, -1)}</em>;
            const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
            if (link) {
                return /^https?:\/\//i.test(link[2]) ? (
                    <a key={key} href={link[2]} target="_blank" rel="noopener noreferrer nofollow">
                        {link[1]}
                    </a>
                ) : (
                    link[1]
                );
            }
            return <React.Fragment key={key}>{part}</React.Fragment>;
        });
}

/** Markdown text -> blocks. */
export function Markdown({ text }) {
    const blocks = [];
    let list = null;
    let paragraph = [];
    const flushParagraph = () => {
        if (paragraph.length) blocks.push({ type: 'p', text: paragraph.join(' ') });
        paragraph = [];
    };
    const flushList = () => {
        if (list) blocks.push(list);
        list = null;
    };

    String(text || '')
        .split('\n')
        .forEach((raw) => {
            const line = raw.trim();
            const heading = /^(#{1,4})\s+(.*)$/.exec(line);
            const bullet = /^[-*]\s+(.*)$/.exec(line);
            const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
            if (!line) {
                flushParagraph();
                flushList();
            } else if (heading) {
                flushParagraph();
                flushList();
                blocks.push({ type: `h${Math.min(heading[1].length + 2, 6)}`, text: heading[2] });
            } else if (bullet || numbered) {
                flushParagraph();
                const type = bullet ? 'ul' : 'ol';
                if (!list || list.type !== type) {
                    flushList();
                    list = { type, items: [] };
                }
                list.items.push((bullet || numbered)[1]);
            } else {
                flushList();
                paragraph.push(line);
            }
        });
    flushParagraph();
    flushList();

    return (
        <div className="plugin-markdown">
            {blocks.map((block, index) => {
                const Tag = block.type;
                if (block.items) {
                    return (
                        <Tag key={index}>
                            {block.items.map((item, itemIndex) => (
                                <li key={itemIndex}>{inline(item, `${index}-${itemIndex}`)}</li>
                            ))}
                        </Tag>
                    );
                }
                return <Tag key={index}>{inline(block.text, String(index))}</Tag>;
            })}
        </div>
    );
}

export default Markdown;
