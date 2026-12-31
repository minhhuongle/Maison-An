import { pipeline } from 'node:stream/promises';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, copyFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { paintBillboard } from '../client/src/pages/hotel-tour/billboardArt.ts';

const target = fileURLToPath(new URL('../client/public/videos/', import.meta.url));
const name = 'billboard_aurelia.mp4';
const fps = 30, seconds = 6;
function hasEncoder(binary) {
  const probe = spawnSync(binary, ['-hide_banner', '-encoders'], {encoding:'utf8', windowsHide:true});
  return probe.status === 0 && probe.stdout.includes('libx264');
}
async function encoder() {
  if (hasEncoder('ffmpeg')) return 'ffmpeg';
  const {default: bundled} = await import('@ffmpeg-installer/ffmpeg');
  if (!hasEncoder(bundled.path)) throw Error('FFmpeg/libx264 unavailable. Install npm optional dependencies.');
  console.log('Using bundled static FFmpeg');
  return bundled.path;
}
const ffmpeg = await encoder();
const work = await mkdtemp(join(tmpdir(), 'aurelia-led-'));
try {
  function surface() {
    const ctx = createCanvas(1920,1080).getContext('2d');
    ctx.scale(2,2);
    return ctx;
  }
  const frame = surface(), scratch = surface();
  async function* pixels() {
    for (let i = 0; i < fps * seconds; ++i) {
      paintBillboard(frame, scratch, i / fps);
      // The canvas is reused. Keep its pixels stable until stdin has drained.
      yield Buffer.from(frame.canvas.data());
    }
  }
  const file = join(work,name);
  const child = spawn(ffmpeg, [
    '-nostdin','-hide_banner','-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s','1920x1080','-framerate',String(fps),'-i','pipe:0',
    '-vf','scale=960:540:flags=lanczos:out_color_matrix=bt709','-an','-c:v','libx264',
    '-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-preset','medium','-threads','3','-crf','17','-maxrate','2600k','-bufsize','2600k',
    '-g','60','-movflags','+faststart',file
  ], {stdio:['pipe','ignore','inherit'],windowsHide:true});
  const exit = new Promise((resolve,reject)=>{
    child.once('error',reject);
    child.once('close',code=>code===0?resolve():reject(Error('FFmpeg failed: '+code)));
  });
  try {
    await Promise.all([exit,pipeline(pixels(),child.stdin)]);
  } finally {
    if(child.exitCode===null)child.kill();
    await exit.catch(()=>{});
  }
  const {size} = await stat(file);
  if (!size || size >= 2500000) throw Error('Unexpected file size: '+size);
  await mkdir(target,{recursive:true});
  await copyFile(file, join(target,name));
  console.log(name, size, 'bytes, 180 frames, silent H.264');
} finally {
  await rm(work,{recursive:true,force:true,maxRetries:3});
}
