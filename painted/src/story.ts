/**
 * How Cobblet becomes a friend, in two halves: the quiet road, and "I have lost nothing."
 *
 * Nothing is drawn here and nothing is moved. The page tells it what happened (`tell`) and how much time went by
 * (`pass`), and reads from it what Cobblet and Fernip are doing, which round view is open, and what is said. The same
 * facts in the same steps always give the same story.
 *
 * No way leads into a dead end: every place in it is left by going on, by closing the view, or by walking away, and none
 * of these takes back what was understood.
 */
export type Bed = 'red' | 'grey' | 'pale'
export type Fact =
  /** A boot or a paw comes down. Only on bare stone does the ground shake. */
  | { k: 'step'; who: 'child' | 'pip'; on: 'stone' | 'sand' }
  /** The child has come up to the heap; or is a good way off again (100 units). */
  | { k: 'arrive' } | { k: 'leave' }
  /** Cobblet has come up to the child; or is back on its place. */
  | { k: 'reach' } | { k: 'home' }
  | { k: 'tap'; on: 'heap' | 'pip' | 'stone' | 'wall' }
  /** In the round view: the half stone was let go on a bed; what told the child was tapped; it was pressed on to the shell. */
  /** It was let go on Cobblet itself; it was held to the hole in its back; or a finger felt into that hole. */
  | { k: 'nudge' } | { k: 'offer' } | { k: 'poke' }
  | { k: 'try'; bed: Bed } | { k: 'match'; by: 'colour' | 'shells' } | { k: 'press'; fits: boolean }
  /** The child tapped outside the round view. */
  | { k: 'close' }
export type Phase = 'quiet' | 'meet' | 'come' | 'paw' | 'part' | 'let' | 'shut' | 'work' | 'twice' | 'asked' | 'turn' | 'press' | 'click' | 'friend'
export type Act = 'heap' | 'nose' | 'face' | 'stand' | 'yawn' | 'listen' | 'sit' | 'glad' | 'paw' | 'shut' | 'gap' | 'push' | 'back'
export type Say = { who: 'cobblet' | 'pip'; text: string }
export interface Saved { met?: boolean; friend?: boolean; stone?: boolean; wrongs?: number; found?: boolean; asked?: boolean }
export interface Story {
  phase: Phase
  /** Seconds in this phase. */
  at: number
  /** How many of its five beds stand out of the ground. */
  beds: number
  cob: { act: Act; /** Where it goes to: its place, or the child. */ to: 'home' | 'child'; /** What it looks at. */ look: 'child' | 'wall' | 'stone' | 'own' | 'away' | 'ground' | 'print'; mood: 'gruff' | 'calm' | 'wonder' | 'shy' }
  /** What Fernip does by itself: hop on the spot, look at its sole, come on to the sand, go ahead by the sand, stare at a thing. */
  pip: 'free' | 'hop' | 'sole' | 'sand' | 'ahead' | 'stone' | 'wall'
  /** The round view: its back; the three beds; the shell close by, waiting for its other half. */
  view: null | 'back' | 'beds' | 'shell'
  /** Where the half stone is. */
  stone: 'sand' | 'hand' | 'shell'
  /** What is said now, and how long it has been there. Words are never needed to go on. */
  say: Say | null
  saidFor: number
  /** Small things that happened, for sound, dust and water. The page takes them out. */
  news: ('sink' | 'rise' | 'hop' | 'turned' | 'lead' | 'grit' | 'cough' | 'fit' | 'click' | 'slip' | 'why' | 'print' | 'nudge' | 'poke' | 'pat')[]
  met: boolean; friend: boolean; wrongs: number; found: boolean; asked: boolean
  /** The place on the shell is shown a little more clearly. */
  shine: boolean
  // What it counts for itself.
  /** How far it had come out when the child ran off: it does not begin again. */
  came: number
  near: boolean; sand: number; calm: number; walks: number; taps: number; misses: number; hops: number; pipOn: 'stone' | 'sand'; hopIn: number; nod: number; nodAct: Act; /** Seconds until the rings from the boots reach it; and since it was last led. */ rings: number; led: number; /** One print in the sand glows, to show where it is quiet. */ print: boolean; /** The stone in the sand glints, that long. */ glint: number; queue: { in: number; say: Say }[]
}
/** Each 0.4 s without a shake lifts one bed. */
const LIFT = 0.4
/** How long words stay, s. They leave when the next ones come, or when nobody reads any more. */
const STAY = 5
const cob = (text: string): Say => ({ who: 'cobblet', text }), pip = (text: string): Say => ({ who: 'pip', text })
const WORDS = {
  drum: cob("That's you. You have a small drum inside."), feet: pip('It hears with its feet.'), nothing: cob('I have lost nothing.'), lower: cob('Lower.'), older: cob('Lower is older.'),
  twice: cob('You looked twice.'), kept: cob('Hm. You kept looking.'), how: cob('How did you know THAT?'), top: cob('Hm. Most people start at the top.'), end: cob('I was not looking for anything.'),
}

