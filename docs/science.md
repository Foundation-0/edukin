# Science challenges

Edumon asks players ages 10 and up to make a prediction, then shows how the science explains the result. Each creature teaches three challenges. The first introduces an idea, the second asks players to apply one, and the third combines evidence, a condition, or two effects. The creatures and their powers belong to the story. The predictions use real science.

Lessons live in [src/lessons.ts](../src/lessons.ts). The game uses the first lesson to unlock a move. The third lesson, together with a pattern the player works out in the valley, unlocks evolution.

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

The bells of Bellwater hang over the pools like glasses with water in them: the fuller the pool, the lower its note. Water on the wall of a glass gives it more to move, so it swings more slowly when tapped. The notes themselves are picked from the scale the music is in, and the strip of waves shows fewer, wider waves for a lower note, not a measured frequency. Three equal pools give one note. Lantern Peak's signal is seen from the front by the pilot and from behind by the ferry, so left and right change places. The windmill, the pears that need a drop each, the ferry's answer and the storm that parts are story.

## The living valley

Sunleaf Valley sits at 45 degrees north. One second of walking is one valley minute, a year has 365 days and a new game starts at 08:00 on 15 May, when the trees are in leaf and the insects are flying. A save from before keeps its own clock.

The [almanac](../src/living/almanac.ts) works out the sky from the clock and a seed saved with the game, so the same moment always gives the same sky. Each tree, rock and river bank is a [specimen](../src/living/specimens.ts) with its own numbers.

A [checker in Python](../tools/verify-almanac.py) shares no code with the game. It recomputes the Sun, the Moon, sunrise and sunset, the tide, shadows, the calendar and the pressure curve at 600 random moments and 8 fixed anchor moments across three years. All 50 checks pass in three Python modes, and the largest difference in any angle is 1.4e-13 degrees.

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
* Sunrise and sunset are when the Sun’s centre crosses a flat horizon. Air does not bend the light. Whole minutes round toward the daylight: sunrise up, sunset down.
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
| Below 1001 hPa with sea-level air above 12 °C, in a burst window of 20 to 60 minutes | Storm | Cumulonimbus | 5 to 10.8 mm an hour |

Rain starts only when the curve drops below 1005 hPa, so a falling barometer always comes first. A thunderstorm is one short burst inside such a spell. The burst is latched on gate-held minutes, so a brief blink of the pressure gate cannot end it early, and it runs toward its full 20 to 60 minutes inside the low spell that holds it. A low spell that holds the gate for only a few minutes can still cut a burst short, which is why most bursts run their full length and a few at the edge of a spell do not. Bursts favour the afternoon. Between bursts it is ordinary rain.

Rain totals come from hourly buckets that sample the rain rate four times an hour, so a 48 or 72 hour total can differ from minute-by-minute addition of the displayed rate by a few millimetres. Soil moisture, the river, the dew point, the fog rule and the patterns all read the same buckets, so comparisons stay fair.

Over a year with three seeds, about 1,035 to 1,066 mm of rain fell, the wettest day held under 50 mm and the longest storm lasted under an hour. That is in the range of a wet temperate valley, which gets very roughly 600 to 1,200 mm. Wind speed is `1 + 11 × min(1, change)` m/s, where `change` is the size of the pressure change in hPa an hour over the last three hours.

A storm blows at 8 m/s or more. The wind comes from the south-west on average and swings with the pressure waves.

Fog forms only around dawn, from an hour before sunrise to an hour and a half after. It needs a clear or fair sky, wind below 3 m/s (the wind speed shown, rounded to 0.1), at least 1 mm of rain in the last 48 hours and air within 1 °C of its dew point. Over a year with three seeds, rain fell about 18% of the time and fog came on 24 to 25 days.

Precipitation is snow when the air where you stand is at or below 1 °C. The same rate counts melted snow, in mm of water an hour. The meadow and the ridge can differ on one day, with rain below and snow above, because the ridge air is about 1 °C cooler. Over a year the meadow had snow for about 250 hours.

Soil moisture is `0.1 + 0.9w / (w + 8)`, where `w` is the rain of the last 72 hours in mm, with older rain counting less. Over a year it ranged from 0.10 to about 0.85. Fly agaric caps and the companions’ remarks read it.

