/** What a child may choose, and what it has chosen: kept in the browser under a name of its own, beside the memory of the valley. */
import { newLook, type Hat, type HairColor, type HairStyle, type Look, type Outfit, type OutfitColor, type Skin, type Veil } from '../child'
type L<T extends string> = [T, string, string?][]
export const SKINS: L<Skin> = [['light', 'Light', '#f3c9a2'], ['fair', 'Fair', '#e8b088'], ['tan', 'Tan', '#d89a66'], ['brown', 'Brown', '#ae7049'], ['deep', 'Deep', '#8a5437'], ['dark', 'Dark', '#5f392f']]
export const HAIRS: L<HairStyle> = [['short', 'Short'], ['curly', 'Curly'], ['long', 'Long'], ['braids', 'Braids'], ['ponytail', 'Ponytail'], ['pigtails', 'Pigtails'], ['buns', 'Buns']]
export const HAIRCOLORS: L<HairColor> = [['black', 'Black', '#2a2636'], ['brown', 'Brown', '#5c3e42'], ['ginger', 'Ginger', '#bc6236'], ['blonde', 'Blonde', '#d2a55e'], ['pink', 'Pink', '#cc7696'], ['purple', 'Purple', '#7e62a0'], ['blue', 'Blue', '#5a82a8'], ['mint', 'Mint', '#5a9a8a']]
export const OUTFITS: L<Outfit> = [['explorer', 'Cape'], ['jacket', 'Jacket'], ['kite', 'Tunic'], ['sundress', 'Dress'], ['overalls', 'Overalls'], ['hoodie', 'Hoodie']]
export const COLORS: L<OutfitColor> = [['red', 'Red', '#ca5039'], ['yellow', 'Yellow', '#d69f3e'], ['green', 'Green', '#468e72'], ['blue', 'Blue', '#4b80a4'], ['purple', 'Purple', '#7b5c9b'], ['pink', 'Pink', '#d0728e']]
export const HATS: L<Hat> = [['none', 'Nothing'], ['scarf', 'Headscarf'], ['sunhat', 'Sun hat'], ['explorer', 'Explorer hat'], ['cap', 'Cap'], ['bow', 'Bow'], ['flower', 'Flower']]
export const VEILS: L<Veil> = [['navy', 'Navy', '#3b4868'], ['blue', 'Blue', '#4b80a4'], ['teal', 'Teal', '#3a7f8c'], ['green', 'Green', '#468e72'], ['plum', 'Plum', '#6e4a76'], ['red', 'Red', '#ca5039']]
/** The colour a headscarf has as long as none was chosen: it goes with the clothes. */
export const veilOf = (l: Look): Veil => l.veil ?? ({ red: 'navy', purple: 'teal', pink: 'plum', blue: 'red', green: 'plum', yellow: 'blue' } as const)[l.color]
const KEY = 'valley-look', has = (list: L<string>, v: unknown) => list.some((q) => q[0] === v)
export const readLook = (): Look | null => {
  let o: any = null; try { o = JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { /* nothing is kept here */ }
  if (!o || !has(SKINS, o.skin) || !has(HAIRS, o.hair) || !has(HAIRCOLORS, o.hairColor) || !has(OUTFITS, o.outfit) || !has(COLORS, o.color) || !has(HATS, o.hat)) return null
  return { skin: o.skin, hair: o.hair, hairColor: o.hairColor, outfit: o.outfit, color: o.color, hat: o.hat, ...(has(VEILS, o.veil) ? { veil: o.veil } : {}), ...(o.body === 'girl' || o.body === 'boy' ? { body: o.body } : {}) }
}
export const keepLook = (l: Look) => { try { localStorage.setItem(KEY, JSON.stringify(l)) } catch { /* then it is known until the page is closed */ } }
export const lookNow = (): Look => readLook() ?? { ...newLook }
/** Another child altogether, by chance. */
export const anyLook = (): Look => { const of = <T extends string>(l: L<T>) => l[Math.floor(Math.random() * l.length)][0]; return { skin: of(SKINS), hair: of(HAIRS), hairColor: Math.random() < 0.75 ? of(HAIRCOLORS.slice(0, 4)) : of(HAIRCOLORS), outfit: of(OUTFITS), color: of(COLORS), hat: Math.random() < 0.4 ? 'none' : of(HATS), veil: of(VEILS), body: Math.random() < 0.5 ? 'girl' : 'boy' } }
