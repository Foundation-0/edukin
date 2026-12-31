// A hint for the idea the child actually had. Each looks back at something in the picture or in the child's own notes,
// and asks a question, without saying which choice is right. Keyed by the words of the choice, because the choices are
// shuffled. A choice with no hint of its own gets the step's general one. Pure.
//
// Facts used here (the same sources as taxa.ts): rock from melt is locked-together crystals, usually of several kinds;
// sedimentary rock is loose bits pressed and glued; baking and squeezing hides shells and turns grains into crystals or
// lines them up in sheets; granite and basalt do not fizz in vinegar, limestone and marble do.
import type { RockTraits } from './types'

type Family = RockTraits['family']
/** What the look-closer steps have settled about this rock by the time the family question comes. */
interface RockNotes {
  family: Family
  /** The texture as the child's note has it. */
  look: string
  fizzes: boolean
}

/** Hints for the wrong families of one rock. The family that is right has none. */
export function familyHints({ family, look, fizzes }: RockNotes): Partial<Record<Family, string>> {
  const wrote = `You wrote "${look}".`,
    shells = /shell/.test(look),
    sheets = /sheet/.test(look)
  if (family === 'sedimentary')
    return {
      igneous: shells
        ? `Melted rock would destroy shells. ${wrote} Where do shells pile up?`
        : `Melted rock cools into crystals that lock together. ${wrote} Where do loose grains pile up?`,
      metamorphic: shells
        ? `Baking and squeezing hides the shells in a rock. ${wrote} Where do shells pile up?`
        : `Baking and squeezing turns loose grains into crystals. ${wrote} Where do loose grains pile up?`,
      mineral: `A mineral is one thing all through. ${wrote} Could loose bits have been pressed and glued together?`,
    }
  if (family === 'igneous')
    return {
      sedimentary: `Sedimentary rock is loose bits pressed together. ${wrote} Crystals grow. What could they have grown from?`,
      metamorphic: 'Squeezing often lines a rock up in stripes or sheets. You saw none here. What else could make crystals grow?',
      mineral: 'A mineral is one thing all through. This rock is many crystals of different kinds, locked together. What could they have grown from?',
    }
  if (family === 'metamorphic')
    return {
      igneous: sheets
        ? `Crystals from melted rock point every way. ${wrote} What could press a rock into sheets?`
        : fizzes
          ? 'Rock from melt hardly ever fizzes in vinegar. This one did, and so does limestone. What could turn limestone into crystals?'
          : `${wrote} What could change a rock without melting it?`,
      sedimentary: sheets
        ? `Pressed mud is soft and crumbles. ${wrote} What else could happen deep down to make hard sheets?`
        : `Sedimentary rock shows its loose bits. ${wrote} What could turn loose bits into crystals?`,
      mineral: sheets
        ? 'A mineral is one thing all through. These sheets hold many tiny grains, all lined up. What could line them up?'
        : 'That is a fair thought. It is nearly all one mineral. But what could turn limestone into crystals like these?',
    }
  return {
    igneous: 'Rock from melt is usually a mix of crystals. Do you see a mix here, or one thing all through?',
    sedimentary: 'Sedimentary rock is loose bits pressed together. Do you see bits here, or one thing all through?',
    metamorphic: 'A changed rock started as another rock. Do you see any old rock here, or one thing all through?',
  }
}

/** Needles or flat leaves. */
export const NEEDLE_HINTS: Record<string, string> = {
  Needles: 'A needle is thin and stiff, like a pin. Is there a wide part on this one?',
  'Flat leaves': 'A flat leaf has a wide part you could stroke. Is there a wide part here?',
}
/** The outline of a leaf, by the words of each shape. */
export const SHAPE_HINTS: Record<string, string> = {
  'Lobed, with rounded bumps': 'Look for big rounded bumps with gaps between them. Are there any here?',
  'Long and narrow': 'Imagine it lying on a ruler. Is it many times longer than it is wide?',
  'Triangle shaped': 'A triangle is widest at the bottom and straight at the sides. Where is this leaf widest?',
  'Round or blunt': 'Look at the tip, far from the stalk. Is it blunt, or does it come to a point?',
  'Oval with a point': 'Look at the tip, far from the stalk. Does it come to one neat point?',
}
/** The edge of a leaf. */
export const MARGIN_HINTS: Record<string, string> = {
  Smooth: 'Follow the edge with your finger. Does it stay level, or go in and out?',
  'Toothed like a saw': 'Teeth are small sharp points, all in a row. Can you find a row of them?',
  'Deeply lobed': 'Deep lobes cut far in toward the middle of the leaf. How far in does this edge go?',
}
/** The looks offered as wrong answers for a flower, by the flower each look belongs to. */
export const FLOWER_HINTS: Record<string, string> = {
  foxglove: 'Look for bells that hang from one tall spike, with spots inside. Can you find a bell?',
  daisy: 'Look for white rays in a ring, with a round yellow middle. Can you find both?',
  clover: 'Look for a round ball of tiny flowers, and leaves in threes. Can you find both?',
}
