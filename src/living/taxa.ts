// The kinds of things that exist in the valley, with facts a player can repeat and trait numbers the
// specimens, investigations and field book all read. Pure data: no DOM, no logic beyond lookups.
//
// Every fact below was checked against the page in `sources`. Where a trait number has no published value
// (growth constants, per-species girth rates, tolerances) the comment next to it says what it rests on.
// Days of year count from 1 January = 0 on a 365 day calendar (March 1 = 59, June 1 = 151, September 1 = 243).
import type { SpecimenKind, Source, Taxon, TaxonId } from './types'

const s = (label: string, url: string): Source => ({ label, url })
const WT = 'Woodland Trust'
const ATI = 'Woodland Trust, Ancient Tree Inventory'
const tree = (slug: string, name: string) =>
  s(
    `${WT}, ${name}`,
    `https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/${slug}`,
  )
const plant = (slug: string, name: string) =>
  s(`${WT}, ${name}`, `https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/${slug}`)
const ati = (slug: string, name: string) =>
  s(`${ATI}, ${name}`, `https://ati.woodlandtrust.org.uk/how-to-record/species-guides/${slug}/`)

const girthRule = s(
  `${WT}, Outdoor learning resource pack`,
  'https://www.woodlandtrust.org.uk/media/43645/outdoor-learning-resource-pack.pdf',
)
const mohs = s('Geology.com, Mohs Hardness Scale', 'https://geology.com/minerals/mohs-hardness-scale.shtml')
const npsIgneous = s(
  'National Park Service, Igneous rocks',
  'https://www.nps.gov/subjects/geology/igneous.htm',
)
const npsSed = s(
  'National Park Service, Sedimentary rocks',
  'https://www.nps.gov/subjects/geology/sedimentary.htm',
)
const npsMeta = s(
  'National Park Service, Metamorphic rocks',
  'https://www.nps.gov/subjects/geology/metamorphic.htm',
)
const density = s(
  'Engineering ToolBox, Solids densities',
  'https://www.engineeringtoolbox.com/density-solids-d_1265.html',
)

