/** What he says here. The same words stand in told.json (t-order.ts counts the words, lines.mjs compares them); most of what he does is without words.
 *  A stroke parts a line in breaths: never more than eight words stand there at once. */
export const LINES = {
  'open-shh': 'Shh. Did you see that? | It had leaves for ears.',
  'open-wrong': 'Hm. That went in my beard.',
  'open-yours': 'It came out for yours.',
  'open-kin': "That's a kin. | Each one knows one thing about the world, | and it shows on its body.",
  'open-ring': "That's not a cart wheel. | Give it a moment.",
  'open-name': "I'm Professor A.",
  'open-mill': 'I look after the mill, down the river.',
  'open-wheelie': "Oh, that's Wheelie. | I built it.",
  'open-hat': 'My hat. | The wind has better aim than I do.',
  ask: "Fancy a match? Later is fine. | I've got things to oil.",
  'wind-ask': "My hat's behind the rock. Closest seed wins. | I've measured the wind out here, | and Wheelie walks it out.",
  'wind-line': 'The string is as near as we go.',
  'wind-lost': "Mine's nearer, and it's still short. | I wonder what the air does | just behind that rock.",
  'lost-other': "That was close. I honestly don't know | who gets the next one.",
  'wind-won': 'On the brim! | We measured the wind out here. | You thought about the wind in there.',
  'wind-won-near': 'Yours! We measured the wind out here. | You thought about the wind in there.',
  'won-luck': "You won, | and from the same spot as us. | Then it was the wind's turn to choose. | Again?",
  peg: 'Will you show it? | Push the light to your number. | Then Wheelie goes your way.',
  'peg-after': "It goes your way now. | I'll have to find | another way to beat you.",
  again: "Again? Good. I'll fetch it.",
  'gift-ribbon-first': 'You blew, | and then you watched where they went. | Plant this anywhere. It watches too.',
  'wheelie-off': 'There it goes. | It rolls off, and I run after it.',
} as const
export type Line = keyof typeof LINES
