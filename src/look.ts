// How the player's explorer looks. Chosen once at the start of a new game and changeable later in Settings.
// Every option is open to everyone: picking girl or boy only changes the face a little.

export type Body = 'girl' | 'boy'
export type Skin = 'light' | 'fair' | 'tan' | 'brown' | 'deep'
export type HairStyle = 'short' | 'curly' | 'ponytail' | 'pigtails' | 'long' | 'buns'
export type HairColor = 'brown' | 'black' | 'blonde' | 'ginger' | 'pink' | 'purple' | 'blue' | 'mint'
export type Outfit = 'explorer' | 'sundress' | 'overalls' | 'hoodie'
export type OutfitColor = 'red' | 'purple' | 'pink' | 'blue' | 'green' | 'yellow'
export type Hat = 'explorer' | 'sunhat' | 'bow' | 'flower' | 'cap' | 'none'

export type Look = {
  body: Body
  skin: Skin
  hair: HairStyle
  hairColor: HairColor
  outfit: Outfit
  color: OutfitColor
  hat: Hat
}

type Choice<T extends string> = { id: T; label: string }

export const bodies: Choice<Body>[] = [
  { id: 'girl', label: 'Girl' },
  { id: 'boy', label: 'Boy' },
]
export const skins: Choice<Skin>[] = [
  { id: 'light', label: 'Light' },
  { id: 'fair', label: 'Fair' },
  { id: 'tan', label: 'Tan' },
  { id: 'brown', label: 'Brown' },
  { id: 'deep', label: 'Deep brown' },
]
export const hairStyles: Choice<HairStyle>[] = [
  { id: 'short', label: 'Short' },
  { id: 'curly', label: 'Curly' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'pigtails', label: 'Pigtails' },
  { id: 'long', label: 'Long' },
  { id: 'buns', label: 'Space buns' },
]
export const hairColors: Choice<HairColor>[] = [
  { id: 'brown', label: 'Brown' },
  { id: 'black', label: 'Black' },
  { id: 'blonde', label: 'Blonde' },
  { id: 'ginger', label: 'Ginger' },
  { id: 'pink', label: 'Pink' },
  { id: 'purple', label: 'Purple' },
  { id: 'blue', label: 'Blue' },
  { id: 'mint', label: 'Mint' },
]
export const outfits: Choice<Outfit>[] = [
  { id: 'explorer', label: 'Explorer coat' },
  { id: 'sundress', label: 'Sun dress' },
  { id: 'overalls', label: 'Overalls' },
  { id: 'hoodie', label: 'Hoodie' },
]
export const outfitColors: Choice<OutfitColor>[] = [
  { id: 'red', label: 'Red' },
  { id: 'purple', label: 'Purple' },
  { id: 'pink', label: 'Pink' },
  { id: 'blue', label: 'Blue' },
  { id: 'green', label: 'Green' },
  { id: 'yellow', label: 'Yellow' },
]
export const hats: Choice<Hat>[] = [
  { id: 'explorer', label: 'Explorer hat' },
  { id: 'sunhat', label: 'Sun hat' },
  { id: 'bow', label: 'Bow' },
  { id: 'flower', label: 'Flower' },
  { id: 'cap', label: 'Cap' },
  { id: 'none', label: 'No hat' },
]

/** The explorer every save had before looks existed. A save without a look keeps it. */
export const classicLook: Look = {
  body: 'boy',
  skin: 'tan',
  hair: 'short',
  hairColor: 'brown',
  outfit: 'explorer',
  color: 'red',
  hat: 'explorer',
}

const options = {
  body: bodies,
  skin: skins,
  hair: hairStyles,
  hairColor: hairColors,
  outfit: outfits,
  color: outfitColors,
  hat: hats,
} as const
export type Part = keyof typeof options
export const parts = Object.keys(options) as Part[]
export const choicesFor = (part: Part): readonly Choice<string>[] => options[part]

/** A saved look with every part checked. Anything unknown falls back to the classic explorer's part. */
export function restoreLook(raw: unknown): Look | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const look = { ...classicLook }
  const from = raw as Record<string, unknown>
  for (const part of parts) {
    const value = from[part]
    if (options[part].some((c) => c.id === value)) (look as Record<Part, string>)[part] = value as string
  }
  return look
}

/** A random look, for the Surprise me button. */
export function randomLook(pick: (n: number) => number = (n) => Math.floor(Math.random() * n)): Look {
  const look = { ...classicLook }
  for (const part of parts) (look as Record<Part, string>)[part] = options[part][pick(options[part].length)].id
  return look
}

export const sameLook = (a: Look, b: Look) => parts.every((p) => a[p] === b[p])
