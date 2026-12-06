export type RouteId =
  'home' | 'playground' | 'docs' | 'contribution' | 'versions'

export const NAV_ITEMS: ReadonlyArray<{ id: RouteId; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'playground', label: 'Playground' },
  { id: 'docs', label: 'Docs' },
  { id: 'contribution', label: 'Contribution' },
  { id: 'versions', label: 'Versions' },
]
