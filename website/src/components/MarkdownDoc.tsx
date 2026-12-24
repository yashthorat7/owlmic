import { useEffect, useState, type ReactNode } from 'react'
import { splitLead, type DocNode } from '../data/markdown'
import { writeClipboard } from './clipboard'

const INLINE =
  /`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\*[^*]+\*|(?<!\w)_[^_]+_(?!\w)/g

function tidy(text: string): string {
  return text.replaceAll('\\_', '_').replaceAll('->', '→')
}

function renderInline(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  let last = 0

  for (const match of text.matchAll(INLINE)) {
    const token = match[0]
    const key = match.index
    if (key > last) parts.push(tidy(text.slice(last, key)))

    if (token.startsWith('`')) {
      parts.push(
        <code key={key} className={token.length < 28 ? 'is-short' : undefined}>
          {tidy(token.slice(1, -1))}
        </code>,
      )
    } else if (token.startsWith('**')) {
      parts.push(<strong key={key}>{renderInline(token.slice(2, -2))}</strong>)
    } else if (token.startsWith('[')) {
      const sep = token.indexOf('](')
      const href = token.slice(sep + 2, -1)
      const external = /^https?:\/\//i.test(href)
      parts.push(
        <a
          key={key}
          href={href}
          target={external ? '_blank' : undefined}
          rel={external ? 'noopener noreferrer' : undefined}
        >
          {token.slice(1, sep)}
        </a>,
      )
    } else {
      parts.push(<em key={key}>{renderInline(token.slice(1, -1))}</em>)
    }
    last = key + token.length
  }

  if (last < text.length) parts.push(tidy(text.slice(last)))
  return parts
}

function CodeBlock({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1800)
    return () => clearTimeout(timer)
  }, [copied])

  return (
    <div className="doc-code">
      <pre tabIndex={0}>
        <code>{text}</code>
      </pre>
      <button
        type="button"
        onClick={() => void writeClipboard(text).then(setCopied)}
      >
        <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  )
}

function renderNode(node: DocNode, id: string): ReactNode {
  switch (node.kind) {
    case 'h2':
      return (
        <h3 id={id} key={id}>
          {renderInline(node.text)}
        </h3>
      )
    case 'h3':
      return (
        <h4 id={id} key={id}>
          {renderInline(node.text)}
        </h4>
      )
    case 'p':
      return (
        <p id={id} key={id}>
          {renderInline(node.text)}
        </p>
      )
    case 'quote':
      return (
        <blockquote id={id} key={id}>
          {renderInline(node.text)}
        </blockquote>
      )
    case 'svg':
      return (
        <div
          key={id}
          className="doc-figure"
          tabIndex={0}
          dangerouslySetInnerHTML={{ __html: node.markup }}
        />
      )
    case 'code':
      return <CodeBlock key={id} text={node.text} />
    case 'steps':
      return (
        <ol key={id} className="doc-steps">
          {node.items.map((item, i) => {
            const { lead, rest } = splitLead(item)
            return (
              <li id={`${id}-${i}`} key={i}>
                <span className="doc-step-number" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  {lead && <h4>{renderInline(lead)}</h4>}
                  <p>{renderInline(rest)}</p>
                </div>
              </li>
            )
          })}
        </ol>
      )
    case 'ul':
      return (
        <ul key={id}>
          {node.items.map((item, i) => (
            <li id={`${id}-${i}`} key={i}>
              {renderInline(item.text)}
              {item.children.length > 0 && (
                <ul>
                  {item.children.map((child) => (
                    <li key={child}>{renderInline(child)}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )
    case 'table':
      return (
        <div key={id} className="doc-table" tabIndex={0}>
          <table>
            <thead>
              <tr>
                {node.headers.map((header) => (
                  <th key={header}>{renderInline(header)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {node.rows.map((row, i) => (
                <tr id={`${id}-${i}`} key={i}>
                  {row.map((cell, c) => (
                    <td key={c}>{renderInline(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
  }
}

export function MarkdownDoc({
  id,
  nodes,
}: {
  id: string
  nodes: ReadonlyArray<DocNode>
}) {
  return (
    <div className="doc-text">
      {nodes.map((node, i) => renderNode(node, `${id}-${i}`))}
    </div>
  )
}
