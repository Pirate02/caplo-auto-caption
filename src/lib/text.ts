import type { Word } from './types'

const SENTENCE_END = /[.!?…।。！？]["'”’)\]]*$/

/** words whose starts are closer than this count as "piled up" */
const CROWD_GAP = 0.08
/** a pile may use at most this much time per word when spread out */
const MAX_PER_WORD = 0.4
/** identical words in a pile: keep one per this many seconds of room */
const SECONDS_PER_REPEAT = 0.3
/** room assumed after a pile that has no word after it */
const FALLBACK_WINDOW = 2

/** Keeps letters, numbers, apostrophes, hyphens and a few symbols; drops the rest. */
function strip(s: string): string {
  return s
    .replace(/[^\p{L}\p{N}\p{M}'’\-%$&@#.,]/gu, '')
    // drop . and , unless they sit between digits (3.5, 1,000)
    .replace(/(?<!\d)[.,]|[.,](?!\d)/g, '')
    .replace(/^['’\-]+|['’\-]+$/g, '')
}

/** Cuts every streak of the same word down to at most `cap` copies. */
function collapseRepeats(run: Word[], cap: number): Word[] {
  const out: Word[] = []
  let k = 0
  while (k < run.length) {
    let e = k
    while (e + 1 < run.length && run[e + 1].text.toLowerCase() === run[k].text.toLowerCase()) e++
    out.push(...run.slice(k, k + Math.min(e - k + 1, cap)))
    k = e + 1
  }
  return out
}

/**
 * Whisper's word timestamps can break on music: it may loop on one word
 * ("whoa, whoa, whoa...") and stamp every copy at the same moment.
 * Good timings are left alone. Only piles of words stamped at (nearly) the
 * same moment are fixed: repeated copies are cut down to what fits, the rest
 * are spread over the time before the next real word.
 */
export function repairTimings(words: Word[]): Word[] {
  const w = words.map((x) => ({ ...x }))

  // times never go backwards (a bad later time is moved, earlier words stay put)
  for (let k = 1; k < w.length; k++) {
    if (w[k].start < w[k - 1].start) w[k].start = w[k - 1].start
  }

  const out: Word[] = []
  let i = 0
  while (i < w.length) {
    let j = i
    while (j + 1 < w.length && w[j + 1].start - w[j].start < CROWD_GAP) j++

    let run = w.slice(i, j + 1)
    if (run.length > 1) {
      const t0 = run[0].start
      const next = w[j + 1]?.start
      const room = next === undefined ? FALLBACK_WINDOW : Math.max(next - t0, 0)

      // looped words: keep only as many copies as the room can hold
      run = collapseRepeats(run, Math.max(1, Math.floor(room / SECONDS_PER_REPEAT)))

      const m = run.length
      if (m > 1) {
        const span = Math.max(Math.min(room, m * MAX_PER_WORD), m * 0.03)
        run.forEach((x, k) => {
          x.start = t0 + (span * k) / m
          x.end = t0 + (span * (k + 1)) / m
        })
      }
    }
    out.push(...run)
    i = j + 1
  }

  // every word ends after it starts and not later than the next word starts
  for (let k = 0; k < out.length; k++) {
    const floor = out[k].start + 0.05
    const ceil = k + 1 < out.length ? Math.max(out[k + 1].start, floor) : Infinity
    out[k].end = Math.min(Math.max(out[k].end, floor), ceil)
  }
  return out
}

/**
 * Removes punctuation from Whisper's words and repairs their timing.
 * We remember where sentences ended (`brk`) first, so captions still break naturally.
 */
export function normalizeWords(raw: Word[]): Word[] {
  const out: Word[] = []
  for (const w of raw) {
    const brk = SENTENCE_END.test(w.text.trim())
    const text = strip(w.text)
    if (!text) {
      if (brk && out.length) out[out.length - 1].brk = true
      continue
    }
    out.push({ ...w, text, brk })
  }
  return repairTimings(out)
}
