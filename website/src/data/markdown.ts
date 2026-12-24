export interface ListItem {
  text: string
  children: ReadonlyArray<string>
}

export type DocNode =
  | { kind: 'h2'; text: string }
  | { kind: 'h3'; text: string }
  | { kind: 'p'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'svg'; markup: string }
  | { kind: 'steps'; items: ReadonlyArray<string> }
  | { kind: 'ul'; items: ReadonlyArray<ListItem> }
  | {
      kind: 'table'
      headers: ReadonlyArray<string>
      rows: ReadonlyArray<ReadonlyArray<string>>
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

export function parseMarkdown(source: string): DocNode[] {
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
      const items: Array<{ text: string; children: string[] }> = []
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const text = lines[i].trim().replace(/^[-*]\s+/, '')
        if (/^\s{2,}/.test(lines[i]) && items.length > 0) {
          items[items.length - 1].children.push(text)
        } else {
          items.push({ text, children: [] })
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

/** Splits "**Title**: the rest" into its two parts. */
export function splitLead(text: string): { lead: string; rest: string } {
  const match = /^\*\*(.+?)\*\*:\s+(.*)$/.exec(text)
  return match ? { lead: match[1], rest: match[2] } : { lead: '', rest: text }
}

export function plainText(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[`*]/g, '')
    .replace(/(^|\W)_([^_]+)_(?=\W|$)/g, '$1$2')
    .replace(/\\_/g, '_')
    .replaceAll('->', '→')
}
