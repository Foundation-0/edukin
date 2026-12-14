# Science challenges

Edumon asks players ages 10 and up to make a prediction, then shows how the science explains the result. Each creature teaches three challenges. The first introduces an idea, the second asks players to apply one, and the third combines evidence, a condition, or two effects. The creatures and their powers belong to the story. The predictions use real science.

Lessons live in [src/lessons.ts](../src/lessons.ts). The game uses the first lesson to unlock a move and the third, along with battle experience, to unlock evolution.

| Track | What the player reasons about | Sources |
| --- | --- | --- |
| Botany | Leaves use light energy to make sugars from water and carbon dioxide. Holding other conditions fixed tests the effect of light. Adding carbon dioxide can show when it limits the rate. | [OpenStax Biology 2e, Overview of Photosynthesis](https://openstax.org/books/biology-2e/pages/8-1-overview-of-photosynthesis), [Monash University, Factors Affecting Photosynthesis](https://www.monash.edu/student-academic-success/biology/photosynthesis/factors-affecting-photosynthesis) |
| Heat transfer | Heat travels through a spoon by conduction, with rising air by convection, and across space by radiation. | [NASA STEMonstrations, Thermal Energy](https://www.nasa.gov/stem-content/stemonstrations-thermal-energy/) |
| Water cycle | The same water can evaporate, condense, seep into soil, or run off the surface. | [USGS, Water Cycle Diagram](https://www.usgs.gov/special-topics/water-science-school/text-description-usgs-water-cycle-diagram), [USGS, Water Cycle Processes](https://pubs.usgs.gov/publication/gip235) |
| Electricity and magnetism | An open circuit stops current. A coil with current makes a magnetic field. More turns in the same space strengthen the field when the current stays the same. | [TeachEngineering, Completing the Circuit](https://www.teachengineering.org/activities/cub_electricity_lesson03_activity1), [TeachEngineering, Creating an Electromagnet](https://www.teachengineering.org/activities/cub_mag_lesson2_activity1), [OpenStax University Physics, Solenoids and Toroids](https://openstax.org/books/university-physics-volume-2/pages/12-6-solenoids-and-toroids) |
| Rock cycle | Cooling lava forms igneous rock. Compaction and cementation turn sand into sandstone. Heat and pressure can turn limestone into marble while it stays solid. | [National Park Service, Rock ID](https://www.nps.gov/teachers/classrooms/rock-id.htm), [Sedimentary Rocks](https://www.nps.gov/subjects/geology/sedimentary.htm), [Metamorphic Rocks](https://www.nps.gov/subjects/geology/metamorphic.htm) |
| Time and gravity | Higher clocks near Earth tick faster. Motion changes a clock's rate as seen from the ground. GPS accounts for both effects. | [NIST, JILA Atomic Clocks Measure Einstein's General Relativity at Millimeter Scale](https://www.nist.gov/news-events/news/2022/02/jila-atomic-clocks-measure-einsteins-general-relativity-millimeter-scale), [Ohio State University, GPS and Relativity](https://www.astronomy.ohio-state.edu/pogge.1/Ast162/Unit5/gps.html) |

Keep the comparison in each prediction explicit. The last electricity challenge holds current fixed because adding wire can change the current. The second clock challenge isolates speed so players can combine it with the height effect in the last challenge.

## What an Origins pair means

Each Edumon represents a force, material, transfer of energy or physical process. The pair sets up a situation. The player chooses the condition that makes the result possible. A family link records that reasoning. It does not describe the ancestry of a real organism.

The starting set includes two of the four fundamental interactions, gravity and electromagnetism. A gas cloud, iron, air, dry fuel and buried rock supply matter. Thermo represents heat transfer. [CERN describes the four fundamental interactions](https://home.cern/science/physics/standard-model/).

| Discovery | What has to happen | Source |
| --- | --- | --- |
| Starbud | Gravity overcomes support in a dense region of a gas cloud. Collapse heats the center, forming a protostar. | [NASA, Stars](https://science.nasa.gov/universe/stars/) |
| Polara | A magnetic field aligns more of the magnetic domains in cool iron. The effect can be temporary. | [OpenStax, Magnetic fields](https://openstax.org/books/physics/pages/20-1-magnetic-fields-field-lines-and-force) |
| Zaplet | An electric field strong enough to break down the insulating air allows a discharge. | [National Weather Service, Lightning science](https://www.weather.gov/safety/lightning-science-overview) |
| Flickeroot | In this example, dry plant fuel burns in oxygen when enough heat starts combustion. A spark can supply that heat. | [National Park Service, Fire triangle](https://www.nps.gov/articles/wildlandfire-facts-fuel-heat-oxygen.htm) |
| Ferrush | Pure iron melts at about 1,538 °C at normal pressure. The scenario excludes oxidation. Melting changes its state, and the liquid is still iron. | [Royal Society of Chemistry, Iron](https://periodic-table.rsc.org/element/26/iron) |
| Magmole | A buried rock can start to melt as it heats at a given pressure. Magma may contain crystals and gas. Erupted molten rock is lava. | [USGS, About volcanoes](https://www.usgs.gov/programs/VHP/about-volcanoes), [USGS, How magma forms](https://pubs.usgs.gov/gip/volc/text.html) |

## Breeding and polymerization

The fantasy hatchlings inherit their parents’ themes. Caldera’s challenge uses a real example of polymerization in the plants on its shell. Many glucose units link together to form cellulose, a structural material in plant cell walls. The drawing represents a short section of the chain. It leaves out the atomic structure and bond orientation.

See [IUPAC, Polymerization](https://goldbook.iupac.org/terms/view/P04740) and [OpenStax, Carbohydrates](https://openstax.org/books/biology-2e/pages/3-2-carbohydrates).

## What the player can measure

The [bean beds](../src/bean-model.ts) have plentiful water and equal growing time. Each day the smaller of the light setting and the carbon dioxide capacity sets sugar production. Normal air caps it at two units and extra carbon dioxide raises that cap to three. The conversion of three sugar units to one new leaf is a game rule. The sliders illustrate a limiting factor.

They cannot predict a harvest.

The [lesson models](../src/art/experiment-model.ts) use relative quantities. The evaporation scene keeps liquid plus vapor at 100 units. The slope model lets soil absorb six of ten drops while smooth stone absorbs none. The heat colors, coil lift and rock transformations illustrate trends. A slider position has no fixed meaning in seconds, degrees or amperes.

The first satellite estimate uses 45 minus 7 microseconds per day. After the prediction, a second reading uses the backend’s [circular orbit calculation](../src/backend/natsci/physics-gravity.ts). With its chosen radii, the height gain is about 45.7 and the speed loss about 7.2 microseconds per day. The finer estimate is a gain of about 38.5.

This simplified calculation omits ground rotation and orbital eccentricity.

In [Skybound](../src/sky/flight.ts), east is positive. The gauge shows the eastward components of air velocity, wind and ground velocity. A pilot flying east at 15 m/s through the air makes 19 m/s over the ground with a 4 m/s tailwind and 11 m/s with the same headwind. The pilot compensates for crosswinds and holds station when idle.

The pools conserve drops during transfers. The beacon uses a fixed number of drops per pulse to illustrate pumped storage. Its light output is a game effect.

## The living valley

Sunleaf Valley sits at 45 degrees north. One second of walking is one valley minute, a year has 365 days and a new game starts at 08:00 on 22 March. The [almanac](../src/living/almanac.ts) works out the sky from the clock and a seed saved with the game, so the same moment always gives the same sky. Each tree, rock and river bank is a [specimen](../src/living/specimens.ts) with its own numbers.

A [checker in Python](../tools/verify-almanac.py) shares no code with the game. It recomputes the Sun, the Moon, sunrise and sunset, the tide, shadows, the calendar and the pressure curve at 608 random moments across three years. All 29 checks pass in three Python modes, and the largest difference in any angle is 1.4e-13 degrees.

That shows the code follows the formulas below. Each model then says where the formulas part from nature and which numbers have no opened source.

### Sun and shadows

On day `d` the Sun’s declination is `23.44 × sin(2π(d - 80) / 365)` degrees. Its height and bearing follow from the latitude, the declination and the hour. At noon the Sun stands 45.0 degrees up at an equinox, 68.4 in June and 21.6 in December. A shadow is `height / tan(elevation)` long and points away from the Sun. A 1 m stick at equinox noon casts a 1.00 m shadow due north.

Direct sunlight needs the Sun at least 4 degrees up in a clear or fair sky with no fog.

[NASA Space Place](https://spaceplace.nasa.gov/seasons/en/) explains how Earth’s tilt causes the seasons. [OpenStax Astronomy](https://openstax.org/books/astronomy-2e/pages/2-1-the-sky-above) describes the Sun high in June and low in December. [NRICH](https://nrich.maths.org/7536) sets out how a stick’s shadow gives a tree’s height.

[EarthSky](https://earthsky.org/astronomy-essentials/sun-crosses-meridian-at-noon/) is cited for the noon shadow, shortest and pointing north. That page was read through a summary, so its exact wording is unchecked.

Eight standing stones ring a centre stone, each 30 m from it. Seen from the centre, three mark sunrise on a flat horizon: 55.77 degrees from north at the June solstice, 90 at an equinox and 124.23 at the December solstice. Three mirror them for sunset and two mark north and south.

A sighting counts when the Sun's position on the horizon at that day's sunrise or sunset is within 4 degrees of a stone, and the player looks within 40 minutes of rising or setting. The horizon point is used, not the Sun's position at the moment of looking, because the Sun climbs and drifts south within minutes.

The rising point stalls near the solstices and sweeps fast near the equinoxes, so a solstice stone works for about 27 days either side and an equinox stone for about 7. Until the player finds the stone calendar, the stones carry plain bearings, not their names.

[English Heritage](https://www.english-heritage.org.uk/visit/places/stonehenge/things-to-do/solstice/) describes how Stonehenge lines up with the solstice Sun. The equinox stones are the game’s own.

Simplified or unsourced:

* Clock time is solar time. The Sun is due south at 12:00 every day. Real clocks and the Sun drift apart through the year, and the game leaves that out.
* Sunrise and sunset are when the Sun’s centre crosses a flat horizon. Air does not bend the light.
* The declination changes once a day, at midnight.
* Day 80 is the equinox and the calendar shows it as 22 March. The real one falls on 20 or 21 March. The solstices land on 21 June and 21 December.
* Map sprites are drawn larger than life. A drawn shadow has the true direction and the true ratio to the sprite’s height, but not a true length in metres. The map caps it at four times the height and fades it in while the Sun climbs from 4 to 8 degrees. Tree height is measured in the close-up, where one scale holds for heights and lengths.
* At equinox noon a squat sprite hides most of its own shadow, because the shadow falls straight behind it in the map’s view. The winter noon shadow is long enough to see pointing north.
* By the time shadows show on the June solstice, the Sun has moved from 55.77 to about 60 degrees. The stones’ shadows then miss the ring by a little. The sighting uses the horizon point, not the shadow.

### Moon and tide

The Moon’s month is 29.530588 days, with a new Moon on day 5. The lit share of its disc is `(1 - cos(2π × phase)) / 2`. The Moon falls behind the Sun by one full circle each month, so a full Moon rises near sunset. [NASA](https://science.nasa.gov/moon/moon-phases/) explains that the Sun always lights half the Moon and names the phases. The sky view turns the lit edge toward the Sun.

The tide is `2.0 + 0.9 cos(2M - 0.5) + 0.3 cos(2S - 0.5)` metres, where `M` and `S` are the hour angles of the Moon and the Sun. It gives two high tides in each lunar day. The daily range runs from 1.2 m at the quarters to 2.4 m at new and full Moon. Nothing in the valley uses the tide yet. It waits for the coast.

Simplified or unsourced:

* The Moon travels the same yearly path as the Sun. The real orbit is tilted about 5 degrees from it.
* New, full and quarter Moons are named within 0.02 of a cycle, about 14 hours either side.
* The tide is two cosine waves for one open shore. A real coast shapes its own tides.
* No source was opened for the tide formula, the month length, the tilt of 23.44 degrees or the Moon’s 5 degrees. The month and the tilt are textbook constants taken from the design brief.

### Weather

Weather follows one smooth pressure curve: `1013 + 9 sin(2πt / 5.3) + 6 sin(2πt / 2.9) + 2 sin(2πt / 11)` hPa, with `t` in days. The seed gives each wave its starting point. The pressure sets the sky.

| Pressure | Sky | Cloud | Rain |
| --- | --- | --- | --- |
| Above 1018 hPa | Clear | None, or cirrus when pressure falls faster than 0.25 hPa an hour | None |
| 1011 to 1018 hPa | Fair | Cumulus | None |
| 1005 to 1011 hPa | Overcast | Stratus | None |
| Below 1005 hPa | Rain | Nimbostratus | 0.3 to 1.5 mm an hour, a little different each hour |
| Below 1001 hPa with sea-level air above 12 °C, in a burst of 20 to 60 minutes | Storm | Cumulonimbus | 5 to 12 mm an hour |

Rain starts only when the curve drops below 1005 hPa, so a falling barometer always comes first. A thunderstorm is one short burst inside such a spell, found by a hash of the hour, and more likely in the afternoon. Between bursts it is ordinary rain.

Over a year with three seeds, about 1,040 to 1,070 mm of rain fell, the wettest day held under 50 mm and the longest storm lasted under an hour. That is in the range of a wet temperate valley, which gets very roughly 600 to 1,200 mm. Wind speed is `1 + 11 × min(1, change)` m/s, where `change` is the size of the pressure change in hPa an hour over the last three hours.

A storm blows at 8 m/s or more. The wind comes from the south-west on average and swings with the pressure waves.

Fog forms only around dawn, from an hour before sunrise to an hour and a half after. It needs a clear or fair sky, wind below 3 m/s, at least 1 mm of rain in the last 48 hours and air within 1 °C of its dew point. Over a year with three seeds, rain fell about 18% of the time and fog came on 24 to 26 days.

Precipitation is snow when the air where you stand is at or below 1 °C. The same rate counts melted snow, in mm of water an hour. The meadow and the ridge can differ on one day, with rain below and snow above, because the ridge air is about 2 °C cooler. Over a year the meadow had snow for about 250 hours.

Soil moisture is `0.1 + 0.9w / (w + 8)`, where `w` is the rain of the last 72 hours in mm, with older rain counting less. Over a year it ranged from 0.10 to about 0.85. Fly agaric caps and the companions’ remarks read it.

[NOAA JetStream](https://www.noaa.gov/jetstream/clouds/ten-basic-clouds) describes the cloud types the sky view names. The [National Weather Service](https://www.weather.gov/mfl/beaufort) table gives the Beaufort wind names. No source was opened for the pressure curve, the pressure bands, the fog rule or the soil rule.

Simplified or unsourced:

* The valley is one place with one curve. There are no fronts. Wind, cloud and rain are all read from the same pressure.
* Cloud cover jumps where one sky meets the next, so air temperature can step by up to about 0.7 °C there.
* The storm test uses the air before rain cools it.
* Snow does not settle. It falls and melts, and the ground shows no cover. The snow line is a single 1 °C test on the air at the player's height.
* The three-day outlook reads the same curve, so it is never wrong. A real forecast can be.
* Fog does not dim the light.
* On the map, rain slants as if drops fall at 7 m/s. Lightning is a flash with no bolt and no wait for thunder. Cloud shadows are drawn for cumulus only.

### Temperature

Shade air at the meadow is a seasonal mean, `10 + 9 sin(2π(d - 110) / 365)` °C, plus a daily swing of `6 × (1 - 0.6 × cover)` that follows a cosine from the warmest moment at 15:00 down to the coldest at that day's sunrise, and back up. The air cools all night and never warms before the Sun is up. Rain takes off 1.5 °C. Height takes off 6.5 °C for each kilometre.

The meadow is flat and the ground climbs to the summit of Starfall Ridge, about 175 m above it, where the air is about 1 °C cooler. Heights come from one model (`heightAt` in `src/curiosity/geography.ts`). [Penn State METEO 300](https://courses.ems.psu.edu/meteo300/node/594) gives that rate and a usual range of about 5 to 8.

A thermometer held in direct Sun reads up to 6 °C high: `6 × sin(elevation) × (1 - cover)`. [Penn State METEO 3](https://courses.ems.psu.edu/meteo3/book/export/html/1974) explains why air temperature is read in the shade. The river is `10 + 7 sin(2π(d - 125) / 365)` °C with an afternoon swing of up to 0.8 °C. It lags the air by about two weeks and changes less.

The dew point is the seasonal mean minus 7.5 °C, plus 6 °C times the soil moisture, and never above the air, at any height. Falling rain puts it 0.3 °C under the air.

Simplified or unsourced:

* The warmest hour is always 15:00 and the coldest is sunrise. The daily swing is the same size in every season.
* The ridge is a smooth model of a hill. Real hills are lumpier.
* No source was opened for the seasonal curve, the daily swing, the 6 °C Sun error, the river curve or the dew point rule.
* The companions’ remarks state general rules, such as rock warming faster than water, beside the model’s own air and river temperatures. No source was opened for those rules. The model has no rock temperature, so no remark states one. Cindrift's rock line compares the air with the river only when they differ by at least 2 °C, and otherwise asks which warms faster.

  A companion never states a value that an investigation asks the player to measure.
* The Moon remark says the Sun always lights half of the Moon, and that the phase is how much of that lit half faces us.

### Trees and rings

A tree’s height is `maxHeight × (1 - exp(-k × age))`, varied by up to 4% and never above the full height of its species. Its girth at 1.3 m is the yearly gain of its species times its age, give or take 15%. Ages run from 6 to 361 years. The girth investigation turns this round. Girth divided by the yearly gain estimates the age, and the game says a core gives the true one.

The [Woodland Trust resource pack](https://www.woodlandtrust.org.uk/media/43645/outdoor-learning-resource-pack.pdf) gives the rule of about 2.5 cm of girth a year. Full heights come from the species pages in the table below. The usual oldest ages of oak, Scots pine and alder come from the Ancient Tree Inventory guides.

A core has one ring for each year, and the widths add up to the trunk’s radius, so the tape and the core agree. Young rings are wide and old rings narrow. The valley had dry years 4, 11, 12, 23 and 37 years ago. In those years every tree old enough has a ring about 45% of normal. Other years vary by about 10% from tree to tree.

[NOAA](https://www.ncei.noaa.gov/pub/data/paleo/treering/treeinfo.txt) ties ring width to water stress. The [University of Arizona](https://paleo.ltrr.arizona.edu/slidesets/treering/tree02.txt) shows that trees in one area share ring patterns. Neither page alone says a dry year thins a ring in every tree. The game’s conclusion rests on the two together.

Simplified or unsourced:

* No published value was found for the growth constant `k` of any tree, the girth rate of each species, or the oldest ages of willow, birch, apple and spruce. They were chosen to give plausible trees, such as an oak of about 22 m at 100 years.
* The Woodland Trust gives alder about 60 years and the Ancient Tree Inventory 150 or less. The game uses 150.
* Rings are circles and bark has no thickness. One curve narrows the rings with age for every species.
* The dry years are this valley’s invented history. A dry year thins every tree by the same share.

### Flowers, fruit and fungi

Flowering and fruiting months come from the sources in the table below. Fruit sets ten days after blossom opens. The number of ripe fruits on a bush rises and falls through its season from the bush’s own seed.

An apple tree blossoms from 21 April to 21 May and carries ripe fruit from 8 September to 28 October. Fly agaric shows caps from 19 August to 17 November when soil moisture is 0.5 or more. Birch polypore shows from 20 July to 1 May.

Insect visits to a flower patch in 30 seconds rise with warmth, from none at 8 °C to a full count at 26 °C. A larger patch draws more. Direct Sun counts in full, fair cloud half and overcast about a third. Rain, storm, fog and night give none. Wind above 8 m/s halves the count. The same patch, sky and temperature always give the same number.

Sources disagree on how cool a bee can fly, because it depends on the species, the light and how "flying" is counted. The [University of Maine Cooperative Extension](https://extension.umaine.edu/ipm/background-honeybee-flight-activity-index/) gives 12.8 °C (55 °F) as the temperature from which honeybees forage, and says bumblebees may forage as low as about 4 °C (40 °F).

[SARE](https://www.sare.org/publications/managing-alternative-pollinators/chapter-five-bumble-bees/bumble-bee-as-managed-pollinators/) says honeybees are not very active below 10 °C and bumblebees keep foraging down to 7 °C.

[Imperial College London](https://www.imperial.ac.uk/news/228213/bee-flight-suffers-under-temperature-extremes/) reports bumblebees flying best near 25 to 27 °C and unwilling to fly at 15 °C or below in its tests.

The game's count starts at 8 °C and rises in a straight line to 26 °C. That start sits between the bumblebee figures (4 to 7 °C) and the honeybee figures (10 to 13 °C). At 10 °C a patch draws about a ninth of a full count and at 13 °C about a quarter. The game does not model species. No source was opened for hoverflies.

Simplified or unsourced:

* The apple dates stand for one typical variety. The RHS pages give blossom in mid and late spring and picking in early October, so the game’s ripe season runs later than they say.
* The 0.5 moisture level for fly agaric is a game threshold. Its season matches the Wildlife Trusts’ August to November.
* Visits have no chance in them. Real counts scatter.
* The 8 °C start and the straight-line rise to 26 °C are game choices that sit inside the ranges above. The sources give a rough start and no curve.

### River

In normal flow the surface moves at about 0.6 m/s on a straight reach, 0.8 m/s at the outer bank of a bend and 0.4 m/s at the inner bank, each within 0.03 m/s. Rain multiplies the speed by `1 + 0.8 × (1 - exp(-w / 20))`, where `w` is the rain of the last 48 hours in mm, with older rain counting less. The factor reaches 1.8 after heavy storms.

The float test times a cork over 10 m. The river is 26 to 38 m wide and 0.9 to 1.3 m deep.

The [National Park Service](https://www.nps.gov/articles/meandering-stream.htm) describes faster water on the outside of a bend cutting that bank away. The [USGS](https://www.usgs.gov/water-science-school/science/how-much-water-flows-during-a-storm) measured one city creek carrying about 154 times more water after about 2 inches of rain.

That is one creek, and the game does not claim it for every river.

Simplified or unsourced:

* The three speeds are set values, picked by how sharply the river curves. Nothing models the flow.
* The rain factor is a simple decay. Nothing models the land draining.
* Width and depth do not change the speed.
* On the map the glints change speed evenly from bank to bank. They are drawn faster than life so the eye can follow them.

### Reading the instruments

* A tape has 25 divisions. A thermometer is marked every degree and the compass every 5 degrees. All are read to half a division. A reading is exact at the nearest half division and close within one more.
* Sums allow 8% for a height or a speed and 10% for an age, so a slip of half a division on a tape still passes.
* The field book logs the specimen’s own value, not the half mark the player read. The result card for tree height and girth headlines the player's own worked number (`ownResult` in investigations.ts) and shows the fine value only as a comparison, such as "A fine tape says 13.6 m."
* Marble and quartz both read as pale crystals under the lens, so rock-look names them only once a scratch or vinegar reading for that rock is in the log. The family question still asks, and the explorer's rock-families clue still reads it.
* The scratch kit gives a range (the code calls it a bracket). A fingernail softer than the rock leaves a pale smear of nail, not a metal streak. Its tools are set at 2.5 for a fingernail, 3.5 for a copper coin and 5.5 for a steel nail. The logged value is the middle of the bracket: 1.75, 3, 4.5 or 7.75.

  The Mohs page below puts copper near 3 and nails anywhere from 4 to 7, so the upper two edges are near that page, not equal to it.
* Vinegar stands in for the acid. Geology.com describes limestone fizzing in cold, dilute hydrochloric acid. Vinegar is weaker, and the close-up draws a livelier fizz than it would give.
* A tree under 8 years old is too thin to core.
* Tree height from shadows is exact in the model, because the stick and the tree share one Sun.
* Only what the player reads or counts is exact in a close-up. The numbers of flower heads, petals and unripe fruit are picture details.
* The sky view shows shade air where the player stands. Its outlook gives highs and lows for the meadow in the shade.
* An investigation takes no valley time.
* Patterns check that the child's own readings agree with the conclusion. One Sun: a pair whose shadows come out backwards (the Sun moved between the two trees) is refused. Thirsty trees: each tree's distance to the water is logged, and the two other trees must stand at least 20 m farther out than the willow or alder.

  The cool ridge: both shade readings within 15 minutes, because the air itself drifts by up to about 1.6 °C an hour and the height signal is only 1.4 to 1.8 °C. Warm wings: both counts in a wind of 8 m/s or less, the wind at which the game halves visits.
* A wrong pattern answer points back at the readings and does not give the explanation. A pattern found after a wrong try pays no XP. The record of wrong tries is kept in memory only, so a reload clears it.
* Picking wild fruit tells the player to eat wild food only with an adult who knows the plant. Picked fruit, hips and nuts go to the team as Sunberries.

### Species and rocks

Every kind is a real species or rock. The [taxa file](../src/living/taxa.ts) holds the facts the field book shows. For trees, the three numbers are the full height, the girth gained in a year and the usual oldest age.

| Kind | What the game uses | Sources |
| --- | --- | --- |
| English oak, *Quercus robur* | Lobed leaves and acorns. 30 m, 2.2 cm, 600 years. Across the lowland | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/english-oak), [Ancient Tree Inventory](https://ati.woodlandtrust.org.uk/how-to-record/species-guides/oak/) |
| White willow, *Salix alba* | Narrow leaves, silvery beneath. 25 m, 3.5 cm, 100 years. Within 45 m of the river | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/white-willow) |
| Silver birch, *Betula pendula* | Small triangular leaves and white bark. 25 m, 2.5 cm, 80 years. More common at woodland edges | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/silver-birch) |
| Common alder, *Alnus glutinosa* | Round toothed leaves and small woody cones. 28 m, 2.8 cm, 150 years. Within 45 m of the river | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/alder), [Ancient Tree Inventory](https://ati.woodlandtrust.org.uk/how-to-record/species-guides/alder/) |
| Apple, *Malus domestica* | Oval leaves, white blossom and red fruit. 6 m, 1.8 cm, 80 years. Only in the orchard | [Woodland Trust, crab apple](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/crab-apple), [RHS apple guide](https://www.rhs.org.uk/fruit/apples/grow-your-own), [RHS Spartan](https://www.rhs.org.uk/plants/84790/malus-domestica-spartan-d/details) |
| Scots pine, *Pinus sylvestris* | Needles in pairs, kept all year. 35 m, 2.2 cm, 250 years. Only on the ridge | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/scots-pine), [Ancient Tree Inventory](https://ati.woodlandtrust.org.uk/how-to-record/species-guides/scots-pine/) |
| Norway spruce, *Picea abies* | Single square needles and hanging cones. 40 m, 3 cm, 300 years. Only on the ridge | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/norway-spruce) |
| Bramble, *Rubus fruticosus* | Flowers June to September. Blackberries ripe from late July to early October. Thorny | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/bramble), [foraging in September](https://www.woodlandtrust.org.uk/blog/foraging-in-september/) |
| Hazel, *Corylus avellana* | Catkins from mid-February. Nuts ripe in September and October. In the orchard and in thick woodland | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/hazel), [hazelnuts](https://www.woodlandtrust.org.uk/blog/2019/08/hazelnuts-where-and-when-to-forage/) |
| Bilberry, *Vaccinium myrtillus* | Flowers April to June. Berries ripe July to September. Only on the ridge | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/bilberry), [foraging in July](https://woodlandtrust.org.uk/blog/2021/07/foraging-in-july) |
| Dog rose, *Rosa canina* | Flowers May to August. Hips ripe in September and October. Near the fences and the cottage | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/dog-rose) |
| Red clover, *Trifolium pratense* | Pink heads, May to October. Its roots host bacteria that fix nitrogen. Open meadow | [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/red-clover), [RHS](https://www.rhs.org.uk/plants/48388/trifolium-pratense/details) |
| Dandelion, *Taraxacum officinale* | Yellow heads, March to October. The wind carries its seeds. Open meadow | [RHS](https://www.rhs.org.uk/weeds/dandelion), [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/common-dandelion) |
| Oxeye daisy, *Leucanthemum vulgare* | White rays round a yellow disc of tiny flowers, May to September. Open meadow | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/oxeye-daisy) |
| Foxglove, *Digitalis purpurea* | Purple spikes, June to September. Poisonous. Woodland edges | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/foxglove) |
| White water lily, *Nymphaea alba* | White flowers, June to August. In still or slow water, on the slow inside of river bends | [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/white-water-lily) |
| Fly agaric, *Amanita muscaria* | Joined to the roots of a birch, pine or spruce, within 12 m of one. Poisonous | [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/fungi/fly-agaric), [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/fungi-and-lichens/fly-agaric) |
| Birch polypore, *Fomitopsis betulina* | A bracket that breaks down wood. Only on birch at least 40 years old | [Kent Wildlife Trust](https://www.kentwildlifetrust.org.uk/wildlife-explorer/fungi/birch-polypore) |
| Granite | Igneous, with coarse crystals. Hardness 6.5, density 2.7 g/cm³. The ridge and the standing stones | [Geology.com](https://geology.com/rocks/granite.shtml) |
| Basalt | Igneous, with fine crystals. Hardness 6, density 2.9 g/cm³. The far south | [Geology.com](https://geology.com/rocks/basalt.shtml), [Geology Science](https://geologyscience.com/rocks/basalt/) |
| Sandstone | Sedimentary, sand grains in layers. Hardness 6, density 2.3 g/cm³. The western and central lowland | [Geology.com](https://geology.com/rocks/sandstone.shtml) |
| Limestone | Sedimentary, shelly grains in layers, some with fossils. Hardness 3, density 2.7 g/cm³. Fizzes. Near the river and east of it | [Geology.com](https://geology.com/rocks/limestone.shtml) |
| Marble | Metamorphic, from limestone, with sugary crystals. Hardness 3, density 2.7 g/cm³. Fizzes. Crystal Grove | [Geology.com](https://geology.com/rocks/marble.shtml) |
| Slate | Metamorphic, from mudstone, in flat sheets that show as stripes (layered). Hardness 4, density 2.8 g/cm³. Crystal Grove | [Geology.com](https://geology.com/rocks/slate.shtml), [Geology Science](https://geologyscience.com/rocks/metamorphic-rocks/slate/) |
| Quartz | A mineral, glassy. Hardness 7, density 2.65 g/cm³. Crystal Grove | [Geology.com](https://geology.com/minerals/quartz.shtml) |
| River | The speeds and the rain factor under River above | The two pages cited there |
| Cottage | Brick and tile, 6 m tall. Hot gas in the chimney is less dense, so it rises and draws air through the fire | [US Department of Energy](https://www.energy.gov/sites/prod/files/2014/05/f16/furnace_press_control_process_htgts6.pdf), and the fire triangle page in the Origins table |
| Signpost, fences and bridges | Pine planks and oak timber. Their facts are about the timber | The Scots pine, English oak, hazel and alder pages above |
| Standing stones | Granite, 2.0 to 3.2 m tall, round a low centre stone | [English Heritage, winter solstice](https://www.english-heritage.org.uk/visit/places/stonehenge/things-to-do/solstice/what-is-the-winter-solstice/), [description of Stonehenge](https://www.english-heritage.org.uk/visit/places/stonehenge/history-and-stories/history/description/?lang=en) |

The rock families follow the National Park Service pages in the rock cycle row above and its [igneous rocks page](https://www.nps.gov/subjects/geology/igneous.htm). Hardness follows the [Mohs scale](https://geology.com/minerals/mohs-hardness-scale.shtml). Densities are the middle of the [Engineering ToolBox](https://www.engineeringtoolbox.com/density-solids-d_1265.html) ranges.

Some numbers and details in the table have no opened source.

* Sandstone’s hardness of 6 has no source for the whole rock. Slate has no single published value, and 4 was chosen so it falls between the coin and the nail.
* Sandstone carries no fossils only because the pages opened do not mention them.
* The pink of clover and the purple of foxglove are not on the pages opened. Neither is how the seeds of clover, daisy, foxglove and water lily travel.
* The toothed leaf edges of willow and apple are not on the pages opened. The end of hazel’s catkin season is an estimate.
* Gills under a fly agaric, pores under a birch polypore and the colour words for rocks are field-guide knowledge with no opened page.
* The close-ups add details from general knowledge, such as pine needles in sheathed pairs, clover root nodules and the spotted lip of a foxglove.

### The wider valley

* **Thunder.** The flash is seen at once and the bang comes 3 seconds for each kilometre. Sound travels about 343 m/s, which is 2.9 s a kilometre, and the game uses the rule of thumb of 3. Each minute of a storm has a 30 percent chance of a flash 1 to 8.5 km away. The clue to stay indoors is in the text: never shelter under a tree. Source: [National Weather Service](https://www.weather.gov/safety/lightning-science-thunder). The 30 percent and the distances are game choices.
* **Lodestone.** Magnetite is magnetic. A compass near it swings by an angle with `tan(swing) = K / r^3`, the fall-off of a small magnet's field, so the swing at 2 m is far smaller than at 1 m (the tangent is 8 times smaller). `K` is set so the swing at 1 m is about 72 degrees. Real boulders are not perfect dipoles, and the Earth's field is treated as a constant. Source for magnetite's hardness of 5.5 to 6.5, its density of 5.2 and its magnetism: [Geology.com](https://geology.com/minerals/magnetite.shtml).
* **Cold air pools.** On a clear, still night the air near the ground cools, becomes dense and drains downhill, so hollows are colder than open ground. The model takes `min(3.5, 0.6 x depth)` °C off a hollow reading, only with cloud under 35 percent, wind under 3 m/s, no rain, and fading out as the Sun climbs past 10 degrees. Hollow depth comes from the pond bowl and from valleys cut into the ground 115 m to either side. The Met Office and the COLPEX project report that valleys are at least 1 °C colder than hilltops on about 45 percent of nights and more than 4 °C colder on about 12 percent. Sources: [Met Office](https://www.metoffice.gov.uk/blog/2026/why-frost-can-still-occur-in-late-spring), [COLPEX](https://eprints.whiterose.ac.uk/id/eprint/130494/). The 3.5 °C cap and the 0.6 per metre rate are game choices.
* **Sphagnum.** Bog moss holds about 16 to 26 times its dry weight in water. The game gives each handful 17 to 23 times, and treats a squeeze as giving back all of it. One millilitre of water weighs one gram. Source: [iNaturalist](https://www.inaturalist.org/guide_taxa/1219651).
* **Stalactites.** They grow about 0.1 to 0.25 mm a year, roughly a centimetre in a hundred years. Drips come every 4 to 20 s here, faster after wet weather. Real drip rates vary far more and often follow the season with a delay of weeks. Source: [Moore 1962, NSS Bulletin](https://legacy.caves.org/pub/journal/PDF/V24/v24n2-Moore.htm).
* **The pond.** Frogspawn is laid in March, hatches to tadpoles in about three weeks, and the tadpoles become froglets from late June to July. The pond tray holds tadpoles from April to June and newts from March to July. Counts of snails, nymphs, beetles and shrimps are game numbers that fall in cold water. Source: [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/amphibians/common-frog).
* **The mill wheel.** The wheel turns about 8 times a minute in normal flow and faster with the river factor, so it turns more after rain. The 8 a minute is a game choice. Source for how a water wheel works: [Britannica](https://www.britannica.com/technology/waterwheel).
* **Woodlice.** They lose water through their skin, so they crowd into damp, dark places, and a log has more on its damp side. The counts are game numbers. Source: [Natural History Museum](https://www.nhm.ac.uk/discover/woodlice.html).
* **The Moon over the stones.** At night the stone-sight sights the Moon along the stones, and keeps its azimuth and phase (0 to 1). It is not tied to the Sun's calendar of stones.
* **Heights and rocks.** Granite lies on the ridge and the summit crags, limestone and calcite flowstone are in Echo Cave, sandstone is by the pond, the heath is peat over sandstone and the bog has no rock. Basalt stays in the south. These follow a simple map, not a survey.
* **Found instruments.** Instruments lie in the world to be found. Old saves keep the ones they have. The almanac appears only after the first evening.

### What the drawings leave out

* Sprites are symbols, 2 to 10 times larger than life on a map where one unit is half a metre. Trees are drawn by their measured height, as 24 + 2.7 × metres in drawing units, so a 25 m willow stands taller than a 10 m hawthorn. Other kinds are not drawn to scale with each other.
* The white willow is drawn with an upright crown, as the Woodland Trust page describes it, and not with hanging curtains.
* Snow is drawn falling when the air at that height is at or below 1 °C, and it does not settle on the ground.
* Alder turns a dull olive in autumn and bilberry keeps green twigs in winter, after Trees for Life on [alder](https://treesforlife.org.uk/into-the-forest/trees-plants-animals/trees/alder/alder-facts/) and [bilberry](https://treesforlife.org.uk/into-the-forest/trees-plants-animals/plants/blaeberry/).
* Grass takes one tint a season across the whole valley.
* Leaves open and fall over weeks. Each species has a day of the year, shifted a week either way by the tree's seed: willow about 29 March, birch 6 April, apple 12 April, alder 15 April, oak 18 April. Leaves open over about 21 days in each species, and the tree's seed shifts its dates by up to a week either way.

  Colour starts between 29 September (birch) and 27 October (alder), leaves begin to fall 15 days later and are gone in 30 more. These dates are estimates in the ranges Nature's Calendar reports for Britain, not measurements for this valley. Evergreens keep their needles, and the specimen art draws crown and colour from the leaf fraction the almanac gives.
* Light is one tint for the whole view, and fog is a veil round the player.
* In the close-ups, shadow edges are crisp and a tree’s shadow ends in a straight line. Tapes and thermometers are read through a magnified inset.
* The sky view looks south, with east on the left. The Moon is a flat symbol and the North Star sits exactly on the pole. The OpenStax chapter above says the pole’s height equals the latitude and that the star is close to the pole.