[NOAA JetStream](https://www.noaa.gov/jetstream/clouds/ten-basic-clouds) describes the cloud types the sky view names. The [National Weather Service](https://www.weather.gov/mfl/beaufort) table gives the Beaufort wind names. No source was opened for the pressure curve, the pressure bands, the fog rule or the soil rule.

Simplified or unsourced:

* The valley is one place with one curve. There are no fronts. Wind, cloud and rain are all read from the same pressure.
* Cloud cover jumps where one sky meets the next, but the air temperature follows the eased cover over the last half hour, so it steps by at most about 0.2 °C in a minute there.
* The storm test uses the air before rain cools it.
* Snow does not settle. It falls and melts, and the ground shows no cover. The snow line is a single 1 °C test on the air at the player's height.
* The three-day outlook reads the same curve, so it is never wrong. A real forecast can be.
* Fog does not dim the light.
* On the map, rain slants as if drops fall at 7 m/s. Lightning is a flash with no bolt and no wait for thunder. Cloud shadows are drawn for cumulus only.

### Temperature

Shade air at the meadow is a seasonal mean, `10 + 9 sin(2π(d - 110) / 365)` °C, plus a daily swing of `6 × (1 - 0.6 × cover)` that follows a cosine from the warmest moment at 15:00 down to the coldest at that day's sunrise, and back up. The air cools all night and never warms before the Sun is up. Rain takes off 1.5 °C. Cloud cover and rain do not act in one step: the air answers to the average of the last 30 minutes, so a front cools it over about half an hour and two readings a minute apart differ by at most 0.2 °C over a year. Height takes off 6.5 °C for each kilometre.

The meadow is flat and the ground climbs to the summit of Starfall Ridge, about 175 m above it, where the air is about 1 °C cooler. Heights come from one model (`heightAt` in `src/curiosity/geography.ts`). [Penn State METEO 300](https://courses.ems.psu.edu/meteo300/node/594) gives that rate and a usual range of about 5 to 8.

A thermometer held in direct Sun reads up to 6 °C high: `6 × sin(elevation) × (1 - cover)`, using the same eased cover as the shade air, so a cloud crossing the Sun moves it by under 0.5 °C in a minute. [Penn State METEO 3](https://courses.ems.psu.edu/meteo3/book/export/html/1974) explains why air temperature is read in the shade. The river is `10 + 7 sin(2π(d - 125) / 365)` °C with an afternoon swing of up to 0.8 °C. It lags the air by about two weeks and changes less.

The dew point is the seasonal mean minus 7.5 °C, plus 6 °C times the soil moisture, less 1.9 °C for each kilometre of height (moist air cools more slowly with height than the air around it, so the gap to the air stays near the gap at sea level), and never above the air. Falling rain puts it 0.3 °C under the air, eased in over the same half hour from the first rainy minute, so it moves by under 1 °C in a minute.

The cap at the air temperature binds above the cloud base: air at 300 m is saturated whenever the gap at the meadow is 1.38 °C or less, because the gap shrinks 4.6 °C for each kilometre.

Simplified or unsourced:

* The warmest hour is always 15:00 and the coldest is sunrise. The daily swing is the same size in every season.
* The ridge is a smooth model of a hill. Real hills are lumpier.
* No source was opened for the seasonal curve, the daily swing, the 6 °C Sun error, the river curve or the dew point rule.
* The companions’ remarks state general rules, such as rock warming faster than water, beside the model’s own air and river temperatures. No source was opened for those rules. The model has no rock temperature, so no remark states one. Cindrift's rock line compares the air with the river only when they differ by at least 2 °C, and otherwise asks which warms faster.

  A companion never states a value that an investigation asks the player to measure.
* The Moon remark says the Sun always lights half of the Moon, and that the phase is how much of that lit half faces us.

### Trees and rings

A tree’s height is `maxHeight × (1 - exp(-k × age))`, varied by up to 4% and never above the full height of its species. Its girth at 1.3 m is the yearly gain of its species times its age, give or take 15%. Ages run from 6 to 377 years. The girth investigation turns this round. Girth divided by the yearly gain estimates the age, and the game says a core gives the true one.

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

An apple tree blossoms from 21 April to 21 May and carries ripe fruit from 8 September to 28 October. Bramble, bilberry and dogrose flower for months in nature and fruit while still flowering; the game grades one stage at a time, so the blossom drawn on the map gives way to forming fruit ten days after blossom opens, while remarks and insect visits still follow the season. Hazel catkins are wind-pollinated and make no nectar, so insects do not visit them. Fly agaric shows caps from 19 August to 17 November when soil moisture is 0.5 or more. Birch polypore's bracket can be seen all year.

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

In normal flow the surface moves at about 0.6 m/s on a straight reach, 0.8 m/s at the outer bank of a bend and 0.4 m/s at the inner bank, each within 0.03 m/s. Rain multiplies the speed by `1 + 0.8 × (1 - exp(-w / 12))`, where `w` is the rain of the last 48 hours in mm, each hour weighted by `exp(-age / 18 h)` so older rain counts less. The After the rain pattern judges its two readings by this same `w` (under 1 mm and 6 mm or more). The factor reaches 1.8 after heavy storms.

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
* A wrong pattern answer gets a reply to that very idea, points back at the readings and does not give the explanation. A pattern found after a wrong try pays no XP. The record of wrong tries is kept in memory only, so a reload clears it.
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
| White water lily, *Nymphaea alba* | White flowers, June to August. In still water at Reed Pond | [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/white-water-lily) |
| Fly agaric, *Amanita muscaria* | Joined to the roots of a birch, pine or spruce, within 12 m of one. Poisonous | [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/fungi/fly-agaric), [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/fungi-and-lichens/fly-agaric) |
| Birch polypore, *Fomitopsis betulina* | A bracket that breaks down wood. Only on birch at least 40 years old | [Kent Wildlife Trust](https://www.kentwildlifetrust.org.uk/wildlife-explorer/fungi/birch-polypore) |
| Granite | Igneous, with coarse crystals. Hardness 6.5, density 2.7 g/cm³. The ridge, the summit crags, the waterfall and the standing stones | [Geology.com](https://geology.com/rocks/granite.shtml) |
| Basalt | Igneous, with fine crystals. Hardness 6, density 2.9 g/cm³. The south of the first valley, Old Mill and the Coast Path | [Geology.com](https://geology.com/rocks/basalt.shtml), [Geology Science](https://geologyscience.com/rocks/basalt/) |
| Sandstone | Sedimentary, sand grains in layers. Hardness 6, density 2.3 g/cm³. The western and central lowland, the heath, Reed Pond and Old Wood | [Geology.com](https://geology.com/rocks/sandstone.shtml) |
| Limestone | Sedimentary, shelly grains in layers, some with fossils. Hardness 3, density 2.7 g/cm³. Fizzes. Near the river and east of it, and in Old Wood | [Geology.com](https://geology.com/rocks/limestone.shtml) |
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

The map is four times the area of the first valley: 1,240 m by 936 m, with the first valley in the middle at its old coordinates. One map unit is half a metre. [`BOUNDS` in geography.ts](../src/curiosity/geography.ts) holds the size and a test pins `land.ts` to it. The same file names the places and gives the ground its height.

**The hill.** `heightAt` rises from the meadow to a summit 174 m above it, and the ground south of the ridge's foot (about 100 m north of the meadow) stays within 3 m of flat. The river drops about 16 to 19 m at the waterfall into the plunge pool. About 5 percent of the map is steeper than 30 degrees. That ground cannot be walked, except within 7 m of a trail.

Tests in `curiosity-land.test.ts` pin the summit between 170 and 190 m, the fall between 15 and 20 m, under 6 percent steep ground and every trail under 30 degrees. The hill is a smooth model, not a survey. Trees stop above 110 m and nothing stands on a slope steeper than 35 degrees.

**The river** begins at the waterfall, high on the ridge (the plunge pool is about 83 m up), and runs south through the first valley, where its course is the old one. Above the falls the ravine is dry. The plunge pool, Reed Pond and a mill race are the only other open water.

**Stepping stones.** A row of flat stones crosses the river about 150 m north of the top bridge. They can be walked on only when the river factor is under 1.02 and no rain at all has fallen in the last seven days. The first rule is `steppingStonesOpen` in land.ts and the second is `stonesOpen` in worldlayer.ts.

The factor is exactly 1 when no rain fell in the last 48 hours, and the factor rule alone holds on about 15 to 17 days of an average month. The seven dry days are a game rule with no source. [NOAA](https://www.weather.gov/safety/flood-turn-around-dont-drown) warns that 15 cm of fast water can knock an adult over, which is why the stones sit under water the rest of the time.

**Places.** Fourteen places have names, and a name shows on the map only after the player walks there: Sunleaf Meadow, Willow Banks, Amber Orchard, Crystal Grove, Starfall Ridge, Ridge Summit, Old Wood, the Waterfall, Echo Cave, Reed Pond, Heath and Bog, Old Mill, Stepping Stones and Coast Path. Inside the first valley the old boundaries hold unless a new small place covers the point.

**Rocks and plants by place.** Rock follows the place, with limited data behind it.

* Granite lies on the ridge, the summit and the waterfall. Flowstone is in Echo Cave only.
* Marble, slate and quartz lie in Crystal Grove. The lodestone is there too.
* Sandstone lies by Reed Pond and across the heath and the western meadow. The bog has no rock, because it is peat over sandstone.
* Old Wood has 60 percent sandstone and 40 percent limestone. Limestone also lies near the river and east of it.
* Basalt lies in the south of the first valley, at Old Mill and on the Coast Path.
* These follow a simple map, not a survey. The code that first placed them is `rockFor` in tools/specimens-by-chance.ts.

The valley now holds 1,682 specimens of 48 kinds. Old Wood has oak, beech, holly, birch, hazel, bramble, bluebells and fallen logs. The heath has heather, bilberry, bog moss and sundew. Reed Pond has willow, alder, reed and the water lilies, which moved there from the river.

Four specimens carry a feature: a hollow oak in Old Wood, a lightning-scarred oak in the meadow, a cracked geode in Crystal Grove and a stalactite in Echo Cave.

### Moving or adding a plant

Every plant, rock and other thing has a row in [specimen-table.ts](../src/living/specimen-table.ts). The top of the file says what each column is. Chance placed them once. Now they are kept by hand, so moving a river or a path changes no plant.

* **Move one:** change its x and y. Leave its kind, number, species and seed alone, because a child's save remembers it by them. The game measures its height above the meadow and its distance to water on the land.
* **Check what was near it:** sun or shade, and the width, depth, bank and speed of a river spot, are written in the row. If a tree or the river moves, put them right by hand. The tests name every flower whose word is wrong.
* **Look where it stands now:** it must not stand in the water, on a path or outside the map. After the river or a path moves, that goes for everything near it. The tests name what stands in the water or outside the map, and every small plant on a path. Look at trees and rocks near a path yourself, because a few of them have always stood at one.
* **Add one:** put its row at the very end, with a number its kind has never had. `npx tsx tools/specimens-table.ts` checks the rows and names the next free number. A tree's height and girth must fit its age, and the tests say what the growth law gives. Then add its species at the end of its list in `tests/kept/specimen-species.json`. Put the new total and the new number of its kind in game-design.md and in `tests/living-specimens.test.ts`, and the new total above.
* **Never take one away** and never use its number again. If it has no place left, move it.
* **The first change to the land or to a row** also removes `tools/specimens-by-chance.ts`, `tests/specimen-chance.test.ts` and the `--first` part of the tool. They only show that the table began as the valley chance had made. The [table tests](../tests/specimen-table.test.ts) stay: every number keeps its species, and a long old save loads whole.

### New kinds

The kinds added for the wider valley are in the table below. Each fact is in [the taxa file](../src/living/taxa.ts). Tree numbers are full height, yearly girth gain and usual oldest age.

| Kind | What the game uses | Sources |
| --- | --- | --- |
| Beech, *Fagus sylvatica* | Smooth silver bark, oval wavy-edged leaves, nuts in prickly cases. 40 m, 2.3 cm, 300 years. Old Wood | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/beech), [Ancient Tree Inventory](https://ati.woodlandtrust.org.uk/how-to-record/species-guides/beech/) |
| Holly, *Ilex aquifolium* | Evergreen, spiny leaves, red berries on female trees. 15 m, 1.5 cm, 300 years. Old Wood | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/holly) |
| Heather, *Calluna vulgaris* | Purple flowers July to September, poor acid soil. The heath | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/heather) |
| Bluebell, *Hyacinthoides non-scripta* | Flowers April and May before the canopy closes. Old Wood | [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/plants/wild-flowers/bluebell) |
| Round-leaved sundew, *Drosera rotundifolia* | Sticky red hairs hold insects. Flowers July and August. The bog | [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/round-leaved-sundew), [Plantlife](https://www.plantlife.org.uk/plants/round-leaved-sundew/) |
| Common reed, *Phragmites australis* | A grass in shallow water, pollinated by wind. Reed Pond | [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/wildflowers/common-reed), [RSPB](https://www.rspb.org.uk/our-work/conservation/habitats/reedbeds/) |
| Bog moss, *Sphagnum* | Holds 16 to 26 times its dry weight in water. The bog | [iNaturalist](https://www.inaturalist.org/guide_taxa/1219651), [IUCN UK Peatland Programme](https://www.iucn-uk-peatlandprogramme.org/about-peatlands) |
| Fairy ring champignon, *Marasmius oreades* | A tan toadstool of grass that fruits in rings. From mid May to mid November in the game | [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/fungi/fairy-ring-champignon) |
| Magnetite (lodestone) | Magnetic iron oxide. Hardness 6, density 5.2 g/cm³. One boulder in Crystal Grove | [Geology.com](https://geology.com/minerals/magnetite.shtml), [Britannica](https://www.britannica.com/science/lodestone) |
| Flowstone | Banded calcite from dripping water. Hardness 3, density 2.7 g/cm³. Fizzes. Echo Cave | [National Park Service](https://www.nps.gov/ozar/learn/education/speleothems.htm), [Moore 1962](https://legacy.caves.org/pub/journal/PDF/V24/v24n2-Moore.htm) |
| Pond | Still water, frogspawn in spring, snails and nymphs all year | [Freshwater Habitats Trust](https://freshwaterhabitats.org.uk/habitats/pond/), and the common frog page under The pond below |
| Waterfall | A river dropping over hard rock into a plunge pool | [USGS](https://www.usgs.gov/special-topics/water-science-school/science/waterfalls-and-the-water-cycle), [Britannica](https://www.britannica.com/science/waterfall) |
| Mill race, waterwheel | A channel from the river to a wheel that turns faster in fuller water | [Historic England](https://historicengland.org.uk/listing/selection-criteria/scheduling-selection/ihas-industrial/), [Britannica](https://www.britannica.com/technology/waterwheel), [USGS](https://www.usgs.gov/special-topics/water-science-school/science/streamflow-and-water-cycle) |
| Millstone | Grooved stone pairs that crush grain | [Britannica](https://www.britannica.com/technology/millstone) |
| Dead log | A home for woodlice, beetles and fungi | [Natural History Museum](https://www.nhm.ac.uk/discover/woodlice.html), [Woodland Trust](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/habitats/deadwood/) |

Not on any page opened: the growth constant `k` and the girth rate of beech and holly, how bluebell and sundew seeds travel, and the champignon's moisture threshold of 0.4.

Estimates: the end of the sundew's flowering, and the beech's leaf dates (open about 15 April, colour from about 17 October), which are set in the range Nature's Calendar gives. Magnetite's hardness of 6 is the middle of 5.5 to 6.5.

### Storms, magnets and cold air

* **Thunder.** The flash is seen at once and the bang comes 3 seconds for each kilometre. Sound travels about 343 m/s, which is 2.9 s a kilometre, and the game uses the rule of thumb of 3.
* In a storm each minute has a 30 percent chance of a flash, 1 to 8.5 km away in half-kilometre steps (`thunderAt` in almanac.ts). The text says to stay indoors and never shelter under a tree. Source: [National Weather Service](https://www.weather.gov/safety/lightning-science-thunder). The 30 percent and the distances are game choices.
* **Lodestone.** Magnetite is magnetic. A compass near it swings by an angle with `tan(swing) = K / r^3`, the fall-off of a small magnet's field, so the tangent at 2 m is 8 times smaller than at 1 m.
* `K` is set so the swing at 1 m is about 70 to 73 degrees (the boulder's seed moves it 10 percent either way). At 2 m the swing is about 19 to 22 degrees. The compass sits due east of the stone, so the stone's field is square to the Earth's. Real boulders are not perfect dipoles. Magnetite's hardness, density and magnetism come from the Geology.com page in the table above. The code is `planCompassSwing` in investigations.ts.
* **Cold air pools.** On a clear, still night the air near the ground cools, becomes dense and drains downhill, so hollows are colder than open ground. The model takes `min(3.5, 0.6 x depth)` °C off a hollow reading. It does this only with cloud under 35 percent, wind under 3 m/s and no rain.
* The cooling is full while the Sun is at the horizon or below and gone by 10 degrees up (`coldPool` in almanac.ts). Hollow depth is the pond bowl (6 m at its centre) or any spot below the ground 115 m to either side (`hollowDepth` in specimens.ts).
* The Met Office and the COLPEX project report that valleys are at least 1 °C colder than hilltops on about 45 percent of nights and more than 4 °C colder on about 12 percent. Sources: [Met Office](https://www.metoffice.gov.uk/blog/2026/why-frost-can-still-occur-in-late-spring), [COLPEX](https://eprints.whiterose.ac.uk/id/eprint/130494/). The 3.5 °C cap and the 0.6 per metre rate are game choices.
* **Stone-sight by Moon.** At night the stone-sight keeps the Moon's azimuth and phase (0 to 1). The Moon must be at least 2 degrees up in a dark sky, with no fog and a clear or fair sky. It counts as over a stone within 4 degrees, as the Sun does. It never counts toward the stone calendar, which needs the Sun.

### Mill, logs, pond, moss and cave

* **The mill wheel.** The wheel turns 8 times a minute at normal flow and 8 times the river factor when the river is fuller. The count in 30 seconds is half of that, rounded. A factor of 1.8 after heavy rain gives about 14 turns a minute. The 8 a minute is a game choice. How a water wheel works is on the Britannica page in the table above. The code is `planWheelTurns`.
* **Woodlice.** They lose water through their skin, so they crowd into damp, dark places, and a log has more on its damp side. The Natural History Museum page is in the table above. The counts are game numbers.
* The damp side gets `5 + 13 x soil moisture`, plus up to 3. The dry side gets `1 + 3 x (1 - moisture)`, times a seeded 0.3 to 1. Each is times an activity factor of `(air + 2) / 12` held between 0.25 and 1. A quarter of the animals are beetles (`planLogCount`).
* **The pond.** Frogspawn is laid in March and hatches in about three weeks, and the tadpoles become froglets from the start of July. A net holds tadpoles from April to June and newts from March to July. Source: [Wildlife Trusts](https://www.wildlifetrusts.org/wildlife-explorer/amphibians/common-frog).
* Counts of snails, nymphs, beetles and shrimps are game numbers. They fall in cold water, with activity `(water °C - 3) / 10` held between 0.3 and 1 (`planPondDip`). The tray's dates and the wonder's dates in wonders.ts differ by a few days.
* **Sphagnum.** Bog moss holds about 16 to 26 times its dry weight in water (the iNaturalist page in the table above). The game gives each handful 17 to 23 times and treats a squeeze as giving back all of it. One millilitre of water weighs one gram. A dry handful weighs 4 to 8 g.
* **Stalactites.** They grow about 0.1 to 0.25 mm a year, roughly a centimetre in a hundred years (the Moore 1962 paper in the table above). In the game a drip comes every `4 + 16 x (1 - soil moisture)` seconds, so about 4 s in soaked ground and 18 s in a dry spell.
* Real drip rates vary far more and often follow the season with a delay of weeks. Echo Cave opens when the lantern is in the kit.

### Wonders

A wonder is a rare real event that the game shows only when the almanac's conditions hold. Each is a pure function of the minute, the save's seed and the place, in [wonders.ts](../src/curiosity/wonders.ts). A test sweeps a year on two seeds to check that each one happens and never outside its conditions. Dates count from 1 January in a 365 day year.

The last column counts the hours a year a wonder is on at the place where it lives (the meadow for sky wonders), sampled every 5 minutes on seeds 7, 12345 and 99.

| Wonder | The game shows it when | Function | Hours a year |
| --- | --- | --- | --- |
| Rainbow | Liquid rain fell in the last 29 minutes, the Sun is 0 to 42 degrees up and cloud cover is 0.92 or less. Brighter with a low Sun, fresh rain and thin cloud | `rainbowStrength` | 7 to 9 |
| River mist | Within an hour of sunrise, wind under 2 m/s and air within 1 °C of its dew point, anywhere but the ridge, the summit and Echo Cave | `mistStrength` | 40 to 46 |
| Dew on webs | From an hour before sunrise to an hour and a half after, a clear sky, wind under 2 m/s, air above 0.5 °C and within 1 °C of dew point | `dewStrength` | 11 to 19 |
| Hoar frost | The same window and sky, with air at 0 °C or below | `frostStrength` | 5 to 16 |
| Meteor shower | A clear sky, Sun 12 degrees below the horizon and after 22:00, on a shower night. A bright Moon cuts it by up to 55 percent | `meteorStrength` | 84 to 111 |
| Moon halo | The almanac's high thin cloud, the Moon over 3 degrees up and at least a third lit, and a dark sky | `haloStrength` | 115 to 135 |
| Fairy ring | 1 September to 30 November, at least 2 mm of rain in the last 72 hours, in the meadow | `fairyStrength` | 1,275 to 1,422 |
| Frogspawn and tadpoles | Spawn from 1 March to 9 April, tadpoles from 10 April to 30 June, at Reed Pond | `frogStrength` | 2,928 |
| Dawn chorus | 1 April to 30 June, from 30 minutes before sunrise to an hour after. Rain cuts it to 40 percent and wind over 8 m/s to 60 percent | `chorusStrength` | 136 |
| Glow-worms | 15 June to 15 August, Sun 8 degrees below the horizon, 21:00 to 02:00, no rain and air above 10 °C, on the heath and in the orchard | `glowStrength` | 251 to 253 |
| Swallows | 10 April to 20 September in daylight, over the meadow, Willow Banks, Old Mill and Reed Pond. Fewer in rain | `swallowStrength` | 2,345 |
| Bluebell carpet | 15 April to 25 May in daylight in Old Wood | `bluebellStrength` | 582 |
| Mayfly swarm | 1 May to 30 June, from 2 hours before sunset to half an hour after, wind under 2.5 m/s, no rain, air at 12 °C or more, in the meadow, Willow Banks, Stepping Stones and Old Mill | `mayflyStrength` | 17 to 48 |

Meteor showers are the Perseids from 17 July to 24 August (best night 12 to 13 August) and the Geminids from 4 to 17 December (best night 13 to 14 December). Strength rises to the best night and falls after it.

The dates and facts come from the sources named in the code. The windows and thresholds are game choices set inside those ranges. These pages were not reopened for this update.

* Rainbows and halos: Met Office pages on [rainbows](https://www.metoffice.gov.uk/weather/learn-about/weather/optical-effects/rainbows) and [halos](https://www.metoffice.gov.uk/weather/learn-about/weather/optical-effects/halos).
* Meteor showers: the [International Meteor Organization calendar](https://www.imo.net/resources/calendar/).
* Fairy rings: the [RHS](https://www.rhs.org.uk/disease/fairy-rings).
* Dawn chorus: the [RSPB](https://www.rspb.org.uk/birds-and-wildlife/advice/how-you-can-help-birds/dawn-chorus/).
* Glow-worms: [Buglife](https://www.buglife.org.uk/bugs/bug-directory/glow-worm/).
* Swallows: the [BTO](https://www.bto.org/understanding-birds/birdfacts/swallow).
* Bluebells: the Woodland Trust bluebell page in the table above.

Simplified or unsourced:

* The almanac has one cloud number for the whole sky. Right after rain it stays at about 0.89, so the design's limit of 0.8 would never let a rainbow appear. The game accepts 0.92 (`RAIN_GAP_COVER`). A real bow needs the Sun to shine through a gap while rain falls elsewhere, and the game cannot show that gap.
* The almanac has one high cloud kind, cirrus, and it shows only in a clear, high-pressure sky while the pressure falls. The halo reads that as the thin ice veil a real halo needs.
* The 22 degree halo and the 42 degree bow are the real angles. The game draws them. The player does not measure them.
* The Geminid window ends on 17 December. The International Meteor Organization's own window is wider.
* Swallows, mayflies, glow-worms and the dawn chorus scale with warmth, rain and wind by game rules.
* Seen wonders go in the sky view's "Rare sky events" list, which says when each is next likely in the coming three days. It uses the same functions, so it matches the world, and the words say "chance".

### Battle and the sky

A move's damage is scaled by a factor between 0.6 and 1.4 from the real sky at the place and minute of the meeting. The player's moves and the wild creature's moves both use it. The rules are in [conditions.ts](../src/curiosity/conditions.ts) and each shows one plain sentence in the battle screen.

* **Sun Sip** follows the light: the Sun's height against 60 degrees, times the clear share of the sky. At night it is 0.6.
* **Thermal Lift** uses the same light measure, because the Sun warms the ground and the ground heats the air above it.
* **Solar Flare** follows the light too. Rain takes 10 percent off fire moves, and rain damps them more the heavier it falls. Heat Tap gains 15 percent on warm sunny rock.
* **Vapor Veil** is strongest when the air is close to its dew point (1.4 at a gap of 0, 0.6 at 6 °C or more). **Cloud Cover** follows the cloud cover.
* **Flash Flood** follows the river factor, from 0.6 at normal flow to 1.4 after heavy rain.
* **Magnet Lift** weakens with distance from the lodestone, over 200 m. **Coil Surge** is strongest in a thunderstorm and when the air is dry, since dry air lets static build up.
* **Horolune's moves** are stronger in the dark and with a bright Moon high up. Full dark needs the Sun 12 degrees down.
* **Shardle's moves** are always 1: rocks change over thousands of years, not hours.

These follow the direction of a real cause. The sizes are game choices with no source. Light is the Sun's height times the clear fraction of the sky and leaves out haze. The code cites the National Weather Service lightning page from the Origins table and the [USGS](https://www.usgs.gov/special-topics/water-science-school/science/humidity-and-water) on humidity.

### Found instruments

New games start with the stick and tape and the hand lens. The other ten instruments lie in the world to be found, and each asks one question about how it works. A wrong answer costs nothing. Old saves keep the instruments their lessons earned. The almanac appears on the cottage sill only after the first dusk of a new game.

### Wind, seeds and the shy kin

The rules are in [wind.ts](../src/play/wind.ts), [seeds.ts](../src/play/seeds.ts), [clocks.ts](../src/play/clocks.ts) and [shy.ts](../src/play/shy.ts). The design is in [play.md](play.md).

* **A dandelion seed falls slowly and steadily.** Air squeezing through its parachute of hairs holds a ring of spinning air above it, and the seed settles at roughly a third of a metre a second. Cummins and others measured this in "A separated vortex ring underlies the flight of the dandelion", Nature 562, 414–418 (2018).
* **While it falls, the wind carries it.** How far it lands is the wind's speed times the time it stays up. So a seed goes downwind, farther in a stronger wind, and farther from a higher start. The game works this out step by step for each seed. It is not a stored answer.
* **Rising air is what takes seeds far.** Bare ground and rock in sunshine warm the air above them and that air rises. In the game a seed over a sunlit path sinks at about half speed, and over a sunlit boulder it can climb. Nothing rises at night or under cloud. Tackenberg, Poschlod and Kahmen found that updraft, not wind speed, decides long flights: "Dandelion seed dispersal: the horizontal wind speed does not matter for long-distance dispersal – it is updraft!", Plant Biology 5, 451–454 (2003).
* **From the airship, seeds show the air.** A seed sinks through the air around it at about 0.4 m/s, with small differences from seed to seed, so it travels with that air. The rules are in [tufts.ts](../src/sky/tufts.ts) and use the flight's own air ([air.ts](../src/sky/air.ts)). In open air a seed takes up the wind for its height within a second and is left behind by the ship. In a warm column over sunlit rock the air climbs faster than the seed sinks, so the seed goes up, and it follows the column as the column leans downwind. Where wind meets a cliff the air is pushed up the face and the seeds go with it. This is the updraft finding of Tackenberg and others again, seen from above.
* **Clocks shut in the damp.** The hairs fold together when wet, so the plant keeps its seeds for dry air, when they will fly well. In the game no seed leaves a head in rain or fog, while the ground is still wet from rain in the last three hours, or while dew lies. Seale and others, "Environmental morphing enables informed dispersal of the dandelion diaspore", [eLife 11:e81962](https://doi.org/10.7554/eLife.81962) (2022).
* **Flower heads close at night and in dull weather**, and dandelions do well on trodden ground and path edges, which is where the game grows more of them. Both from the [RHS dandelion page](https://www.rhs.org.uk/weeds/dandelion).
* **Wind comes in gusts.** The almanac gives one wind for the valley each minute. The game adds bands of faster air that travel downwind at about the wind's own pace, with the direction swinging a little as each passes. Stull, "Practical Meteorology" (2017), chapter 18, describes eddies carried along by the mean wind and gusts of 1.3 to 1.6 times the mean over open country. The game softens this: a gust band is 0.55 to 1.45 times the mean, so a child sees the lulls and the gusts without a storm. The band spacing, the swing and the softer range are game choices.
* **The Spriglet behaves like a small wild animal.** It bolts from someone walking at it, and comes closer to someone who keeps still. This is how people who study wild animals get near them, but the distances and the amounts of trust are game choices with no source. A Spriglet is not a real animal and nothing eats dandelion seeds by leaping for them.

What is changed for play:

* Seeds are symbols, drawn far larger than life like everything small in the valley, and they fly much too far. A real seed let go at grass height mostly lands within a few metres. In the game a strong breeze carries one over a hundred metres on the map so that a child can watch it go.
* Growth is far too fast. A sown seed shows two leaves within the hour, flowers the next day and carries a clock the day after. A real dandelion takes two months or more. A head that has lost its seeds is ripe again in six hours.
* A head holds eleven seeds. A real one holds a hundred or more.
* The clock at the airship's bow holds fourteen seeds and is ripe again in a little over two seconds. The pull toward the middle of a warm column and the turn round it are game choices, made so that the column's shape can be seen.
* The first morning of a new game is picked to be dry and breezy. The weather seed is moved on until the first six hours have no rain, fog or dew and a wind between 2.6 and 7.5 m/s. After that the weather is untouched.

### What the drawings leave out

* Sprites are symbols, 2 to 10 times larger than life on a map where one unit is half a metre. Trees are drawn by their measured height, as 24 + 2.7 × metres in drawing units, so a 25 m willow stands taller than a 10 m hawthorn. Other kinds are not drawn to scale with each other.
* The white willow is drawn with an upright crown, as the Woodland Trust page describes it, and not with hanging curtains.
* Snow is drawn falling when the air at that height is at or below 1 °C, and it does not settle on the ground.
* Alder turns a dull olive in autumn and bilberry keeps green twigs in winter, after Trees for Life on [alder](https://treesforlife.org.uk/into-the-forest/trees-plants-animals/trees/alder/alder-facts/) and [bilberry](https://treesforlife.org.uk/into-the-forest/trees-plants-animals/plants/blaeberry/).
* Grass takes one tint a season across the whole valley.
* Leaves open and fall over weeks. Each species has a day of the year, shifted a week either way by the tree's seed: willow about 29 March, hazel 26 March, birch 6 April, apple 12 April, alder and beech 15 April, oak 18 April. Leaves open over about 21 days in each species, and the tree's seed shifts its dates by up to a week either way.

  Colour starts between 30 September (birch) and 23 October (alder) on an average tree, leaves begin to fall 15 days later and are gone in 30 more. These dates are estimates in the ranges Nature's Calendar reports for Britain, not measurements for this valley. Evergreens keep their needles, and the specimen art draws crown and colour from the leaf fraction the almanac gives.
* Light is one tint for the whole view, and fog is a veil round the player.
* In the close-ups, shadow edges are crisp and a tree’s shadow ends in a straight line. Tapes and thermometers are read through a magnified inset.
* The sky view looks south, with east on the left. The Moon is a flat symbol and the North Star sits exactly on the pole. The OpenStax chapter above says the pole’s height equals the latitude and that the star is close to the pole.
* Pulling the Sun in the sky view shows the real Sun of that minute today, with the cloud taken away. The stick's shadow is worked out the same way as every other shadow in the valley. The words round it: "short" is under 0.8 of the stick's height, "about as long as the stick" is up to 1.5, and "long" is more.
