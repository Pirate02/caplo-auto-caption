import type { Cue, Word } from './types'

/** a pause longer than this always starts a new caption */
const MAX_GAP = 0.6
/** how long a caption lingers after its last word */
const HOLD = 0.25
/** smallest gap kept between two caption start times */
const MIN_STEP = 0.05

export function buildCues(words: Word[], perCue: number): Cue[] {
  const cues: Cue[] = []
  let first = 0
  let cur: Word[] = []

  const flush = () => {
    if (!cur.length) return
    cues.push({ first, words: cur, start: cur[0].start, until: cur[cur.length - 1].end + HOLD })
    first += cur.length
    cur = []
  }

  for (const w of words) {
    const prev = cur[cur.length - 1]
    if (prev && w.start - prev.end > MAX_GAP) flush()
    cur.push(w)
    if (cur.length >= perCue || w.brk) flush()
  }
  flush()

  // never overlap the next caption
  for (let i = 0; i < cues.length - 1; i++) {
    cues[i].until = Math.max(cues[i].start + 0.1, Math.min(cues[i].until, cues[i + 1].start))
  }
  return cues
}

/** Replace the words of one cue with edited text, keeping timing sensible. */
export function replaceCueText(words: Word[], cue: Cue, text: string): Word[] {
  const parts = text.trim().split(/\s+/).filter(Boolean)
  const count = cue.words.length
  let next: Word[]
  if (parts.length === count) {
    next = cue.words.map((w, i) => ({ ...w, text: parts[i] }))
  } else if (parts.length === 0) {
    next = []
  } else {
    const start = cue.words[0].start
    const end = cue.words[count - 1].end
    const step = (end - start) / parts.length
    next = parts.map((p, i) => ({ text: p, start: start + step * i, end: start + step * (i + 1) }))
  }
  return [...words.slice(0, cue.first), ...next, ...words.slice(cue.first + count)]
}

/** When the last word of a cue ends. */
export const cueEnd = (cue: Cue) => cue.words[cue.words.length - 1].end

const splice = (words: Word[], cue: Cue, next: Word[]) => [
  ...words.slice(0, cue.first),
  ...next,
  ...words.slice(cue.first + cue.words.length),
]

/**
 * Give one cue a new start and end. Its words keep their relative spacing,
 * and the cue can never jump before the previous caption or past the next one.
 */
export function retimeCue(words: Word[], cue: Cue, start: number, end: number): Word[] {
  const prev = words[cue.first - 1]
  const next = words[cue.first + cue.words.length]
  const oldStart = cue.words[0].start
  const oldEnd = cueEnd(cue)

  const s = Math.max(start, prev ? prev.start + MIN_STEP : 0)
  let e = Math.max(end, s + 0.1)
  if (next) e = Math.min(e, Math.max(next.start, s + 0.1))

  const k = (e - s) / Math.max(oldEnd - oldStart, 0.01)
  const moved = cue.words.map((w) => ({
    ...w,
    start: s + (w.start - oldStart) * k,
    end: s + (w.end - oldStart) * k,
  }))
  return splice(words, cue, moved)
}

/** Move one whole cue earlier or later (dt in seconds) without crossing its neighbours. */
export function shiftCue(words: Word[], cue: Cue, dt: number): Word[] {
  const prev = words[cue.first - 1]
  const next = words[cue.first + cue.words.length]
  const firstStart = cue.words[0].start
  const lastStart = cue.words[cue.words.length - 1].start

  const lower = (prev ? prev.start + MIN_STEP : 0) - firstStart
  const upper = next ? next.start - MIN_STEP - lastStart : Infinity
  const d = dt > 0 ? Math.max(0, Math.min(dt, upper)) : Math.min(0, Math.max(dt, lower))
  if (d === 0) return words

  return splice(
    words,
    cue,
    cue.words.map((w) => ({ ...w, start: w.start + d, end: w.end + d })),
  )
}

/** Move every caption earlier or later (dt in seconds). Nothing goes below 0. */
export function shiftAll(words: Word[], dt: number): Word[] {
  if (!words.length) return words
  const d = Math.max(dt, -words[0].start)
  return words.map((w) => ({ ...w, start: w.start + d, end: w.end + d }))
}

/** Delete one caption (all of its words). */
export function removeCue(words: Word[], cue: Cue): Word[] {
  return [...words.slice(0, cue.first), ...words.slice(cue.first + cue.words.length)]
}

/**
 * Add a new caption at time `t`. It goes after the last caption that starts
 * at or before `t`, and never crosses into its neighbours' start times.
 */
export function insertCueAt(words: Word[], cues: Cue[], t: number, text = 'New caption'): Word[] {
  const parts = text.split(/\s+/).filter(Boolean)
  let at = 0
  for (const c of cues) {
    if (c.start <= t) at = c.first + c.words.length
    else break
  }
  const prev = words[at - 1]
  const next = words[at]

  const lo = prev ? prev.start + MIN_STEP : 0
  const hi = Math.max(lo, next ? next.start - MIN_STEP : Infinity)
  const start = Math.min(Math.max(t, lo), hi)
  const room = next ? next.start - start : 1
  const span = Math.min(1, Math.max(room, 0.3))

  const added: Word[] = parts.map((p, i) => ({
    text: p,
    start: start + (span * i) / parts.length,
    end: start + (span * (i + 1)) / parts.length,
    brk: i === parts.length - 1,
  }))
  // force a fresh caption on both sides so neighbours don't regroup around it
  const before = words.slice(0, at).map((w, i, a) => (i === a.length - 1 ? { ...w, brk: true } : w))
  return [...before, ...added, ...words.slice(at)]
}
