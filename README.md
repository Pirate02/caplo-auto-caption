# caplo

Local auto-captions for shorts and long videos. Whisper runs in your browser (WebGPU, WASM fallback), nothing is uploaded.

## Run

    pnpm install
    pnpm dev

Open the printed URL in Chrome (best WebGPU + MP4 export support).

## Flow

1. Drop a video
2. Pick model and language, Generate captions (model downloads once, then cached by the browser)
3. Choose style, words per caption (1–4), UPPERCASE or not, animation, size, position, highlight color
4. Fix any word in the caption list (click time to seek, Enter to save)
5. Export: video with burned-in captions, or .srt

## Layout

    src/lib/cues.ts        words -> captions (N words, pause + sentence breaks)
    src/lib/render.ts      canvas drawing, shared by preview and export
    src/lib/styles.ts      style presets, add yours here
    src/lib/exportVideo.ts canvas + MediaRecorder export
    src/workers/whisper.worker.ts  Whisper with word timestamps, chunked + progress

## Known limits

- Export is real time (a 60 s short takes ~60 s) and the tab must stay visible.
- Audio is decoded fully in memory: fine for ~1 h videos, heavy beyond that.
- Whisper Nepali is weak. English and Hindi are much better.
