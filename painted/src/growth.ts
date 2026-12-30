/** What stands in the bowl: x, y of its foot, and which design. Shade and room for each are told to the place here. */
import { blocks, shades } from './place'
export type Kind = 'old' | 'oak' | 'oak2' | 'lime' | 'lime2' | 'warm' | 'pine' | 'bent' | 'birch' | 'spruce' | 'spruce2' | 'berry' | 'bush' | 'bush2' | 'fern' | 'fern2' | 'reed' | 'reed2' | 'fox' | 'rock' | 'rock2' | 'rock3' | 'may'
export const plants: [Kind, number, number][] = [
  // on the heights
  ['spruce', 26, 236], ['spruce2', 58, 210], ['oak', 112, 168], ['bent', 196, 178], ['pine', 246, 110], ['birch', 404, 112], ['oak2', 478, 146], ['pine', 566, 224], ['spruce2', 596, 206], ['spruce', 628, 268], ['lime2', 566, 110], ['lime', 34, 96], ['spruce', 170, 72], ['warm', 430, 40], ['spruce2', 214, 40], ['bush', 372, 128], ['bush2', 268, 134],
  // on the ledges
  ['bent', 128, 372], ['fern', 62, 404], ['bush', 30, 412], ['may', 540, 396], ['fern', 494, 366], ['bush2', 594, 424], ['fern2', 452, 338], ['fern2', 196, 334],
  // in the bowl
  ['old', 520, 628], ['birch', 86, 600], ['birch', 116, 612], ['lime2', 590, 720], ['warm', 40, 720], ['spruce', 40, 624], ['spruce2', 598, 600],
  ['lime', 420, 906], ['oak2', 60, 950], ['oak', 620, 990], ['warm', 474, 992], ['oak', 190, 1000],
  // Where the path begins: a bush, a stone and ferns close it, and one sees that it comes from under them. Whoever goes away for a while (on the older page) still finds a gap.
  ['bush2', 566, 974], ['rock2', 588, 962], ['fern', 602, 972], ['fern2', 584, 980],
  ['rock', 196, 454], ['rock2', 500, 486], ['rock3', 238, 502], ['rock2', 374, 512], ['rock3', 430, 494], ['rock', 566, 560], ['rock3', 238, 640], ['rock2', 372, 742], ['rock3', 268, 826], ['rock', 96, 536], ['rock3', 352, 900], ['rock', 484, 734],
  ['fern', 168, 484], ['fern2', 488, 470], ['fern', 512, 500], ['fern2', 146, 498], ['fern', 70, 560], ['fern2', 552, 548], ['fern', 480, 646], ['fern2', 556, 652],
  ['reed', 250, 516], ['reed2', 230, 498], ['reed', 398, 506], ['reed2', 232, 576], ['reed', 298, 612], ['reed2', 366, 712], ['reed', 304, 748], ['reed2', 346, 792], ['reed', 262, 868], ['reed2', 336, 860],
  ['fox', 492, 532], ['fox', 150, 536], ['fox', 606, 790], ['bush', 118, 548], ['bush2', 590, 580], ['bush', 332, 948], ['bush2', 250, 960],
]
const SHADE: Partial<Record<Kind, [number, number, number]>> = { old: [70, 26, 26], oak: [44, 15, 16], oak2: [44, 15, 16], lime: [32, 12, 12], lime2: [30, 11, 12], warm: [34, 12, 12], pine: [28, 9, 14], bent: [28, 9, 14], birch: [26, 9, 12], spruce: [26, 10, 10], spruce2: [20, 8, 8], may: [24, 9, 8], bush: [20, 7, 5], bush2: [18, 7, 5], rock: [20, 8, 6], rock2: [15, 6, 5] }
const ROOM: Partial<Record<Kind, [number, number]>> = { old: [17, 8], oak: [9, 5], oak2: [9, 5], lime: [8, 5], lime2: [7, 5], warm: [8, 5], pine: [7, 4], bent: [7, 4], birch: [6, 4], spruce: [13, 7], spruce2: [11, 6], may: [6, 4], bush: [15, 6], bush2: [13, 6], rock: [18, 8], rock2: [13, 6], rock3: [9, 4], fox: [6, 3] }
for (const [k, x, y] of plants) { const s = SHADE[k], b = ROOM[k]; if (s) shades.push([x + s[2], y + 1, s[0], s[1]]); if (b) blocks.push([x, y, b[0], b[1]]) }

// His bench stands in the meadow, under the old oak.
blocks.push([450, 667, 27, 6])
