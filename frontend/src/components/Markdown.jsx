/**
 * Renders the small part of Markdown the AI uses (headings, lists, bold, code, tables).
 * It builds React elements and never sets HTML, so model output cannot inject markup.
 */
const inline = (text) => text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g).map((part, i) => {
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>;
    return part;
});

const BULLET = /^\s*[-*•]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;
const HEADING = /^\s*#{1,6}\s+/;
const TABLE_ROW = /^\s*\|.*\|\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;

const cells = (row) => row.trim().slice(1, -1).split('|').map(c => c.trim());

export default function Markdown({ text }) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    const blocks = [];
    let i = 0;

    const take = (pattern) => {
        const taken = [];
        while (i < lines.length && pattern.test(lines[i])) taken.push(lines[i++]);
        return taken;
    };

    while (i < lines.length) {
        const line = lines[i];
        const key = blocks.length;
        if (!line.trim() || RULE.test(line)) {
            i++;
        } else if (HEADING.test(line)) {
            blocks.push(<h4 key={key}>{inline(line.replace(HEADING, ''))}</h4>);
            i++;
        } else if (TABLE_ROW.test(line)) {
            const [head, ...body] = take(TABLE_ROW).filter(r => !/^[\s|:-]+$/.test(r)).map(cells);
            if (head) blocks.push(
                <div className="data-table-wrapper" key={key}>
                    <table>
                        <thead><tr>{head.map((c, n) => <th key={n}>{inline(c)}</th>)}</tr></thead>
                        <tbody>{body.map((r, n) => <tr key={n}>{r.map((c, m) => <td key={m}>{inline(c)}</td>)}</tr>)}</tbody>
                    </table>
                </div>
            );
        } else if (BULLET.test(line)) {
            blocks.push(<ul key={key}>{take(BULLET).map((l, n) => <li key={n}>{inline(l.replace(BULLET, ''))}</li>)}</ul>);
        } else if (NUMBER.test(line)) {
            const start = parseInt(line, 10);
            blocks.push(<ol key={key} start={start}>{take(NUMBER).map((l, n) => <li key={n}>{inline(l.replace(NUMBER, ''))}</li>)}</ol>);
        } else {
            blocks.push(<p key={key}>{inline(line)}</p>);
            i++;
        }
    }
    return <div className="markdown">{blocks}</div>;
}
