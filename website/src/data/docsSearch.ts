import { DOC_SECTIONS } from './docs'
import { plainText, splitLead } from './markdown'

export interface DocHit {
  id: string
  chapter: string
  title: string
  text: string
}

const SKIP = new Set(
  'a an and are can cant do does doesnt dont for how i in is it its my not of on or say says the to what when why with'.split(
    ' ',
  ),
)

const words = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z0-9.]+/)
    .filter(Boolean)

const ENTRIES = DOC_SECTIONS.flatMap(({ id, title: chapter, nodes }) => {
  let heading = chapter
  const found: DocHit[] = [
    { id: `doc-${id}`, chapter, title: chapter, text: '' },
  ]
  const add = (at: string, raw: string) => {
    const { lead, rest } = splitLead(raw)
    found.push({
      id: at,
      chapter,
      title: plainText(lead) || heading,
      text: plainText(rest),
    })
  }
  nodes.forEach((node, n) => {
    const at = `${id}-${n}`
    if (node.kind === 'h2' || node.kind === 'h3') {
      heading = plainText(node.text)
      found.push({ id: at, chapter, title: heading, text: '' })
    } else if (node.kind === 'p' || node.kind === 'quote') {
      add(at, node.text)
    } else if (node.kind === 'steps') {
      node.items.forEach((item, i) => add(`${at}-${i}`, item))
    } else if (node.kind === 'ul') {
      node.items.forEach((item, i) =>
        add(`${at}-${i}`, [item.text, ...item.children].join(' ')),
      )
    } else if (node.kind === 'table') {
      node.rows.forEach((row, i) =>
        found.push({
          id: `${at}-${i}`,
          chapter,
          title: plainText(row[0]),
          text: plainText(row.slice(1).join(', ')),
        }),
      )
    }
  })
  return found.map((hit) => ({
    hit,
    title: words(hit.title),
    body: words(`${hit.text} ${chapter}`),
  }))
})

export function searchDocs(query: string, limit = 6): DocHit[] {
  const all = words(query)
  const wanted = all.filter((word) => !SKIP.has(word))
  const terms = wanted.length > 0 ? wanted : all
  if (terms.length === 0) return []

  return ENTRIES.map(({ hit, title, body }) => {
    let matched = 0
    let score = 0
    for (const term of terms) {
      const inTitle = title.some((word) => word.startsWith(term))
      const inBody = body.some((word) => word.startsWith(term))
      if (inTitle || inBody) matched++
      score += (inTitle ? 4 : 0) + (inBody ? 1 : 0)
    }
    return { hit, matched, score: score + (hit.text ? 0.5 : 0) }
  })
    .filter(({ matched }) => matched >= Math.ceil(terms.length / 2))
    .sort((a, b) => b.matched - a.matched || b.score - a.score)
    .map(({ hit }) => hit)
    .filter(
      (hit, i, all) =>
        all.findIndex(
          (other) => other.title === hit.title && other.chapter === hit.chapter,
        ) === i,
    )
    .slice(0, limit)
}