export function newStory(s: Saved = {}): Story {
  return {
    phase: s.friend ? 'friend' : s.met ? 'let' : 'quiet', at: 0, beds: 5, cob: { act: 'nose', to: 'home', look: 'child', mood: 'calm' }, pip: 'free', view: null, stone: s.friend ? 'shell' : s.stone ? 'hand' : 'sand', say: null, saidFor: 0, news: [],
    met: !!(s.met || s.friend), friend: !!s.friend, wrongs: s.wrongs ?? 0, found: !!s.found, asked: !!s.asked, shine: false,
    came: 0, near: false, sand: 0, calm: 9, walks: 0, taps: 0, misses: 0, hops: 0, pipOn: 'sand', hopIn: 0.45, nod: 0, nodAct: 'yawn', rings: 0, led: 99, print: false, glint: 0, queue: [],
  }
}
export const save = (s: Story): Saved => ({ met: s.met, friend: s.friend, stone: s.stone !== 'sand', wrongs: s.wrongs, found: s.found, asked: s.asked })
/** Is anybody else free to talk or to be led? While a scene runs the page should not start another one. */
export const busy = (s: Story) => !['quiet', 'let', 'friend'].includes(s.phase)

const speak = (s: Story, w: Say, later = 0) => { if (later > 0) s.queue.push({ in: later, say: w }); else { s.say = w; s.saidFor = 0 } }
const enter = (s: Story, p: Phase) => { s.phase = p; s.at = 0; s.taps = 0; s.queue.length = 0 }
/** The ground shook. A heap that does not know you yet goes down by one bed. */
function shake(s: Story) { s.calm = 0; if (['quiet', 'meet', 'come'].includes(s.phase) && s.beds > 0) { s.beds--; s.news.push('sink') } }
/** The stone is in the hand and Cobblet is near: it goes on where it was left. */
function resume(s: Story) { if (s.asked) { enter(s, 'turn'); s.at = 3; s.view = 'beds' } else if (s.found) { enter(s, s.wrongs ? 'twice' : 'asked'); s.at = 1.8; s.view = 'beds' } else enter(s, 'shut') }
/** It has been met, or not; and it goes home by itself. */
function goHome(s: Story) { s.view = null; s.pip = 'free'; s.shine = false; s.say = null; enter(s, s.friend ? 'friend' : s.met ? 'let' : 'quiet') }

