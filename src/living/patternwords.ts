// The words that carry a child through a pattern: an invitation for each reading it still needs, and a reply to each
// wrong idea about what the readings show. Data only.
//
// An invitation says what to try next and asks something the reading will settle. A reply takes the idea as the child
// put it and offers one thing to notice or try that tests that very idea. It never prints the answer.
import type { PatternId } from './types'

/** One invitation for each slot of each pattern, in the order of its slots. */
export const invites: Record<PatternId, string[]> = {
  'noon-shadow': [
    'Where does a shadow point early in the morning, before 10?',
    'Where does a shadow point in the middle of the day, close to 12?',
    'Where does a shadow point in the afternoon, after 2?',
  ],
  'one-sun': [
    'How tall is a tree? Let its shadow tell you.',
    'Would a different tree give the same answer? Try one that is much taller or shorter, before the Sun moves on.',
  ],
  'thirsty-trees': [
    'Look at a leaf from a tree right beside the river. Which tree likes it there?',
    'Now look at a tree far from the river. Is it the same kind?',
    'Try one more tree far from the river. What kind is that?',
  ],
  'thin-years': [
    'What do the rings look like inside an old tree?',
    'Try another old tree. Did it have its thin years at the same time?',
  ],
  'cooler-ridge': [
    'How warm is the shade down low in the valley?',
    'How warm is the shade at the very top of the ridge, on the same day?',
  ],
  'sun-and-shade': ['What does the thermometer say in the Sun?', 'What does it say in the shade, at the same place?'],
  'fast-outside': [
    'How fast is the water on the outside of a bend?',
    'Now try the inside of the same bend. Is it the same?',
  ],
  'rock-families': [
    'Some rocks were once so hot they were liquid. Can you find one?',
    'Some rocks are old sand, mud or shells pressed together. Can you find one?',
    'Some rocks were squeezed and heated until they changed. Can you find one?',
  ],
  'fizzing-stone': [
    'Try a drop of vinegar on limestone.',
    'Try the same vinegar on marble. What do you think it will do?',
    'Can you find a rock that does not fizz at all?',
  ],
  'after-rain': [
    'How fast is the river after some dry days?',
    'Come back to the same spot after a lot of rain. Is it the same speed?',
  ],
  'warm-wings': [
    'How many insects come to a flower patch in warm sunshine?',
    'Count at the same patch on a cooler, dry day. Do as many come?',
  ],
  'long-winter-shadow': [
    'How long is a shadow in the middle of the day?',
    'Measure a midday shadow in winter. Has it changed?',
  ],
  'stone-calendar': [
    'Stand in the ring at sunrise or sunset. Which stone is the Sun over?',
    'Come back in another season. Is the Sun over the same stone?',
  ],
  'thunder-distance': [
    'When a storm is close, how long is it from the flash to the bang?',
    'When a storm is far away, how long is it from the flash to the bang?',
  ],
  'cold-air-pools': [
    'How cold is the shade at dawn, down in a hollow?',
    'How cold is it on open ground, that same dawn?',
  ],
  'damp-and-dark': [
    'Who lives under a log? Count the damp side and the dry side.',
    'Count again on another day. Do they still sit in the same places?',
  ],
  'wheel-and-rain': [
    'How many times does the mill wheel turn after some dry days?',
    'Count the same wheel after a lot of rain. Is it the same?',
  ],
}

/** A reply to each choice of each pattern's question, in the order of its choices. The right one has none. */
export const replies: Record<PatternId, [string, string, string]> = {
  'noon-shadow': [
    'A shadow points away from the Sun. If it pointed south, where would the Sun have to be?',
    '',
    'A long shadow comes from a low Sun. Was the Sun low in the middle of the day?',
  ],
  'one-sun': [
    'Then a tiny tree and a giant would make the same shade. Is that what you measured?',
    'Hold up one finger, then your whole arm. Which one makes the longer shadow?',
    '',
  ],
  'thirsty-trees': [
    'The Sun shines far from the river too. What does the ground by a river have that other ground does not?',
    '',
    'The wind blows all over the valley. What is different about the ground right beside the river?',
  ],
  'thin-years': [
    'If insects had hurt only one tree, the other tree would not show it. What could reach both trees in the same year?',
    'If old age made rings thin, every new ring would be thinner than the last one. Are they?',
    '',
  ],
  'cooler-ridge': [
    '',
    'The Sun is about 150 million kilometres away, so a hill hardly brings you any closer. What did your thermometer say?',
    'Put your two numbers side by side. Are they the same?',
  ],
  'sun-and-shade': [
    'The same air drifts through the Sun and the shade. So what else was the Sun shining on?',
    '',
    'If it was luck, the shade would sometimes read higher. Try it a few more times. Does it?',
  ],
  'fast-outside': [
    'Sand sinks where water is too slow to carry it. Which of your two banks was the slow one?',
    'Put your two speeds side by side. Are they the same?',
    '',
  ],
  'rock-families': [
    'The word igneous comes from an old word for fire. Which of these was once fiery hot?',
    'The word sediment means bits that settle at the bottom. Which of these was made from bits that settled?',
    '',
  ],
  'fizzing-stone': [
    'Try the same vinegar on sandstone. Does it do what marble did?',
    'Every drop came out of the same bottle. So was it the vinegar, or was it something in the stone?',
    '',
  ],
  'after-rain': [
    '',
    'Then a dry, sunny day would make the river fastest. Was your dry day the fast one?',
    'Rain does not tip the hills up. Look at the river after rain. What is there more of?',
  ],
  'warm-wings': [
    'Look at your cooler count. Did more visitors come, or fewer?',
    '',
    'A raindrop is a big thing if you are a bee. Where do the insects go when it rains?',
  ],
  'long-winter-shadow': [
    'Hold a torch high above a cup, then low down beside it. Which one makes the longer shadow?',
    'Put your two midday shadows side by side. Are they the same length?',
    '',
  ],
  'stone-calendar': [
    '',
    'The Moon comes up in a different place from one night to the next. Could a stone that never moves keep pointing at it?',
    'Look at your two days. Was the Sun over the same stone both times?',
  ],
  'thunder-distance': [
    'Stand right beside a drum when someone hits it. Do you have to wait for the bang?',
    '',
    'Put your two storms side by side. Did the near one and the far one keep you waiting the same time?',
  ],
  'cold-air-pools': [
    '',
    'Open ground gets cold at night too. So why would the hollow end up even colder?',
    'Stand by an open fridge with bare feet. Where do you feel the cold air go?',
  ],
  'damp-and-dark': [
    '',
    'Put your hand on the sunny side of the log, then on the shady side. Which one is warmer?',
    'Think of where you found them. Was the Sun shining on them there?',
  ],
  'wheel-and-rain': [
    'Watch the wheel when the rain has just stopped. Does it slow down at once?',
    '',
    'The wheel sits in water every day, rain or no rain. So what was different after the rain?',
  ],
}
