import { REPO_URL } from './releases'

export interface Contributor {
  name: string
  handle: string
  meta: string
  href: string
  avatar?: string
  isIdenticon?: boolean
  isInvite?: boolean
}

export const CONTRIBUTORS: ReadonlyArray<Contributor> = [
  {
    name: 'Divesh Patil',
    handle: '@diveshpatil9104',
    meta: '200 commits · Sep–Dec 2026',
    href: 'https://github.com/diveshpatil9104',
    avatar: '/contributors/diveshpatil9104.png',
  },
  {
    name: 'Yash Thorat',
    handle: '@yashthorat7',
    meta: '110 commits · Sep–Dec 2026',
    href: 'https://github.com/yashthorat7',
    avatar: '/contributors/yashthorat7.png',
  },
  {
    name: 'aipd506',
    handle: '@aipd506',
    meta: '8 commits · Sep 2026',
    href: 'https://github.com/aipd506',
    avatar: '/contributors/aipd506.png',
    isIdenticon: true,
  },
  {
    name: 'Vedant Newadkar',
    handle: '@vedantnewadkar',
    meta: '3 commits · Oct 2026',
    href: 'https://github.com/vedantnewadkar',
    avatar: '/contributors/vedantnewadkar.png',
    isIdenticon: true,
  },
  {
    name: 'Vaibhav Sonawane',
    handle: '@Vaibhav-Sonawane105',
    meta: '1 commit · Sep 2026',
    href: 'https://github.com/Vaibhav-Sonawane105',
    avatar: '/contributors/Vaibhav-Sonawane105.png',
  },
  {
    name: 'Little Flower',
    handle: '@a-little-flower',
    meta: 'Bug report & testing · Dec 2026',
    href: 'https://github.com/a-little-flower',
    avatar: '/contributors/a-little-flower.png',
    isIdenticon: true,
  },
  {
    name: 'Join on GitHub',
    handle: 'CONTRIBUTING.md',
    meta: 'PRs, issues & device testing',
    href: `${REPO_URL}/blob/main/.github/CONTRIBUTING.md`,
    isInvite: true,
  },
]