export function tell(s: Story, f: Fact) {
  switch (f.k) {
    case 'step':
      if (f.who === 'child') s.sand = f.on === 'sand' ? s.sand + 1 : 0
      else { s.pipOn = f.on; if (f.on === 'sand') { s.hops = 0; if (s.pip !== 'ahead') s.pip = 'free' } }
      if (f.on === 'stone') shake(s)
      return
    case 'arrive':
      if (!s.near && s.phase === 'quiet' && s.sand < 2) { s.walks++; if (s.walks >= 2) s.pip = 'ahead' }
      s.near = true
      return
    case 'leave': {
      s.near = false
      // Its words were said, or the paw was on the boot: that stays.
      if (s.phase === 'friend' || s.phase === 'let' || s.phase === 'quiet') { s.view = null; return }
      if (s.phase === 'click') s.friend = true
      if (s.phase === 'twice' && s.at > 2.9) s.asked = true
      if (s.phase === 'meet') s.came = 1
      if (s.phase === 'come') s.came = 2
      goHome(s)
      return }
    case 'reach': if (s.phase === 'come') enter(s, 'paw'); return
    case 'home': return
    case 'close':
      s.view = null
      if (s.phase === 'part') enter(s, 'let')
      return
    // Held out to the hole in its back: the shell snaps shut, and the story goes on from there.
    case 'offer': if (s.phase === 'part' && s.stone === 'hand') { s.met = true; resume(s); if ((s.phase as Phase) === 'shut') s.view = 'back' } return
    case 'poke': s.news.push('poke'); if (s.stone === 'sand') s.glint = 14; return
    // It pushes the stone back with its nose, and looks past it, at the wall. That was no try.
    case 'nudge': s.news.push('nudge'); s.nod = 1.7; s.nodAct = 'push'; return
    case 'tap':
      if (f.on === 'pip') { if (s.pip === 'hop' || s.pip === 'sole') { s.pip = 'sand'; s.hops = 0 } return }
      if (f.on === 'stone') { if (s.stone === 'sand') s.stone = 'hand'; return }
      if (f.on === 'wall') {
        // To look at the beds is always allowed, with the stone or without it.
        if (s.phase === 'let' && s.stone === 'hand') { resume(s); s.view = 'beds' } else if (s.phase === 'shut') s.view = 'beds'
        else if (s.phase === 'press' || s.phase === 'click') s.view = 'shell'
        else if (['quiet', 'let', 'friend', 'work', 'twice', 'asked', 'turn'].includes(s.phase)) s.view = 'beds'
        return }
      // The heap.
      s.taps++
      switch (s.phase) {
        case 'quiet':
          // First it turns away. Then one sees why: what the boots do to the floor runs to it, and it sinks. Then its nose points to where it is quiet. Then the child goes there by itself.
          if (Math.max(s.taps, s.walks) >= 4) { if (s.led > 5) { s.led = 0; s.news.push('lead') } return }
          if (s.taps === 2) { s.rings = 0.85; s.news.push('why'); return }
          if (s.taps === 3) { s.print = true; s.nod = 4.5; s.nodAct = 'nose'; s.news.push('print'); return }
          s.news.push('turned'); s.nod = 2.6; s.nodAct = 'back'; if (s.beds === 5) { s.beds = 4; s.calm = 0; s.news.push('sink') }
          return
        case 'let':
          if (s.stone === 'hand') { resume(s); return }
          s.nod = 2.4; s.nodAct = (['listen', 'yawn', 'stand'] as const)[(s.taps - 1) % 3]
          // It does look over there. It would never say so.
          if (s.taps >= 4) s.pip = 'stone'
          return
        case 'shut':
          s.nod = 1.3; s.nodAct = 'gap'; if (s.taps >= 2) s.view = 'beds'; if (s.taps >= 4) s.pip = 'wall'
          return
        case 'work': case 'twice': case 'asked': case 'turn': s.view = 'beds'; return
        case 'press': case 'click': s.view = 'shell'; return
        case 'friend': s.nod = 2; s.nodAct = 'glad'; s.news.push('pat'); return
      }
      return
    case 'try':
      if (s.stone !== 'hand' || s.found || s.phase !== 'shut' && s.phase !== 'work') return
      if (f.bed === 'pale') { s.found = true; s.news.push('fit'); enter(s, s.wrongs ? 'twice' : 'asked'); s.say = null; return }
      s.wrongs++; s.news.push('grit'); enter(s, 'work'); s.say = null
      if (s.wrongs >= 2) { speak(s, WORDS.lower, 1.1); speak(s, WORDS.older, 3.4) }
      return
    case 'match': if (s.phase === 'asked' && s.at > 2.4 && !s.asked) { s.asked = true; s.at = 100; speak(s, WORDS.top, 0.9) } return
    case 'press':
      if (s.phase !== 'press') return
      if (f.fits) { s.stone = 'shell'; s.friend = s.met = true; s.shine = false; s.pip = 'free'; s.news.push('click'); enter(s, 'click'); speak(s, WORDS.end, 3.2) } else { s.news.push('slip'); if (++s.misses >= 2) s.shine = true }
  }
}

