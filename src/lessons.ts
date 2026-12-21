export type Lesson = {
  title: string
  clue: string
  question: string
  choices: string[]
  answer: number
  why: string
}

export const lessons: Record<string, Lesson[]> = {
  pip: [
    {
      title: 'Leaf Kitchen',
      clue: 'Look at the sky today. The Sun lights one leaf on this tree, and a branch shades another leaf on the same tree. Leaves use light energy to turn water and carbon dioxide into sugars.',
      question: 'Same tree, same air, same water. Only the light is different. Which leaf makes more sugar today?',
      choices: ['The leaf in the shade', 'The leaf in the sunshine', 'Both make the same amount'],
      answer: 1,
      why: 'The leaf in the sunshine has more light energy for photosynthesis. That is how its cells make sugars. Everything else was the same, so the light made the difference.',
    },
    {
      title: 'Garden Fair Test',
      clue: 'I want to see what changing light does to sugar-making. My test needs matching plants with only one difference.',
      question: 'Which pair lets me test the effect of light?',
      choices: ['Same water, different light', 'Different water, same light', 'Different water and light'],
      answer: 0,
      why: 'I keep water and everything else the same so a difference in sugar-making can be traced to the light.',
    },
    {
      title: 'Sugar Slows Down',
      clue: 'I grew seedlings under lamps. With enough water, brighter light can help them make sugar faster until something else runs short.',
      question:
        'Brighter lamps stop helping. Adding carbon dioxide speeds up sugar-making. What was in short supply?',
      choices: ['Water', 'Light', 'Carbon dioxide'],
      answer: 2,
      why: 'The seedlings sped up when I added carbon dioxide. Their leaves needed more of that ingredient to make more sugars.',
    },
  ],
  ember: [
    {
      title: 'Soup Spoons',
      clue: 'I left two spoons in my hot soup. Heat travels along metal much more easily than along wood.',
      question: 'Which handle warms faster?',
      choices: ['The wooden handle', 'Both warm equally fast', 'The metal handle'],
      answer: 2,
      why: 'Heat moves from the soup through the metal spoon to its handle faster. That transfer through the spoon is conduction.',
    },
    {
      title: 'Warm Air Ride',
      clue: 'I warmed some air near the floor. Warm air expands, so the same air takes up more room and rises through cooler air.',
      question: 'Where does the moving air carry heat first?',
      choices: ['Up toward the ceiling', 'Down through the floor', 'Sideways at floor level'],
      answer: 0,
      why: 'My warm air rises and carries heat along. Heat traveling with moving air or liquid is convection.',
    },
    {
      title: 'Sun Across Space',
      clue: 'I set a black tile in space. There is almost no matter between it and the Sun. Light can cross that gap.',
      question: 'How will heat from the Sun reach my tile?',
      choices: ['Through moving air', 'By radiation', 'Through touching solids'],
      answer: 1,
      why: 'My tile absorbs energy from sunlight. This transfer by radiation can happen through empty space.',
    },
  ],
  dew: [
    {
      title: 'Puddle to Air',
      clue: 'I splashed a puddle onto a dry stone that cannot soak up water. Liquid water can change into an invisible gas called water vapor.',
      question: 'The puddle shrinks without spilling. Where is that water going?',
      choices: ['Into the air as vapor', 'Into the stone as liquid', 'Into the air as ice'],
      answer: 0,
      why: 'Some of my liquid water evaporated. It moved into the air as invisible water vapor.',
    },
    {
      title: 'Cloud in a Jar',
      clue: 'I trapped warm, damp air in a jar. When damp air cools enough, some of its water vapor becomes tiny liquid drops.',
      question: 'What will form on the inside of the chilled lid?',
      choices: ['Dry air bubbles', 'Dust grains', 'Water droplets'],
      answer: 2,
      why: 'The cold lid cools the damp air next to it. Water vapor changes to liquid droplets in a process called condensation.',
    },
    {
      title: 'Two Rain Paths',
      clue: 'I poured equal rain on two slopes. Deep, dry soil can soak up water. A smooth stone path cannot.',
      question: 'Which slope sends more water downhill over its surface?',
      choices: ['The soil slope', 'The stone slope', 'They send the same amount'],
      answer: 1,
      why: 'More water runs off my stone path. On my soil slope more water seeps into the ground, which is called infiltration.',
    },
  ],
  volt: [
    {
      title: 'Lantern Loop',
      clue: 'I wired a lantern to a battery. The bulb needs a complete loop for electric charge to flow.',
      question: 'What happens when I open a switch in that loop?',
      choices: ['The bulb gets brighter', 'The bulb goes out', 'The bulb stays just as bright'],
      answer: 1,
      why: 'Opening my switch breaks the circuit. That stops the flow of electric charge, called current, through the bulb.',
    },
    {
      title: 'Magnetic Lift',
      clue: 'I wrapped a wire coil around a soft iron bar. Current through the coil makes the bar act like a magnet.',
      question: 'With current flowing, what will my lift pick up?',
      choices: ['Wooden beads', 'Glass marbles', 'Steel paper clips'],
      answer: 2,
      why: 'My coil makes a magnetic field, and the iron bar strengthens it. The field pulls on the steel clips.',
    },
    {
      title: 'Coil Contest',
      clue: 'I built two lifts with identical iron bars. At the same current, more turns of wire in the same space make a stronger magnetic field.',
      question: 'I fit extra turns into one coil and keep the current the same. What changes?',
      choices: ['Its pull gets stronger', 'Its pull gets weaker', 'Its pull stays the same'],
      answer: 0,
      why: 'Each turn adds to the magnetic field. With the same current in every turn, my lift with more turns pulls harder.',
    },
  ],
  stone: [
    {
      title: 'Lava to Rock',
      clue: 'I watched lava flow down a mountain. Igneous rock forms when melted rock cools and hardens. Lava is melted rock.',
      question: 'What kind of rock will the cooled lava form?',
      choices: ['Sedimentary rock', 'Metamorphic rock', 'Igneous rock'],
      answer: 2,
      why: 'The lava I watched turned solid as it cooled. Rock formed from cooled molten rock is called igneous rock.',
    },
    {
      title: 'Sand to Stone',
      clue: 'I found sand buried under layer after layer. Sedimentary rock can form when grains get squeezed and glued together.',
      question: 'What kind of rock can these grains become?',
      choices: ['Sedimentary rock', 'Igneous rock', 'Metamorphic rock'],
      answer: 0,
      why: 'The sand grains I found are sediment. When they get packed and cemented together, they can form a sedimentary rock called sandstone.',
    },
    {
      title: 'Marble Below',
      clue: 'I followed a layer of limestone underground. Marble is a metamorphic rock. It can form when heat and pressure change solid limestone.',
      question: 'Which path could turn my limestone into marble?',
      choices: ['Melt it and let it cool', 'Heat and squeeze it below melting', 'Grind it into loose grains'],
      answer: 1,
      why: 'Heat and pressure changed my limestone while it stayed solid. Marble is a metamorphic rock formed this way.',
    },
  ],
  luna: [
    {
      title: 'Peak and Valley',
      clue: 'I set matching atomic clocks on a peak and at its foot. Near Earth, a clock higher up ticks a tiny bit faster.',
      question: 'A day later, which clock will have counted more time?',
      choices: ['The clock at the foot', 'Both count equal time', 'The clock on the peak'],
      answer: 2,
      why: 'My higher clock gains a tiny lead. This is gravitational time dilation. Scientists have measured it with atomic clocks.',
    },
    {
      title: 'Fast Flight',
      clue: 'I put one clock on a very fast jet and left its twin at the hangar. For this prediction, compare speed alone. From the hangar, a moving clock ticks more slowly.',
      question: 'Which clock will count less time from speed alone?',
      choices: ['The one in the hangar', 'The one on the jet', 'Both count equal time'],
      answer: 1,
      why: 'From my hangar, the moving clock ticks a tiny bit slower because of its speed. A real flight also changes height, which affects time too.',
    },
    {
      title: 'Satellite Drift',
      clue: 'I track a GPS satellite. Its height makes its clock gain about 45 millionths of a second a day. Its speed makes it lose about 7.',
      question: 'Without a correction, how does that clock change compared with one on Earth?',
      choices: [
        'It gains about 38 millionths daily',
        'It loses about 38 millionths daily',
        'It gains about 52 millionths daily',
      ],
      answer: 0,
      why: 'I subtract the loss from the gain. The clock gets a little ahead each day, so GPS corrects for both effects to give accurate positions.',
    },
  ],
}
