// Builds src/audio/files: `npm run audio` for everything, or `npm run audio rifle action` for some. Needs ffmpeg on the path.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { SFX, render } from './audio/sfx.mjs';
import { TRACKS, renderTrack } from './audio/music.mjs';
import { SR, both, wav } from './audio/dsp.mjs';
import { LOOP_PAD } from '../src/audio/loops.ts';

const OUT = fileURLToPath(new URL('../src/audio/files/', import.meta.url));
const encode = (file, st, rate) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', ...rate, `${OUT}${file}.mp3`], { input: wav(st), maxBuffer: 1 << 28 });

function build(name) {
  for (const f of readdirSync(OUT)) if (f === `${name}.mp3` || new RegExp(`^${name}-\\d+\\.mp3$`).test(f)) rmSync(OUT + f);
  if (SFX[name]) {
    for (let i = 0; i < SFX[name].takes; i++) encode(`${name}-${i + 1}`, render(name, i), ['-q:a', '4']);
    return;
  }
  const { st, loop } = renderTrack(name);
  const pad = Math.round(LOOP_PAD * SR), n = st[0].length;
  // a loop's file also holds the end before its start and the start after its end, so any edge the format blurs is never heard
  encode(name, loop ? both(st, (x) => Float64Array.from({ length: n + pad * 2 }, (_, i) => x[(i - pad + n) % n])) : st, ['-q:a', '3']);
}

const [flag, ...rest] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
if (flag === '--one') rest.forEach(build);
else {
  // the long tracks first, a few at a time in processes of their own
  const jobs = flag ? [flag, ...rest] : [...Object.keys(TRACKS), ...Object.keys(SFX)];
  for (const j of jobs) if (!SFX[j] && !TRACKS[j]) throw new Error(`no sound called ${j}`);
  const next = () => {
    const job = jobs.shift();
    if (!job) return;
    spawn(process.execPath, [fileURLToPath(import.meta.url), '--one', job], { stdio: 'inherit' }).on('exit', (code) => {
      if (code) { process.exitCode = 1; console.error(`${job} failed`); } else console.log(job);
      next();
    });
  };
  for (let i = 0; i < Math.max(1, Math.min(4, cpus().length >> 1)); i++) next();
}
