import { cueEnd } from '../lib/cues'
import type { Cue } from '../lib/types'

interface Props {
  cues: Cue[]
  time: number
  uppercase: boolean
  onSeek: (t: number) => void
  onEdit: (cue: Cue, text: string) => void
  onRetime: (cue: Cue, start: number, end: number) => void
  onShift: (cue: Cue, dt: number) => void
  onDelete: (cue: Cue) => void
  onAdd: () => void
  onUndo: () => void
  canUndo: boolean
}

const NUDGE = 0.1

/** Seconds field. Commits on blur or Enter; resets itself if the value is invalid or clamped. */
function TimeInput({ label, value, onCommit }: { label: string; value: number; onCommit: (v: number) => void }) {
  const shown = value.toFixed(2)
  return (
    <input
      // remount when the value changes so the field never shows stale text
      key={shown}
      type="number"
      inputMode="decimal"
      step={0.05}
      min={0}
      aria-label={label}
      defaultValue={shown}
      className="w-[4.75rem] shrink-0 rounded bg-ink px-1.5 py-1 text-xs tabular-nums text-mute focus:text-text"
      onBlur={(e) => {
        const v = parseFloat(e.currentTarget.value)
        if (Number.isFinite(v) && Math.abs(v - value) > 0.004) onCommit(v)
        e.currentTarget.value = shown
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  )
}

const headBtn =
  'rounded-lg border border-line px-2.5 py-1 text-xs font-medium hover:bg-raise disabled:cursor-not-allowed disabled:opacity-40'

const nudgeBtn = 'grid h-7 w-7 shrink-0 place-items-center rounded text-mute hover:bg-ink hover:text-text'

export function TranscriptList({ cues, time, uppercase, onSeek, onEdit, onRetime, onShift, onDelete, onAdd, onUndo, canUndo }: Props) {
  if (!cues.length) return null
  return (
    <section className="mt-6">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-sm font-bold">Edit captions</h2>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onUndo} disabled={!canUndo} className={headBtn}>
            Undo
          </button>
          <button type="button" onClick={onAdd} className={headBtn}>
            Add at playhead
          </button>
        </div>
      </div>
      <p className="mb-2 text-xs text-mute">Start and end are in seconds. Pause the video where you want a new caption, then press Add.</p>
      <ul className="max-h-96 space-y-1 overflow-y-auto rounded-xl border border-line bg-panel p-2">
        {cues.map((cue) => {
          const text = cue.words.map((w) => w.text).join(' ')
          const end = cueEnd(cue)
          const current = time >= cue.start && time < cue.until
          return (
            <li key={cue.first} className={`flex items-center gap-1.5 rounded-lg px-2 py-1 ${current ? 'bg-raise' : ''}`}>
              <button
                type="button"
                onClick={() => onSeek(cue.start + 0.01)}
                className={nudgeBtn}
                aria-label={`Jump to ${cue.start.toFixed(2)} seconds`}
              >
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path d="M1.5 0.8v8.4L9 5z" fill="currentColor" />
                </svg>
              </button>
              <TimeInput label="Start time" value={cue.start} onCommit={(v) => onRetime(cue, v, end)} />
              <TimeInput label="End time" value={end} onCommit={(v) => onRetime(cue, cue.start, v)} />
              <input
                // remount when words change so the field never shows stale text
                key={`${cue.first}-${text}`}
                defaultValue={text}
                spellCheck={false}
                className={`min-w-0 flex-1 bg-transparent px-1 py-1 text-sm outline-none ${uppercase ? 'uppercase' : ''}`}
                onBlur={(e) => e.currentTarget.value !== text && onEdit(cue, e.currentTarget.value)}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
              <button type="button" className={nudgeBtn} onClick={() => onShift(cue, -NUDGE)} aria-label="Move 0.1 seconds earlier">
                ◂
              </button>
              <button type="button" className={nudgeBtn} onClick={() => onShift(cue, NUDGE)} aria-label="Move 0.1 seconds later">
                ▸
              </button>
              <button
                type="button"
                className={`${nudgeBtn} hover:text-accent`}
                onClick={() => onDelete(cue)}
                aria-label={`Delete caption: ${text}`}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                  <path d="M2 2l8 8M10 2l-8 8" />
                </svg>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
