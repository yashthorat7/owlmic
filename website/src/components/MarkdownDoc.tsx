import { Fragment, type ReactNode } from 'react'

type DocNode =
  | { kind: 'h2'; text: string }
  | { kind: 'h3'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'svg'; markup: string }
  | { kind: 'steps'; items: ReadonlyArray<string> }
  | { kind: 'ul'; items: ReadonlyArray<string> }
  | {
      kind: 'table'
      headers: ReadonlyArray<string>
      rows: ReadonlyArray<ReadonlyArray<string>>
    }

const INLINE_PATTERN =
  '(`[^`]+`|\\*\\*[^*]+\\*\\*|\\[[^\\]]+\\]\\([^)]+\\)|\\*[^*]+\\*)'

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  const re = new RegExp(INLINE_PATTERN, 'g')
  let last = 0
  let match: RegExpExecArray | null

  while ((match = re.exec(text)) !== null) {
    if (match.index > last) {
      parts.push(text.slice(last, match.index))
    }
    const token = match[0]
    const key = `${match.index}-${token.length}`

    if (token.startsWith('`')) {
      parts.push(
        <code className="docs-inline-code" key={key}>
          {token.slice(1, -1)}
        </code>,
      )
    } else if (token.startsWith('**')) {
      parts.push(<strong key={key}>{renderInline(token.slice(2, -2))}</strong>)
    } else if (token.startsWith('*')) {
      parts.push(<em key={key}>{renderInline(token.slice(1, -1))}</em>)
    } else if (token.startsWith('[')) {
      const sep = token.indexOf('](')
      const label = token.slice(1, sep)
      const href = token.slice(sep + 2, -1)
      const external = /^https?:\/\//i.test(href)
      parts.push(
        <a
          key={key}
          href={href}
          className="docs-link"
          target={external ? '_blank' : undefined}
          rel={external ? 'noopener noreferrer' : undefined}
        >
          {label}
        </a>,
      )
    }
    last = match.index + token.length
  }

  if (last < text.length) {
    parts.push(text.slice(last))
  }
  return parts
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

function isTableSeparator(line: string): boolean {
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*$/.test(line.trim())
}

function parseMarkdown(source: string): DocNode[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const nodes: DocNode[] = []
  let i = 0
  let skippedTopTitle = false

  while (i < lines.length) {
    const trimmed = lines[i].trim()

    if (!trimmed || trimmed === '---') {
      i++
      continue
    }

    if (!skippedTopTitle && nodes.length === 0 && trimmed.startsWith('# ')) {
      skippedTopTitle = true
      i++
      continue
    }

    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().toLowerCase()
      const body: string[] = []
      i++
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        body.push(lines[i])
        i++
      }
      i++
      const joined = body.join('\n')
      if (lang === 'svg' && joined.trim().startsWith('<svg')) {
        nodes.push({ kind: 'svg', markup: joined })
      } else {
        nodes.push({ kind: 'code', text: joined })
      }
      continue
    }

    if (trimmed.startsWith('## ')) {
      nodes.push({ kind: 'h2', text: trimmed.slice(3).trim() })
      i++
      continue
    }

    if (trimmed.startsWith('### ')) {
      nodes.push({ kind: 'h3', text: trimmed.slice(4).trim() })
      i++
      continue
    }

    if (trimmed.startsWith('> ')) {
      const qLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        qLines.push(lines[i].trim().slice(2))
        i++
      }
      nodes.push({ kind: 'quote', text: qLines.join(' ') })
      continue
    }

    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitRow(trimmed)
      i += 2
      const rows: string[][] = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(splitRow(lines[i]))
        i++
      }
      nodes.push({ kind: 'table', headers, rows })
      continue
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
        i++
      }
      nodes.push({ kind: 'steps', items })
      continue
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const cur = lines[i].trim().replace(/^[-*]\s+/, '')
        if (/^\s{2,}[-*]\s+/.test(lines[i]) && items.length > 0) {
          items[items.length - 1] += ` — ${cur}`
        } else {
          items.push(cur)
        }
        i++
      }
      nodes.push({ kind: 'ul', items })
      continue
    }

    const pLines: string[] = [trimmed]
    i++
    while (i < lines.length) {
      const next = lines[i].trim()
      if (
        !next ||
        next === '---' ||
        next.startsWith('```') ||
        next.startsWith('## ') ||
        next.startsWith('### ') ||
        next.startsWith('> ') ||
        next.startsWith('|') ||
        /^\d+\.\s+/.test(next) ||
        /^[-*]\s+/.test(next)
      ) {
        break
      }
      pLines.push(next)
      i++
    }
    nodes.push({ kind: 'p', text: pLines.join(' ') })
  }

  return nodes
}

function renderStepBody(text: string): ReactNode {
  const dashIdx = text.indexOf(' — ')
  if (dashIdx !== -1) {
    return (
      <>
        <div className="docs-timeline-title">
          {renderInline(text.slice(0, dashIdx))}
        </div>
        <p className="docs-timeline-desc">
          {renderInline(text.slice(dashIdx + 3))}
        </p>
      </>
    )
  }
  return <p className="docs-timeline-desc">{renderInline(text)}</p>
}

export function MarkdownDoc({ markdown }: { markdown: string }) {
  const nodes = parseMarkdown(markdown)

  return (
    <div className="docs-flow-article">
      {nodes.map((node, nodeIdx) => (
        <Fragment key={nodeIdx}>
          {node.kind === 'h2' && <h2>{renderInline(node.text)}</h2>}
          {node.kind === 'h3' && <h3>{renderInline(node.text)}</h3>}
          {node.kind === 'p' && <p>{renderInline(node.text)}</p>}
          {node.kind === 'quote' && (
            <blockquote className="docs-callout">
              {renderInline(node.text)}
            </blockquote>
          )}
          {node.kind === 'svg' && (
            <div
              className="docs-svg-frame"
              dangerouslySetInnerHTML={{ __html: node.markup }}
            />
          )}
          {node.kind === 'code' && (
            <pre className="docs-code">
              <code>{node.text}</code>
            </pre>
          )}
          {node.kind === 'steps' && (
            <ol className="docs-timeline">
              {node.items.map((item, stepIdx) => (
                <li className="docs-timeline-item" key={stepIdx}>
                  <span className="docs-timeline-num mono" aria-hidden="true">
                    {stepIdx + 1}
                  </span>
                  <div className="docs-timeline-body">
                    {renderStepBody(item)}
                  </div>
                </li>
              ))}
            </ol>
          )}
          {node.kind === 'ul' && (
            <ul className="docs-list">
              {node.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInline(item)}</li>
              ))}
            </ul>
          )}
          {node.kind === 'table' && (
            <div className="docs-table-wrap">
              <table className="docs-table">
                <thead>
                  <tr>
                    {node.headers.map((header, hIdx) => (
                      <th key={hIdx}>{renderInline(header)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {node.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx}>{renderInline(cell)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Fragment>
      ))}
    </div>
  )
}
