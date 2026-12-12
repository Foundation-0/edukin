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

The [bean beds](../src/bean-model.ts) have plentiful water and equal growing time. Each day the smaller of the light setting and the carbon dioxide capacity sets sugar production. Normal air caps it at two units and extra carbon dioxide raises that cap to three. The conversion of three sugar units to one new leaf is a game rule. The sliders illustrate a limiting factor. They cannot predict a harvest.

The [lesson models](../src/art/experiment-model.ts) use relative quantities. The evaporation scene keeps liquid plus vapor at 100 units. The slope model lets soil absorb six of ten drops while smooth stone absorbs none. The heat colors, coil lift and rock transformations illustrate trends. A slider position has no fixed meaning in seconds, degrees or amperes.

The first satellite estimate uses 45 minus 7 microseconds per day. After the prediction, a second reading uses the backend’s [circular orbit calculation](../src/backend/natsci/physics-gravity.ts). With its chosen radii, the height gain is about 45.7 and the speed loss about 7.2 microseconds per day. The finer estimate is a gain of about 38.5. This simplified calculation omits ground rotation and orbital eccentricity.

In [Skybound](../src/sky/flight.ts), east is positive. The gauge shows the eastward components of air velocity, wind and ground velocity. A pilot flying east at 15 m/s through the air makes 19 m/s over the ground with a 4 m/s tailwind and 11 m/s with the same headwind. The pilot compensates for crosswinds and holds station when idle.

The pools conserve drops during transfers. The beacon uses a fixed number of drops per pulse to illustrate pumped storage. Its light output is a game effect.