export const taxa: Record<TaxonId, Taxon> = {
  // ---------- Trees ----------
  oak: {
    id: 'oak',
    kind: 'tree',
    common: 'English oak',
    scientific: 'Quercus robur',
    unknown: 'Unidentified tree',
    summary: 'A big, slow tree with lobed leaves and acorns that hang on long stalks.',
    facts: [
      'Oaks in the UK can support more than 2,300 different species, from insects to birds and fungi.',
      'English oak leaves are about 10 cm long with deep lobes and almost no stalk. Its acorns hang on long stalks.',
      'Oak timber is among the hardest and most durable in the world.',
      'An oak may live for 1,000 years, though 600 is more typical on many sites.',
    ],
    sources: [tree('english-oak', 'English oak'), ati('oak', 'Oak'), girthRule],
    tree: {
      group: 'broadleaf',
      evergreen: false,
      leaf: 'lobed',
      margin: 'lobed',
      bark: 'grey-brown and deeply furrowed', // furrowed bark is common knowledge, not on the WT page
      seed: 'acorn',
      maxHeight: 30, // WT: 20 to 40 m; middle of that range
      k: 0.012, // not published; chosen so 100 years gives about 22 m, 300 years about 29 m
      girthRate: 2.2, // WT school rule is 2.5 cm a year for an average tree; oak is slower once mature (ATI: 6 m at 400 years)
      maxAge: 600, // ATI: 600 typical on many sites, up to 1,000
      wetTolerance: 0.4, // not published; moderate
      coldTolerance: 0.5, // not published; moderate
    },
  },
  willow: {
    id: 'willow',
    kind: 'tree',
    common: 'White willow',
    scientific: 'Salix alba',
    unknown: 'Unidentified tree',
    summary: 'A tall tree with silvery leaves that grows right beside rivers and streams.',
    facts: [
      'White willow is the largest willow, with mature trees up to 25 m tall.',
      'It grows on wet ground such as river and stream sides.',
      'The underside of its slender leaves is covered in fine, silvery-white hairs.',
      'Aspirin was developed from salicin, a chemical found in willow bark.',
    ],
    sources: [tree('white-willow', 'White willow')],
    tree: {
      group: 'broadleaf',
      evergreen: false,
      leaf: 'narrow',
      margin: 'toothed', // WT does not give the edge; white willow leaves are finely toothed
      bark: 'grey-brown with deep fissures',
      seed: 'tiny seeds with white down in capsules',
      maxHeight: 25, // WT
      k: 0.05, // not published; willows are fast growers, about 16 m at 20 years
      girthRate: 3.5, // not published; faster than the 2.5 cm average
      maxAge: 100, // not published
      wetTolerance: 1, // WT: grows on wet ground such as river sides
      coldTolerance: 0.4, // not published
    },
  },
  birch: {
    id: 'birch',
    kind: 'tree',
    common: 'Silver birch',
    scientific: 'Betula pendula',
    unknown: 'Unidentified tree',
    summary: 'A slender tree with white bark that peels like paper and small triangular leaves.',
    facts: [
      'Silver birch bark is white and peels in thin layers like tissue paper. It turns black and rugged at the base.',
      'It supports more than 300 insect species.',
      'Its leaves are small and triangular with a toothed edge.',
      'Fly agaric toadstools and birch polypore brackets grow with birch trees.',
    ],
    sources: [tree('silver-birch', 'Silver birch')],
    tree: {
      group: 'broadleaf',
      evergreen: false,
      leaf: 'triangular',
      margin: 'toothed',
      bark: 'white and papery, black and rugged at the base',
      seed: 'tiny winged seeds in catkins',
      maxHeight: 25, // WT: 25 m in its tree guide, 30 m on its species page
      k: 0.05, // not published; fast early growth, about 16 m at 20 years
      girthRate: 2.5, // WT school average
      maxAge: 80, // not published
      wetTolerance: 0.3, // not published; WT says it thrives in dry woodlands and heaths
      coldTolerance: 0.7, // not published; WT: grows from Spain to Lapland
    },
  },
  alder: {
    id: 'alder',
    kind: 'tree',
    common: 'Common alder',
    scientific: 'Alnus glutinosa',
    unknown: 'Unidentified tree',
    summary: 'A dark tree of wet ground whose seeds sit in small woody cones.',
    facts: [
      'Alder is the only British native deciduous tree that makes cones.',
      'It prefers moist ground near rivers, ponds and marshes.',
      'Its roots work with a bacterium that takes nitrogen from the air, so it can grow in poor soil.',
      'Alder wood stays durable when kept wet. Much of Venice is built on alder piles.',
    ],
    sources: [tree('alder', 'Alder'), ati('alder', 'Alder')],
    tree: {
      group: 'broadleaf',
      evergreen: false,
      leaf: 'round',
      margin: 'toothed', // WT: leaves have serrated edges and a rounded or notched tip
      bark: 'dark and fissured',
      seed: 'small woody cone',
      maxHeight: 28, // WT
      k: 0.045, // not published
      girthRate: 2.8, // not published; a quick grower
      maxAge: 150, // ATI: 150 or less is typical on lowland sites (WT species page says about 60)
      wetTolerance: 0.95, // WT handbook rates it highly tolerant of waterlogging
      coldTolerance: 0.5, // not published
    },
  },
  apple: {
    id: 'apple',
    kind: 'tree',
    common: 'Apple',
    scientific: 'Malus domestica',
    unknown: 'Unidentified tree',
    summary: 'An orchard tree with white spring blossom and apples to pick in autumn.',
    facts: [
      'Domestic apples have more than 6,000 varieties. Their wild ancestor still grows in Central Asia.',
      'Most apple varieties need pollen from a different apple tree nearby to set fruit.',
      'Apple trees are covered in white flowers in mid and late spring.',
      'The apple variety Spartan can be picked in early October.',
    ],
    sources: [
      tree('crab-apple', 'Crab apple'),
      s('RHS, Apple growing guide', 'https://www.rhs.org.uk/fruit/apples/grow-your-own'),
      s(
        'RHS, Malus domestica Spartan',
        'https://www.rhs.org.uk/plants/84790/malus-domestica-spartan-d/details',
      ),
    ],
    tree: {
      group: 'broadleaf',
      evergreen: false,
      leaf: 'oval',
      margin: 'toothed', // not on the pages opened
      bark: 'grey-brown and scaly',
      seed: 'apple',
      maxHeight: 6, // RHS: Spartan 4 to 8 m; semi-dwarf rootstocks up to 4 m
      k: 0.06, // not published
      girthRate: 1.8, // not published; slower than the 2.5 cm average for a small tree
      maxAge: 80, // WT: crab apple lives up to 100 years; cultivated trees assumed a little less
      wetTolerance: 0.3, // not published
      coldTolerance: 0.4, // not published
    },
  },
  pine: {
    id: 'pine',
    kind: 'tree',
    common: 'Scots pine',
    scientific: 'Pinus sylvestris',
    unknown: 'Unidentified tree',
    summary: 'An evergreen with blue-green needles in pairs and an orange-brown upper trunk.',
    facts: [
      'Scots pine is the only truly native pine in the UK.',
      'Its needles grow in pairs and stay on the tree all year.',
      'Mature bark is reddish near the crown and brown near the base.',
      'Scots pine supports around 1,600 species. 215 of them live only on this tree.',
    ],
    sources: [tree('scots-pine', 'Scots pine'), ati('scots-pine', 'Scots pine')],
    tree: {
      group: 'conifer',
      evergreen: true,
      leaf: 'needle-pairs',
      margin: 'smooth',
      bark: 'orange-brown and scaly, reddish toward the crown',
      seed: 'cone',
      maxHeight: 35, // WT
      k: 0.016, // not published; about 20 m at 50 years
      girthRate: 2.2, // not published; a little under the 2.5 cm average
      maxAge: 250, // ATI: 250 typical on many sites, up to 500 (WT says up to 700)
      wetTolerance: 0.2, // not published; WT says it thrives on heathland
      coldTolerance: 0.9, // not published; native to the Scottish Highlands
    },
  },
  spruce: {
    id: 'spruce',
    kind: 'tree',
    common: 'Norway spruce',
    scientific: 'Picea abies',
    unknown: 'Unidentified tree',
    summary: 'A dark, cone-shaped evergreen with square needles and long hanging cones.',
    facts: [
      'Norway spruce can reach 40 m tall and live for up to 1,000 years.',
      'Its needles are square-shaped and pointed, and they smell sweet.',
      'Its cones hang down, and red squirrels eat them.',
      'It is the usual Christmas tree. Prince Albert helped make the custom popular in Britain.',
    ],
    sources: [tree('norway-spruce', 'Norway spruce')],
    tree: {
      group: 'conifer',
      evergreen: true,
      leaf: 'needle-single',
      margin: 'smooth',
      bark: 'coppery grey-brown when young, purple-brown and cracked with age',
      seed: 'hanging cone',
      maxHeight: 40, // WT
      k: 0.02, // not published; WT calls it fast-growing, about 25 m at 50 years
      girthRate: 3, // not published; fast-growing
      maxAge: 300, // WT says up to 1,000; typical stands in the valley are assumed far younger
      wetTolerance: 0.4, // not published
      coldTolerance: 0.95, // not published; WT says it grows in mountainous parts of Europe
    },
  },

  // ---------- Shrubs ----------
  bramble: {
    id: 'bramble',
    kind: 'shrub',
    common: 'Bramble',
    scientific: 'Rubus fruticosus',
    unknown: 'Unidentified shrub',
    summary: 'A thorny, arching shrub that makes blackberries late in summer.',
    facts: [
      'Bramble stems arch up to two metres or more and are covered in hooked thorns.',
      'Blackberries ripen from green through red to deep purple and finally black.',
      'Foxes, badgers and small birds eat the berries and carry the seeds away.',
      'Grass snakes often shelter in bramble.',
    ],
    sources: [
      plant('bramble', 'Bramble'),
      s(`${WT}, Foraging in September`, 'https://www.woodlandtrust.org.uk/blog/foraging-in-september/'),
    ],
    shrub: {
      flowers: [151, 272], // WT: June to September
      fruit: [205, 280], // WT: ripe from late July; picking runs from late July to early October
      fruitName: 'blackberry',
      edible: true,
      thorny: true,
      pollination: 'insect',
    },
  },
  hazel: {
    id: 'hazel',
    kind: 'shrub',
    common: 'Hazel',
    scientific: 'Corylus avellana',
    unknown: 'Unidentified shrub',
    summary: 'A bendy, many-stemmed shrub with round hairy leaves and nuts in autumn.',
    facts: [
      'Hazel catkins hang in clusters from mid-February, before the leaves open. The wind carries its pollen, so its catkins make no nectar for insects.',
      'Most ripe hazelnuts are found in September and October.',
      'Dormice eat the nuts to fatten up for hibernation.',
      'Hazel can be coppiced, cut to the ground so that it regrows. Coppiced hazel can live for several hundred years.',
    ],
    sources: [
      tree('hazel', 'Hazel'),
      s(
        `${WT}, Hazelnuts: where and when to forage`,
        'https://www.woodlandtrust.org.uk/blog/2019/08/hazelnuts-where-and-when-to-forage/',
      ),
    ],
    shrub: {
      flowers: [45, 90], // WT: male catkins from mid-February; the end date is an estimate (about the end of March)
      fruit: [243, 303], // WT: September and October
      fruitName: 'hazelnut',
      edible: true,
      thorny: false,
      pollination: 'wind', // catkins are wind-pollinated and offer no nectar (WT hazel page)
    },
  },
  bilberry: {
    id: 'bilberry',
    kind: 'shrub',
    common: 'Bilberry',
    scientific: 'Vaccinium myrtillus',
    unknown: 'Unidentified shrub',
    summary: 'A low shrub of cool, high ground with small blue berries.',
    facts: [
      'Bilberry grows only 20 to 60 cm tall.',
      'It lives in dry woodland, heathland and moorland, mostly in the north and west of Britain.',
      'Its fruit looks like a small blueberry and ripens from about the start of July into August and September.',
      'Black grouse, red deer and pine martens all feed on it.',
    ],
    sources: [
      plant('bilberry', 'Bilberry'),
      s(`${WT}, Foraging in July`, 'https://woodlandtrust.org.uk/blog/2021/07/foraging-in-july'),
    ],
    shrub: {
      flowers: [90, 181], // WT: April to June
      fruit: [181, 272], // WT: ripe from around the start of July into August and September
      fruitName: 'bilberry',
      edible: true,
      thorny: false,
      pollination: 'insect',
    },
  },
  dogrose: {
    id: 'dogrose',
    kind: 'shrub',
    common: 'Dog rose',
    scientific: 'Rosa canina',
    unknown: 'Unidentified shrub',
    summary: 'A hedge shrub with pink flowers in summer and red hips in autumn.',
    facts: [
      'Dog rose can grow up to 3 m tall when it has something to climb.',
      'Its large pink or white flowers have five petals and many stamens.',
      'Its prickles are strongly hooked.',
      'The red hips are 15 to 20 mm long and rich in vitamin C. Blackbirds, redwings and waxwings eat them.',
    ],
    sources: [plant('dog-rose', 'Dog rose')],
    shrub: {
      flowers: [120, 242], // WT: May to August
      fruit: [243, 303], // WT: hips ripen around September and October
      fruitName: 'rose hip',
      edible: true,
      thorny: true,
      pollination: 'insect',
    },
  },

  // ---------- Flowers ----------
  clover: {
    id: 'clover',
    kind: 'flower',
    common: 'Red clover',
    scientific: 'Trifolium pratense',
    unknown: 'Unidentified flower',
    summary: 'A meadow plant with round pink heads that bumblebees love.',
    facts: [
      'Red clover flowers from May to October and grows up to 40 cm tall.',
      'Its roots fix nitrogen, which is why farmers have long grown it to enrich soil.',
      'All kinds of bumblebees visit it, as do honeybees and the common carder bee.',
      'It is a traditional plant of hay meadows.',
    ],
    sources: [
      s(
        'Wildlife Trusts, Red clover',
        'https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/red-clover',
      ),
      s('RHS, Trifolium pratense', 'https://www.rhs.org.uk/plants/48388/trifolium-pratense/details'),
    ],
    flower: {
      flowers: [120, 303], // RHS and Wildlife Trusts: May to October
      colour: 'pink', // the pages opened do not give a colour
      pollinators: ['bumblebees', 'honeybees', 'common carder bees'],
      dispersal: 'gravity', // not on the pages opened
      special: 'Its roots work with bacteria that fix nitrogen from the air, which feeds the soil.',
    },
  },
  dandelion: {
    id: 'dandelion',
    kind: 'flower',
    common: 'Dandelion',
    scientific: 'Taraxacum officinale',
    unknown: 'Unidentified flower',
    summary: 'A yellow flower that turns into a ball of parachute seeds.',
    facts: [
      'A dandelion head has over a hundred tiny flowers, and each becomes a seed.',
      'Wind can carry the seeds up to 500 m from the parent plant.',
      'Its early flowers feed bees and butterflies when little else is in bloom.',
      'Break the stem and it drips milky white sap.',
    ],
    sources: [
      s('RHS, Dandelion', 'https://www.rhs.org.uk/weeds/dandelion'),
      s(
        'Wildlife Trusts, Common dandelion',
        'https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/common-dandelion',
      ),
    ],
    flower: {
      flowers: [59, 303], // RHS: March to October
      colour: 'yellow',
      pollinators: ['bees', 'butterflies'],
      dispersal: 'wind',
      special: 'Each seed hangs under its own downy parachute, so the wind carries it away.',
    },
  },
  daisy: {
    id: 'daisy',
    kind: 'flower',
    common: 'Oxeye daisy',
    scientific: 'Leucanthemum vulgare',
    unknown: 'Unidentified flower',
    summary: 'A tall daisy with white petals around a bright yellow centre.',
    facts: [
      'Each flower head is 3 to 5 cm wide with white petals around a yellow centre.',
      'The yellow centre is made of many tiny flowers that hold nectar.',
      'Butterflies, bees and hoverflies all visit it.',
      'It grows in grassland, on verges and at the edges of woods, and flowers from May to September.',
    ],
    sources: [plant('oxeye-daisy', 'Oxeye daisy')],
    flower: {
      flowers: [120, 272], // WT: May to September
      colour: 'white',
      pollinators: ['butterflies', 'bees', 'hoverflies'],
      dispersal: 'gravity', // not on the page opened
      special:
        'A ring of white ray flowers surrounds a disc of tiny yellow ones, and every one of them is a whole flower.',
    },
  },
  foxglove: {
    id: 'foxglove',
    kind: 'flower',
    common: 'Foxglove',
    scientific: 'Digitalis purpurea',
    unknown: 'Unidentified flower',
    summary: 'A tall flower spike that grows where woods open out and along hedgerows.',
    facts: [
      'A foxglove can grow up to 2 m tall.',
      'It flowers from June to September.',
      'Long-tongued bees, such as the common carder bee, feed on its pollen.',
      'It is poisonous if eaten.',
    ],
    sources: [plant('foxglove', 'Foxglove')],
    flower: {
      flowers: [151, 272], // WT: June to September
      colour: 'purple', // the page opened does not give a colour
      pollinators: ['bumblebees', 'common carder bees'],
      dispersal: 'gravity', // not on the page opened
      special: 'It is poisonous if eaten, and long-tongued bees reach its pollen.',
    },
  },
  waterlily: {
    id: 'waterlily',
    kind: 'flower',
    common: 'White water lily',
    scientific: 'Nymphaea alba',
    unknown: 'Unidentified flower',
    summary: 'A flower of still or slow water whose round leaves float on the surface.',
    facts: [
      'It is the UK’s largest flower, up to 20 cm across.',
      'Its floating leaves can be up to 30 cm across.',
      'It roots in mud, in water that can be up to 5 m deep.',
      'It grows in still or slow-moving water and flowers from June to August.',
    ],
    sources: [
      s(
        'Wildlife Trusts, White water lily',
        'https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/white-water-lily',
      ),
    ],
    flower: {
      flowers: [151, 242], // Wildlife Trusts: June to August
      colour: 'white',
      pollinators: ['insects'], // the page says only that it gives early nectar for insects
      dispersal: 'water', // not on the page opened
      special: 'Its leaves float on the surface while the stems reach down to roots in the mud.',
    },
  },

  // ---------- Fungi ----------
  flyagaric: {
    id: 'flyagaric',
    kind: 'fungus',
    common: 'Fly agaric',
    scientific: 'Amanita muscaria',
    unknown: 'Unidentified toadstool',
    summary: 'A red toadstool with white spots that grows under birch, pine and spruce.',
    facts: [
      'Fly agaric is poisonous and should never be eaten.',
      'Its threads wrap around tree roots and pass nutrients to the tree. The tree gives the fungus sugars in return.',
      'It grows with birch, pine and spruce. Birch is its most common partner.',
      'The cap can be 8 to 20 cm across. You see it from August to November.',
    ],
    sources: [
      s('Wildlife Trusts, Fly agaric', 'https://www.wildlifetrusts.org/wildlife-explorer/fungi/fly-agaric'),
      s(
        `${WT}, Fly agaric`,
        'https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/fungi-and-lichens/fly-agaric',
      ),
    ],
    fungus: {
      role: 'mycorrhizal',
      partners: ['birch', 'pine', 'spruce'],
      moisture: 0.5, // not published; toadstools need damp soil and 0.5 is a game threshold
      poisonous: true,
    },
  },
  bracket: {
    id: 'bracket',
    kind: 'fungus',
    common: 'Birch polypore',
    scientific: 'Fomitopsis betulina',
    unknown: 'Unidentified bracket',
    summary: 'A shelf-shaped fungus that breaks down old birch wood.',
    facts: [
      'Birch polypore grows only on birch trees.',
      'The leathery bracket is 10 to 20 cm across and can be seen all year.',
      'It is nicknamed the razorstrop fungus, because people once sharpened knives and razors on its surface.',
    ],
    sources: [
      s(
        'Kent Wildlife Trust, Birch polypore',
        'https://www.kentwildlifetrust.org.uk/wildlife-explorer/fungi/birch-polypore',
      ),
    ],
    fungus: {
      role: 'decomposer',
      partners: ['birch'], // the source names only birch, so the valley grows it on nothing else
      moisture: 0, // the source says it can be seen all year
      poisonous: false, // the page does not say it is poisonous
    },
  },

  // ---------- Rocks and minerals ----------
  granite: {
    id: 'granite',
    kind: 'rock',
    common: 'Granite',
    unknown: 'Unknown rock',
    summary: 'A hard rock with big crystals, made from magma that cooled slowly underground.',
    facts: [
      'Granite forms from magma that cooled slowly below the surface, so its crystals are big enough to see.',
      'It is made mainly of quartz and feldspar, with dark flecks of mica and other minerals.',
      'Granite is usually red, pink, grey or white.',
      'It is harder than marble.',
    ],
    sources: [s('Geology.com, Granite', 'https://geology.com/rocks/granite.shtml'), npsIgneous, density],
    rock: {
      family: 'igneous',
      hardness: 6.5, // Geology Science: Mohs 6 to 7 (quartz 7, feldspar 6); the middle of the range
      fizzes: false,
      texture: 'coarse crystals',
      layered: false,
      fossils: false,
      density: 2.7, // Engineering ToolBox 2.6 to 2.8; Geology Science 2.60 to 2.75
      origin: 'Magma cooled slowly underground and grew big crystals.',
    },
  },
  basalt: {
    id: 'basalt',
    kind: 'rock',
    common: 'Basalt',
    unknown: 'Unknown rock',
    summary: 'A dark, fine-grained rock from lava that cooled quickly.',
    facts: [
      'Basalt is the most common volcanic rock on Earth.',
      'Most fresh basalt is dark grey to black, and it often weathers to yellow-brown.',
      'Its crystals are too small to see, because lava cools quickly on the surface.',
      'Cooling basalt can crack into six-sided columns.',
    ],
    sources: [
      s('Geology.com, Basalt', 'https://geology.com/rocks/basalt.shtml'),
      s('Geology Science, Basalt', 'https://geologyscience.com/rocks/basalt/'),
      npsIgneous,
    ],
    rock: {
      family: 'igneous',
      hardness: 6, // Geology Science: minerals Mohs about 5 to 7; the middle value
      fizzes: false,
      texture: 'fine crystals',
      layered: false,
      fossils: false,
      density: 2.9, // Geology Science 2.8 to 3.1 for dense basalt; Engineering ToolBox 2.4 to 3.1
      origin: 'Lava cooled quickly at the surface, so its crystals stayed tiny.',
    },
  },
  sandstone: {
    id: 'sandstone',
    kind: 'rock',
    common: 'Sandstone',
    unknown: 'Unknown rock',
    summary: 'A gritty rock made of sand grains pressed and glued together in layers.',
    facts: [
      'Sandstone is made of sand grains between 1/16 and 2 mm across.',
      'Rivers usually carry the sand to where it settles.',
      'Quartz is the most common grain, because it is hard and survives the journey.',
      'A cement between the grains holds the rock together.',
    ],
    sources: [s('Geology.com, Sandstone', 'https://geology.com/rocks/sandstone.shtml'), npsSed, density],
    rock: {
      family: 'sedimentary',
      hardness: 6, // not published for the rock as a whole; its quartz grains are 7 but a weakly cemented surface wears away
      fizzes: false,
      texture: 'sand grains',
      layered: true,
      fossils: false, // the pages opened do not mention fossils in sandstone
      density: 2.3, // Engineering ToolBox: 2.1 to 2.4
      origin: 'Sand grains were buried, pressed and cemented into rock.',
    },
  },
  limestone: {
    id: 'limestone',
    kind: 'rock',
    common: 'Limestone',
    unknown: 'Unknown rock',
    summary: 'A pale rock made of shells and chalky mud that fizzes in acid.',
    facts: [
      'Most limestone is made of shell and skeleton fragments that piled up on the sea floor.',
      'It is mostly calcite, a calcium carbonate mineral, and it fizzes in acid.',
      'Limestone often holds fossils of sea animals such as brachiopods, crinoids and molluscs.',
      'It forms in layers called beds.',
    ],
    sources: [
      s('Geology.com, Limestone', 'https://geology.com/rocks/limestone.shtml'),
      npsSed,
      mohs,
      density,
    ],
    rock: {
      family: 'sedimentary',
      hardness: 3, // calcite is 3 on the Mohs scale (Geology.com)
      fizzes: true,
      texture: 'shelly grains',
      layered: true,
      fossils: true,
      density: 2.7, // Engineering ToolBox: 2.7 to 2.8
      origin: 'Shells and calcium carbonate settled in warm seas and hardened into rock.',
    },
  },
  marble: {
    id: 'marble',
    kind: 'rock',
    common: 'Marble',
    unknown: 'Unknown rock',
    summary: 'Limestone that heat and pressure changed into a sparkly rock of tiny crystals.',
    facts: [
      'Marble forms when limestone is changed by heat and pressure.',
      'It is mainly calcite, so it reacts with acid like limestone does.',
      'Its tiny interlocking crystals give a sugary sparkle.',
      'As it grows, marble hides the fossils and layers of the limestone it came from.',
    ],
    sources: [s('Geology.com, Marble', 'https://geology.com/rocks/marble.shtml'), npsMeta, density],
    rock: {
      family: 'metamorphic',
      hardness: 3, // Geology.com: hardness of three on the Mohs scale
      fizzes: true,
      texture: 'sugary crystals',
      layered: false,
      fossils: false, // Geology.com: metamorphism obscures the original fossils
      density: 2.7, // Engineering ToolBox: 2.6 to 2.8
      origin: 'Limestone was baked and squeezed until its grains grew into interlocking crystals.',
      parent: 'limestone',
    },
  },
  slate: {
    id: 'slate',
    kind: 'rock',
    common: 'Slate',
    unknown: 'Unknown rock',
    summary: 'A dark, fine rock that splits into flat sheets.',
    facts: [
      'Slate is made when heat and sideways squeezing change mudstone or shale.',
      'Its tiny flat mineral grains line up, so it splits into thin, flat sheets.',
      'Most slate that is mined goes into roofing.',
    ],
    sources: [
      s('Geology.com, Slate', 'https://geology.com/rocks/slate.shtml'),
      s('Geology Science, Slate', 'https://geologyscience.com/rocks/metamorphic-rocks/slate/'),
      npsMeta,
    ],
    rock: {
      family: 'metamorphic',
      hardness: 4, // no single value exists (Geology Science); 4 puts it between a copper coin and a steel nail
      fizzes: false,
      texture: 'flat sheets',
      layered: true, // thin sheets split from the mudstone beds, so the face shows stripes running one way
      fossils: false,
      density: 2.8, // Engineering ToolBox: 2.6 to 3.3
      origin: 'Mudstone was squeezed and warmed until its tiny grains lined up in sheets.',
      parent: 'mudstone',
    },
  },
  quartz: {
    id: 'quartz',
    kind: 'rock',
    common: 'Quartz',
    unknown: 'Unknown mineral',
    summary: 'A hard, glassy mineral that can grow into clear crystals.',
    facts: [
      'Quartz is one of the most common minerals in Earth’s crust. Only the feldspars are more common.',
      'It is made of silicon and oxygen, written SiO2.',
      'Quartz has a Mohs hardness of 7.',
      'Clear quartz is called rock crystal, and quartz comes in almost every colour.',
    ],
    sources: [s('Geology.com, Quartz', 'https://geology.com/minerals/quartz.shtml'), mohs, density],
    rock: {
      family: 'mineral',
      hardness: 7, // Geology.com
      fizzes: false,
      texture: 'glassy',
      layered: false,
      fossils: false,
      density: 2.65, // Engineering ToolBox 2.65; Geology.com 2.6 to 2.7
      origin:
        'Quartz crystallises from hot, silica-rich water and melt, so it is found in granite and in veins.',
    },
  },

  // ---------- Water ----------
  river: {
    id: 'river',
    kind: 'water',
    common: 'River',
    unknown: 'Running water',
    summary: 'Water flowing downhill, fastest on the outside of a bend.',
    facts: [
      'On a bend the water on the outer edge moves faster than on the inner edge.',
      'The fast outside water wears the bank away. This eroded bank is called a cut bank.',
      'Slow water on the inside of a bend drops sand and builds up a point bar.',
      'After about 2 inches of rain, one USGS-measured creek carried about 154 times more water by 10 am than at midnight.',
    ],
    sources: [
      s('National Park Service, Meandering stream', 'https://www.nps.gov/articles/meandering-stream.htm'),
      s(
        'USGS, How much water flows during a storm?',
        'https://www.usgs.gov/water-science-school/science/how-much-water-flows-during-a-storm',
      ),
    ],
  },

  // ---------- Structures ----------
  cottage: {
    id: 'cottage',
    kind: 'structure',
    common: 'Cottage',
    unknown: 'Building',
    summary: 'A small home whose chimney pulls fresh air through the fire.',
    facts: [
      'Hot gases in a chimney are less dense, so they rise and draw air in from below. This is called the chimney effect.',
      'A fire needs fuel, heat and oxygen. Take away any one and it goes out.',
      'At least 16 percent of the air must be oxygen for a fire to start.',
    ],
    sources: [
      s(
        'US Department of Energy, Furnace pressure controllers',
        'https://www.energy.gov/sites/prod/files/2014/05/f16/furnace_press_control_process_htgts6.pdf',
      ),
      s(
        'National Park Service, Fuel, heat and oxygen',
        'https://www.nps.gov/articles/wildlandfire-facts-fuel-heat-oxygen.htm',
      ),
    ],
  },
  signpost: {
    id: 'signpost',
    kind: 'structure',
    common: 'Signpost',
    unknown: 'Wooden post',
    summary: 'A post that points the way, cut from a strong softwood.',
    facts: [
      'Scots pine timber is one of the strongest softwoods.',
      'It has been used for telegraph poles, gate posts and fencing.',
      'In England, Scots pine was planted around farmsteads as a windbreak.',
    ],
    sources: [tree('scots-pine', 'Scots pine')],
  },
  fence: {
    id: 'fence',
    kind: 'structure',
    common: 'Fence',
    unknown: 'Fence',
    summary: 'A fence of posts and rails made from tough local wood.',
    facts: [
      'Scots pine timber has been used for fencing and gate posts.',
      'Oak timber is among the hardest and most durable in the world.',
      'Hazel is often coppiced, and the straight stems make pea sticks and bean poles.',
    ],
    sources: [tree('scots-pine', 'Scots pine'), tree('english-oak', 'English oak'), tree('hazel', 'Hazel')],
  },
  bridge: {
    id: 'bridge',
    kind: 'structure',
    common: 'Timber bridge',
    unknown: 'Bridge',
    summary: 'A wooden crossing built from timber that survives damp.',
    facts: [
      'Oak timber is among the hardest and most durable in the world.',
      'Alder wood stays durable when kept wet. It was used for boats, sluice gates and water pipes.',
      'Much of Venice is built on alder piles.',
      'An oak can take up to 150 years to grow big enough for construction timber.',
    ],
    sources: [tree('english-oak', 'English oak'), tree('alder', 'Alder')],
  },
  standingstone: {
    id: 'standingstone',
    kind: 'structure',
    common: 'Standing stone',
    unknown: 'Standing stone',
    summary: 'A tall stone set in a ring to mark where the Sun rises.',
    facts: [
      'Stonehenge is aligned on the solstices. At midsummer the Sun rises behind the Heel Stone.',
      'At midwinter the Sun once set in the gap between the uprights of the tallest trilithon, a great stone arch that has since fallen.',
      'The central stones of Stonehenge were brought to the site about 2500 BC.',
      'Granite stones have crystals big enough to see, because the magma cooled slowly.',
    ],
    sources: [
      s(
        'English Heritage, What is the winter solstice?',
        'https://www.english-heritage.org.uk/visit/places/stonehenge/things-to-do/solstice/what-is-the-winter-solstice/',
      ),
      s(
        'English Heritage, Description of Stonehenge',
        'https://www.english-heritage.org.uk/visit/places/stonehenge/history-and-stories/history/description/?lang=en',
      ),
      npsIgneous,
    ],
  },
  // ---------- Curious Valley additions ----------
  beech: {
    id: 'beech',
    kind: 'tree',
    common: 'Beech',
    scientific: 'Fagus sylvatica',
    unknown: 'Unidentified tree',
    summary: 'A tall tree with smooth grey bark and glossy oval leaves, whose shade is so deep that little grows beneath it.',
    facts: [
      'Beech bark is smooth and silvery grey, even on very old trees.',
      'Its leaves are oval with a wavy edge and fine silky hairs when young.',
      'Its fruits are prickly cases that hold small, three-sided nuts called beechnuts or mast.',
      'A beech wood in summer is dark and quiet, because the thick leaves let very little light reach the ground.',
    ],
    sources: [tree('beech', 'Beech'), ati('beech', 'Beech')],
    tree: {
      group: 'broadleaf',
      evergreen: false,
      leaf: 'oval',
      margin: 'smooth', // WT: wavy-edged leaves with no teeth; the game counts wavy as smooth
      bark: 'smooth and silvery grey',
      seed: 'beechnut in a prickly case',
      maxHeight: 40, // WT: up to 40 m
      k: 0.014, // not published; about 22 m at 100 years
      girthRate: 2.3, // not published; close to the WT average of 2.5 cm a year
      maxAge: 300, // WT: can live for 300 years
      wetTolerance: 0.15, // not published; beech dislikes waterlogged soil
      coldTolerance: 0.5, // not published
    },
  },
  holly: {
    id: 'holly',
    kind: 'tree',
    common: 'Holly',
    scientific: 'Ilex aquifolium',
    unknown: 'Unidentified tree',
    summary: 'A small evergreen tree with shiny, spiky leaves and red berries in winter.',
    facts: [
      'Holly keeps its glossy leaves all year, so it is green in the middle of winter.',
      'The lower leaves have sharp spines. Leaves high up, out of reach of hungry animals, are often smooth.',
      'Only female holly trees make the red berries, and birds spread the seeds.',
      'The berries are poisonous to people.',
    ],
    sources: [tree('holly', 'Holly')],
    tree: {
      group: 'broadleaf',
      evergreen: true,
      leaf: 'oval',
      margin: 'toothed', // WT: spiny, wavy-edged leaves; the game counts spines as toothed
      bark: 'smooth and grey',
      seed: 'red berry',
      maxHeight: 15, // WT: up to 15 m
      k: 0.03, // not published; slow grower
      girthRate: 1.5, // not published; slower than the 2.5 cm average
      maxAge: 300, // WT: can live to 300 years
      wetTolerance: 0.3, // not published
      coldTolerance: 0.5, // not published
    },
  },
  heather: {
    id: 'heather',
    kind: 'shrub',
    common: 'Heather',
    scientific: 'Calluna vulgaris',
    unknown: 'Unidentified shrub',
    summary: 'A low, wiry shrub of open heath that turns the hills purple in late summer.',
    facts: [
      'Heather, also called ling, covers the heaths and moors of Britain with purple flowers from July to September.',
      'It grows in poor, acid, peaty soil where few other plants thrive.',
      'Its tiny leaves are pressed flat along the stem, which cuts water loss in wind.',
      'Bees visit its flowers, and heather honey is a famous treat.',
    ],
    sources: [plant('heather', 'Heather')],
    shrub: {
      flowers: [181, 272], // WT: July to September
      fruit: null, // it makes tiny dry capsules, nothing to pick
      fruitName: 'seed capsule',
      edible: false,
      thorny: false,
      pollination: 'insect',
    },
  },
  bluebell: {
    id: 'bluebell',
    kind: 'flower',
    common: 'Bluebell',
    scientific: 'Hyacinthoides non-scripta',
    unknown: 'Unidentified flower',
    summary: 'A spring woodland flower whose blue bells all nod to one side.',
    facts: [
      'Bluebells flower in April and May, before the trees above them are in full leaf.',
      'The flowers hang from one side of a bent stem, so the whole stem nods.',
      'The UK has about half of the world’s bluebells.',
      'Bluebells spread slowly, and an old bluebell wood can take a hundred years or more to form, so they are a sign of ancient woodland.',
    ],
    sources: [plant('bluebell', 'Bluebell')],
    flower: {
      flowers: [90, 150], // WT: April to May
      colour: 'blue',
      pollinators: ['bumblebees', 'hoverflies', 'butterflies'],
      dispersal: 'gravity', // seeds drop from the capsule; not on the page opened
      special: 'It flowers early, in the bright weeks before the wood’s leaves close over it.',
    },
  },
  sundew: {
    id: 'sundew',
    kind: 'flower',
    common: 'Round-leaved sundew',
    scientific: 'Drosera rotundifolia',
    unknown: 'Unidentified flower',
    summary: 'A small bog plant with sticky red hairs that trap insects.',
    facts: [
      'Sundew leaves are covered in red hairs, each tipped with a sticky drop that glitters like dew.',
      'A fly that lands is stuck, and the leaf slowly curls around it.',
      'Bog soil has very little nitrogen, so the sundew gets some from the insects it digests.',
      'It grows in wet, peaty places and sends up a thin stem of tiny white flowers in summer.',
    ],
    sources: [
      s(
        'Wildlife Trusts, Round-leaved sundew',
        'https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/round-leaved-sundew',
      ),
      s('Plantlife, Round-leaved sundew', 'https://www.plantlife.org.uk/plants/round-leaved-sundew/'),
    ],
    flower: {
      flowers: [182, 243], // Wildlife Trusts: flowers in July and August; the end date is an estimate
      colour: 'white',
      pollinators: ['small flies'], // not on the pages opened; it often sets seed on its own too
      dispersal: 'gravity', // not on the pages opened
      special: 'Sticky hairs hold a fly and the leaf folds slowly over it, like fingers closing.',
    },
  },
  reed: {
    id: 'reed',
    kind: 'flower',
    common: 'Common reed',
    scientific: 'Phragmites australis',
    unknown: 'Unidentified plant',
    summary: 'A tall grass with feathery purple-brown heads that grows thick at the edge of ponds.',
    facts: [
      'Common reed is a grass. Its feathery heads are flowers that the wind pollinates.',
      'It grows in dense beds in shallow water and wet ground.',
      'Reed beds shelter birds such as reed warblers, bearded tits and bitterns.',
      'Reed stems have been used for centuries to thatch roofs.',
    ],
    sources: [
      s(
        'Wildlife Trusts, Common reed',
        'https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/common-reed',
      ),
      s('RSPB, Reedbeds', 'https://www.rspb.org.uk/our-work/conservation/habitats/reedbeds/'),
    ],
    flower: {
      flowers: [212, 303], // Wildlife Trusts: late summer into autumn (about August to October)
      colour: 'brown',
      pollinators: ['wind'], // a grass: no insect carries its pollen
      dispersal: 'wind',
      special: 'A grass that stands in water, its roots creeping through the mud to make a thick bed.',
    },
  },
  sphagnum: {
    id: 'sphagnum',
    kind: 'moss',
    common: 'Bog moss (sphagnum)',
    scientific: 'Sphagnum',
    unknown: 'Unidentified moss',
    summary: 'A pale green moss that soaks up water like a sponge and builds bogs.',
    facts: [
      'Sphagnum leaves have big empty cells that fill with water, so a plant can hold 16 to 26 times its dry weight.',
      'Dead sphagnum does not rot fully in the wet, sour water, so it piles up slowly as peat.',
      'Peat bogs store huge amounts of carbon taken from the air.',
      'In the First World War, sphagnum was packed into bandages because it soaks up blood and fluids.',
    ],
    sources: [
      s('iNaturalist, Sphagnum mosses', 'https://www.inaturalist.org/guide_taxa/1219651'),
      s(
        'IUCN UK Peatland Programme, About peatlands',
        'https://www.iucn-uk-peatlandprogramme.org/about-peatlands',
      ),
    ],
  },
  champignon: {
    id: 'champignon',
    kind: 'fungus',
    common: 'Fairy ring champignon',
    scientific: 'Marasmius oreades',
    unknown: 'Unidentified toadstool',
    summary: 'A small tan toadstool of grassland that grows in rings.',
    facts: [
      'Its threads spread outward from a centre, and the toadstools come up in a ring at the edge.',
      'A ring grows a little wider each year, and old rings can be many metres across.',
      'It feeds on dead grass roots and old plant matter in the soil.',
      'It looks like some poisonous toadstools, so never pick or eat any wild fungus.',
    ],
    sources: [
      s(
        'Wildlife Trusts, Fairy ring champignon',
        'https://www.wildlifetrusts.org/wildlife-explorer/fungi/fairy-ring-champignon',
      ),
    ],
    fungus: {
      role: 'decomposer',
      partners: [], // it grows in grass, not on a tree
      moisture: 0.4, // not published; a game threshold, toadstools need damp soil
      poisonous: false,
    },
  },
  magnetite: {
    id: 'magnetite',
    kind: 'rock',
    common: 'Magnetite (lodestone)',
    unknown: 'Unknown rock',
    summary: 'A heavy, dark mineral that is magnetic and can pull a compass needle.',
    facts: [
      'Magnetite is the most magnetic mineral found in nature.',
      'It is an iron oxide, black and heavy, about twice as dense as granite.',
      'Lodestone is magnetite that has become a natural magnet. Lightning strikes are one likely cause.',
      'Sailors long ago used lodestone to magnetise needles for the first compasses.',
    ],
    sources: [
      s('Geology.com, Magnetite', 'https://geology.com/minerals/magnetite.shtml'),
      s('Britannica, Lodestone', 'https://www.britannica.com/science/lodestone'),
    ],
    rock: {
      family: 'mineral',
      hardness: 6, // Geology.com: Mohs 5.5 to 6.5; the middle
      fizzes: false,
      texture: 'fine crystals',
      layered: false,
      fossils: false,
      density: 5.2, // Geology.com: about 5.2
      origin: 'Iron-rich melt and hot water grew it, and its iron makes it magnetic.',
    },
  },
  flowstone: {
    id: 'flowstone',
    kind: 'rock',
    common: 'Flowstone',
    unknown: 'Unknown rock',
    summary: 'Smooth, banded calcite that dripping water leaves on a cave wall or floor.',
    facts: [
      'Water seeping through limestone picks up calcium carbonate and carries it into the cave.',
      'Where drops land or run, a tiny layer of calcite is left behind, again and again.',
      'Stalactites hang from cave roofs and grow very slowly, about a tenth to a quarter of a millimetre a year.',
      'Flowstone is calcite, so it fizzes in acid just like limestone.',
    ],
    sources: [
      s('National Park Service, How stalactites and stalagmites form', 'https://www.nps.gov/ozar/learn/education/speleothems.htm'),
      s(
        'Moore, Bulletin of the National Speleological Society (1962), growth of stalactites',
        'https://legacy.caves.org/pub/journal/PDF/V24/v24n2-Moore.htm',
      ),
    ],
    rock: {
      family: 'mineral',
      hardness: 3, // calcite is 3 on the Mohs scale (Geology.com)
      fizzes: true,
      texture: 'sugary crystals',
      layered: true, // it grows in thin bands, one layer after another
      fossils: false,
      density: 2.7, // calcite, about 2.71 (Geology.com)
      origin: 'Dripping water left thin layers of calcite on the cave wall, one layer after another.',
    },
  },

  // ---------- More water ----------
  pond: {
    id: 'pond',
    kind: 'water',
    common: 'Pond',
    unknown: 'Still water',
    summary: 'A pool of still water that frogs, snails and insects share.',
    facts: [
      'Common frogs lay their jelly-like frogspawn in shallow ponds in early spring.',
      'The tadpoles hatch after about three weeks and become tiny froglets about 14 weeks later.',
      'Pond snails, water boatmen and damselfly nymphs live in a pond all year.',
      'Still, shallow water warms up and cools down faster than a deep river.',
    ],
    sources: [
      s(
        'Wildlife Trusts, Common frog',
        'https://www.wildlifetrusts.org/wildlife-explorer/amphibians/common-frog',
      ),
      s('Freshwater Habitats Trust, Ponds', 'https://freshwaterhabitats.org.uk/habitats/pond/'),
    ],
  },
  waterfall: {
    id: 'waterfall',
    kind: 'water',
    common: 'Waterfall',
    unknown: 'Falling water',
    summary: 'A river that drops over a step of hard rock into a pool it has dug.',
    facts: [
      'A waterfall forms where a river runs from hard rock onto softer rock, which wears away faster.',
      'The falling water digs a deep plunge pool at the bottom.',
      'Over thousands of years the step slowly moves upstream as the rock under it is worn away.',
      'Spray in sunshine can make a rainbow, because sunlight splits in the tiny drops.',
    ],
    sources: [
      s(
        'USGS, Waterfalls',
        'https://www.usgs.gov/special-topics/water-science-school/science/waterfalls-and-the-water-cycle',
      ),
      s('Britannica, Waterfall', 'https://www.britannica.com/science/waterfall'),
    ],
  },
  millrace: {
    id: 'millrace',
    kind: 'water',
    common: 'Mill race',
    unknown: 'Running water',
    summary: 'A channel that leads river water to a waterwheel.',
    facts: [
      'A mill race is a narrow channel that takes part of a river to the mill wheel.',
      'More water in the race means a faster flow and a faster-turning wheel.',
      'Water mills ground grain into flour long before engines were invented.',
    ],
    sources: [
      s(
        'Historic England, Water mills',
        'https://historicengland.org.uk/listing/selection-criteria/scheduling-selection/ihas-industrial/',
      ),
      s('USGS, Streamflow and the water cycle', 'https://www.usgs.gov/special-topics/water-science-school/science/streamflow-and-water-cycle'),
    ],
  },

  // ---------- More structures ----------
  waterwheel: {
    id: 'waterwheel',
    kind: 'structure',
    common: 'Waterwheel',
    unknown: 'Big wooden wheel',
    summary: 'A wheel that river water turns to power a mill.',
    facts: [
      'Flowing water pushes the wheel’s paddles or fills its buckets, and the wheel turns.',
      'A faster, fuller stream turns the wheel faster.',
      'The turning wheel drives gears that turn the millstones inside the mill.',
      'The Domesday Book of 1086 listed more than 5,000 water mills in England.',
    ],
    sources: [
      s('Historic England, Water mills', 'https://historicengland.org.uk/listing/selection-criteria/scheduling-selection/ihas-industrial/'),
      s('Britannica, Waterwheel', 'https://www.britannica.com/technology/waterwheel'),
    ],
  },
  millstone: {
    id: 'millstone',
    kind: 'structure',
    common: 'Millstone',
    unknown: 'Round stone',
    summary: 'A heavy grooved stone that crushed grain into flour.',
    facts: [
      'Millstones work in pairs. The upper stone turns on the lower one and crushes grain between them.',
      'Grooves cut in the stone carry the flour outward.',
      'Millstones were cut from hard rock such as sandstone and gritstone, so they would not wear away quickly.',
    ],
    sources: [s('Britannica, Millstone', 'https://www.britannica.com/technology/millstone')],
  },
  steppingstones: {
    id: 'steppingstones',
    kind: 'structure',
    common: 'Stepping stones',
    unknown: 'Stones in the river',
    summary: 'A line of flat stones for crossing the river when the water is low.',
    facts: [
      'A river carries more water, and flows faster, after heavy rain.',
      'Just 15 cm of fast-moving water can knock an adult off their feet.',
      'When the river runs high the stones are hidden, and crossing is dangerous.',
    ],
    sources: [
      s('NOAA National Weather Service, Turn Around Don’t Drown', 'https://www.weather.gov/safety/flood-turn-around-dont-drown'),
      s('USGS, Streamflow and the water cycle', 'https://www.usgs.gov/special-topics/water-science-school/science/streamflow-and-water-cycle'),
    ],
  },
  deadlog: {
    id: 'deadlog',
    kind: 'structure',
    common: 'Dead log',
    unknown: 'Fallen log',
    summary: 'A fallen log that rots slowly and shelters many small animals.',
    facts: [
      'Dead wood is a home and a meal for beetles, fungi, woodlice and many other small creatures.',
      'Woodlice are crustaceans, relatives of crabs and shrimps, and they breathe through gill-like plates.',
      'Woodlice lose water through their skin, so they hide in damp, dark places.',
    ],
    sources: [
      s('Natural History Museum, Woodlice', 'https://www.nhm.ac.uk/discover/woodlice.html'),
      s(
        'Woodland Trust, Deadwood',
        'https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/habitats/deadwood/',
      ),
    ],
  },
}

export const taxon = (id: TaxonId): Taxon => taxa[id]
/** More than one of a fruit: blackberry gives blackberries, rose hip gives rose hips. */
export const plural = (word: string) => (word.endsWith('y') ? `${word.slice(0, -1)}ies` : `${word}s`)
export const taxaOf = (kind: SpecimenKind): Taxon[] => Object.values(taxa).filter((t) => t.kind === kind)
