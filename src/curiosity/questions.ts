// Questions a companion wonders aloud near certain things. Each one invites the child to look and measure;
// none of them contains its answer. The investigation or pattern named by the key is what answers it.
import type { InvestigationId, PatternId, TaxonId } from '../living/types'

type Q = { ask: string; near: TaxonId[] }
const trees: TaxonId[] = ['oak', 'willow', 'birch', 'alder', 'apple', 'pine', 'spruce', 'beech', 'holly']
const rocks: TaxonId[] = ['granite', 'basalt', 'sandstone', 'limestone', 'marble', 'slate', 'quartz']

export const QUESTIONS: Partial<Record<InvestigationId | PatternId, Q>> = {
  // Investigations
  'tree-height': { ask: 'This tree is so tall. Could we find out how tall without climbing it?', near: trees },
  'tree-girth': { ask: 'How much wider is this trunk than your arms can reach? Is it old, do you think?', near: trees },
  'tree-rings': { ask: 'Does a tree keep a diary somewhere inside it?', near: ['oak', 'pine', 'spruce', 'beech'] },
  'tree-leaf': { ask: 'Look closely at the edge of one leaf. Smooth, or with little teeth? Why would that matter?', near: trees },
  'shrub-fruit': { ask: 'Why would a bush make something sweet and then let it go?', near: ['bramble', 'hazel', 'bilberry', 'dogrose', 'heather'] },
  'flower-visitors': { ask: 'Who comes to visit this flower? Let us count them for a little while.', near: ['clover', 'dandelion', 'daisy', 'foxglove', 'bluebell'] },
  'flower-look': { ask: 'What would you see if you looked at this flower really close?', near: ['clover', 'dandelion', 'daisy', 'foxglove', 'waterlily', 'bluebell', 'sundew'] },
  'fungus-look': { ask: 'Where did this mushroom come from? There was nothing here yesterday.', near: ['flyagaric', 'bracket', 'champignon'] },
  'rock-look': { ask: 'Are these specks and layers telling us how this stone was made?', near: rocks },
  'rock-scratch': { ask: 'Is this stone harder than a coin? Or softer than your fingernail?', near: rocks },
  'rock-acid': { ask: 'What happens if a drop of something sour lands on this stone?', near: ['limestone', 'marble', 'sandstone', 'granite', 'flowstone'] },
  'water-speed': { ask: 'How fast is the river going? Faster than you walk?', near: ['river'] },
  'water-temp': { ask: 'Is the water warmer or colder than the air today? Dip the thermometer and see.', near: ['river', 'pond'] },
  'air-temp': { ask: 'Does the air feel the same everywhere you stand? Where is it warmest?', near: ['cottage', 'bridge', 'fence', 'signpost'] },
  'shadow-bearing': { ask: 'Where does your shadow point right now? Will it point there later?', near: ['cottage', 'signpost', 'standingstone', 'fence'] },
  'stone-sight': { ask: 'Do these stones stand in a line on purpose? What are they looking at?', near: ['standingstone'] },
  'thunder-time': { ask: 'The light came first and the bang came after. What happens in between?', near: ['cottage', 'signpost', 'fence', 'bridge'] },
  'compass-swing': { ask: 'The needle will not sit still near this stone. What is tugging it?', near: ['magnetite'] },
  'wheel-turns': { ask: 'How many times does the wheel go round in the time it takes to count to thirty?', near: ['waterwheel', 'millrace'] },
  'log-count': { ask: 'Lift the edge of the log. Who lives underneath, and where do they sit?', near: ['deadlog'] },
  'pond-dip': { ask: 'What swims in the pond this month? Let us dip the net and look in the tray.', near: ['pond', 'reed'] },
  'moss-squeeze': { ask: 'This moss is soaked. How much water is hiding in a handful?', near: ['sphagnum'] },
  'drip-time': { ask: 'Drip. Wait. Drip. Is the wait always the same?', near: ['flowstone'] },
  // Patterns
  'noon-shadow': { ask: 'When is your shadow shortest? Does it always point the same way?', near: ['cottage', 'signpost', 'standingstone'] },
  'one-sun': { ask: 'Tall tree, short tree, one Sun. Do their shadows have something in common?', near: trees },
  'thirsty-trees': { ask: 'Why do some trees crowd the riverbank while others stand far away?', near: ['willow', 'alder', 'oak', 'birch'] },
  'thin-years': { ask: 'Do all the years in a tree look the same inside?', near: ['oak', 'pine', 'spruce', 'beech'] },
  'cooler-ridge': { ask: 'Is the top of the ridge the same temperature as the meadow below?', near: ['standingstone', 'pine', 'spruce'] },
  'sun-and-shade': { ask: 'Stand in the sun, then in the shade. Which feels warmer, and by how much?', near: ['cottage', 'oak', 'beech', 'bracket'] },
  'fast-outside': { ask: 'The river bends here. Is the water in a hurry on the outside of the bend?', near: ['river', 'willow', 'alder'] },
  'rock-families': { ask: 'Some of these stones look like cousins. How would you sort them into families?', near: rocks },
  'fizzing-stone': { ask: 'Do some stones have something in common that you cannot see?', near: ['limestone', 'marble', 'sandstone', 'granite'] },
  'after-rain': { ask: 'The river looks different after a rainy week. Does it run at the same speed?', near: ['river', 'willow'] },
  'warm-wings': { ask: 'Are there more insects on a warm day or a cool one?', near: ['clover', 'dandelion', 'daisy', 'foxglove'] },
  'long-winter-shadow': { ask: 'Do shadows in winter look the same as shadows in summer at noon?', near: ['cottage', 'standingstone', 'signpost'] },
  'stone-calendar': { ask: 'Where does the Sun come up behind these stones, on different days of the year?', near: ['standingstone'] },
  'thunder-distance': { ask: 'Some storms bang soon after the flash and some much later. What could that mean?', near: ['oak', 'magnetite'] },
  'cold-air-pools': { ask: 'Where does the cold air go at dawn? Down low, or up high?', near: ['pond', 'reed', 'river'] },
  'damp-and-dark': { ask: 'Do small creatures like a wet log or a dry one? Do they like light?', near: ['deadlog', 'bracket', 'sphagnum'] },
  'wheel-and-rain': { ask: 'Does the wheel turn the same speed in a dry week and a wet week?', near: ['waterwheel', 'millrace', 'river'] },
}
