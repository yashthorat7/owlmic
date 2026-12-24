export interface Contributor {
  name: string
  /** The name under their owl on the wire. */
  short: string
  handle: string
  /** One true sentence about what they did, from the git history and issues. */
  did: string
  href: string
  avatar: string
}

const person = (
  name: string,
  short: string,
  handle: string,
  did: string,
): Contributor => ({
  name,
  short,
  handle,
  did,
  href: `https://github.com/${handle}`,
  avatar: `/contributors/${handle}.png`,
})

export const CONTRIBUTORS: ReadonlyArray<Contributor> = [
  person(
    'Divesh Patil',
    'Divesh',
    'diveshpatil9104',
    'Started Owlmic, and works on the phone app, the PC app and every release.',
  ),
  person(
    'Yash Thorat',
    'Yash',
    'yashthorat7',
    'Designed how both apps look, and brought Owlmic to Linux.',
  ),
  person(
    'aipd506',
    'aipd506',
    'aipd506',
    'Went through the sound docs and corrected what no longer matched the app.',
  ),
  person(
    'Vedant Newadkar',
    'Vedant',
    'vedantnewadkar',
    'Set up the first version of this website.',
  ),
  person(
    'Vaibhav Sonawane',
    'Vaibhav',
    'Vaibhav-Sonawane105',
    'Cleared unused code out of the PC’s sound decoder.',
  ),
  person(
    'Little Flower',
    'Little Flower',
    'a-little-flower',
    'Found two camera bugs on Windows. Both were fixed in 1.1.4.',
  ),
]

/** The people shown large. A longer list keeps six and tucks in the rest. */
export const LEADING = CONTRIBUTORS.slice(0, CONTRIBUTORS.length > 8 ? 6 : 8)
export const OTHERS = CONTRIBUTORS.slice(LEADING.length)