/** Time goes by, in steps of 1/60 s or any other. */
export function pass(s: Story, dt: number) {
  const was = s.at; s.at += dt; s.saidFor += dt; const now = (t: number) => was < t && s.at >= t
  for (const q of s.queue) q.in -= dt
  while (s.queue.length && s.queue[0].in <= 0) { const q = s.queue.shift()!; speak(s, q.say) }
  if (s.say && s.saidFor > STAY) s.say = null
  if (s.nod > 0) s.nod -= dt
  s.led += dt; if (s.glint > 0) s.glint -= dt; if (s.rings > 0 && (s.rings -= dt) <= 0) { shake(s); shake(s); s.nod = 1.6; s.nodAct = 'back' } if (s.phase !== 'quiet') s.print = false
  // ---- the quiet floor ----
  const before = s.calm; s.calm += dt
  if (s.phase === 'quiet' || s.phase === 'meet' || s.phase === 'come') {
    if (s.beds < 5 && Math.floor(s.calm / LIFT) > Math.floor(before / LIFT)) { s.beds++; s.news.push('rise') }
    // Fernip came over the stone, and hops on the spot to see better.
    if (s.near && s.sand > 0 && s.pipOn === 'stone' && s.pip === 'free') { s.pip = 'hop'; s.hops = 0; s.hopIn = 0.45 }
    if (s.pip === 'hop' && (s.hopIn -= dt) <= 0) { s.hopIn += 0.45; s.hops++; s.news.push('hop'); shake(s); if (s.hops >= 12) { s.pip = 'sole'; s.hopIn = 1.4 } }
    else if (s.pip === 'sole' && (s.hopIn -= dt) <= 0) s.pip = 'sand'
  } else s.beds = 5
  const C = s.cob, open = s.beds === 5; C.to = 'home'; C.look = 'child'; C.mood = 'calm'
  switch (s.phase) {
    case 'quiet':
      C.act = open && s.calm > 0.35 ? 'nose' : 'heap'; if (s.nod > 0) C.look = s.nodAct === 'nose' ? 'print' : 'away'
      // Three soft steps, and it comes. One who had not so far to go stands there on the sand a little while.
      if (s.near && open && (s.sand >= 3 || (s.sand > 0 && s.calm > 1.6)) && s.calm > 0.5 && s.pip !== 'hop' && s.nod <= 0) { enter(s, s.came > 1 ? 'paw' : s.came ? 'come' : 'meet'); if (s.came > 1) s.taps = -1 }
      break
    case 'meet': case 'come':
      // A shake, and it is a heap again where it stands; then it goes on.
      if (!open) { C.act = s.phase === 'come' ? 'shut' : 'heap'; s.at = was; break }
      if (s.phase === 'meet') { C.act = s.at < 1.5 ? 'face' : 'listen'; C.mood = 'wonder'; if (s.at < 1.5 || s.at > 2.9) C.look = 'child'; else C.look = 'ground'; if (s.at > 3.1) enter(s, 'come') }
      else { C.act = 'stand'; C.to = 'child'; if (s.at > 6) { enter(s, 'paw'); s.taps = -1 } }
      break
    case 'paw':
      // It could not catch up? Its feet hear you all the same.
      C.act = s.taps < 0 ? 'listen' : 'paw'; C.to = 'child'; C.mood = 'wonder'
      if (now(0.9)) { speak(s, WORDS.drum); s.met = true; s.pip = 'free' }
      if (now(4.6)) speak(s, WORDS.feet)
      if (s.at > 5.4) enter(s, 'part')
      break
    case 'part':
      C.act = 'back'; C.look = 'away'; if (now(1.1)) s.view = 'back'
      if (s.at > 1.2 && !s.view) enter(s, 'let')
      break
    case 'let':
      C.act = s.nod > 0 ? s.nodAct : s.near ? 'sit' : 'nose'; if (s.taps >= 2 && s.stone === 'sand') { C.look = s.nod > 1.2 || s.nod <= 0 ? 'child' : 'stone'; C.mood = 'shy' }
      break
    case 'shut':
      C.mood = 'gruff'; if (now(0.6)) speak(s, WORDS.nothing); C.act = s.nod > 0 ? s.nodAct : s.at > 2.6 && s.at < 5 ? 'gap' : 'shut'; if (s.nod > 0 && s.nodAct === 'push') C.look = 'wall'; if (s.view === 'back' && s.at > 3.4) s.view = null
      break
    case 'work':
      C.mood = 'gruff'; C.act = s.wrongs < 2 ? (s.at > 0.5 ? 'gap' : 'shut') : s.at > 0.9 && s.at < 7 ? 'push' : 'gap'; if (s.nod > 0 && s.nodAct === 'push') { C.act = 'push'; C.look = 'wall' } if (s.wrongs >= 2 && now(0.5)) s.news.push('cough')
      break
    case 'twice':
      C.act = s.at < 2.4 ? 'gap' : 'face'; C.mood = s.at < 3 ? 'gruff' : 'calm'; if (now(2.9)) speak(s, s.wrongs === 1 ? WORDS.twice : WORDS.kept)
      if (s.at > 5.8) { s.asked = true; enter(s, 'turn') }
      break
    case 'asked':
      C.act = s.at < 2.2 ? 'shut' : 'face'; C.mood = 'wonder'; if (now(2.9)) speak(s, WORDS.how); if (s.at > 100) C.mood = 'gruff'
      if (s.at > 103.8) enter(s, 'turn')
      break
    case 'turn':
      C.act = 'stand'; C.look = s.at < 1.3 ? 'wall' : s.at < 2.6 ? 'stone' : 'own'; C.mood = s.at < 2.6 ? 'calm' : 'shy'
      if (s.at > 4) { enter(s, 'press'); s.view = 'shell' }
      break
    case 'press': C.act = 'back'; C.look = 'away'; break
    case 'click':
      // It turns round, and its glad face is there for a good while; then the view closes by itself, on that face.
      C.act = 'back'; C.look = 'away'; if (s.at > 2.5) { C.act = 'glad'; C.look = 'child' } if (now(7.1)) s.view = null
      if (s.at > 8) enter(s, 'friend')
      break
    case 'friend': C.act = s.nod > 0 ? s.nodAct : 'sit'; C.to = 'child'; if (s.at < 0.1) s.beds = 5; break
  }
}
