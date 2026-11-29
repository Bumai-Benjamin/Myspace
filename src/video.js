// ─────────────────────────────────────────────────────────────
// Videos: one <video> element per clip, shared by the film strip
// and the roll view, turned into a WebGL texture (THREE.VideoTexture).
// A clip plays only while something on screen wants it, so off-screen
// videos never use battery or data.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

const cache = new Map(); // take id -> { el, tex, ready, wants }

export const isVideo = (t) => t && t.type === 'video';

export function getVideo(take) {
  if (!cache.has(take.id)) {
    const el = document.createElement('video');
    // muted + playsinline are what let phones autoplay inside the page
    el.muted = true;
    el.defaultMuted = true;
    el.loop = true;
    el.playsInline = true;
    el.setAttribute('muted', '');
    el.setAttribute('playsinline', '');
    el.setAttribute('webkit-playsinline', '');
    el.preload = 'metadata';
    el.src = take.src;
    const tex = new THREE.VideoTexture(el);
    tex.colorSpace = THREE.NoColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    const v = { el, tex, ready: { value: 0 }, wants: new Set() };
    // until the first frame arrives, the poster still shows instead
    const mark = () => { if (el.readyState >= 2) v.ready.value = 1; };
    el.addEventListener('loadeddata', mark);
    el.addEventListener('playing', mark);
    cache.set(take.id, v);
  }
  return cache.get(take.id);
}

// who = 'strip' or 'proj'. Plays while anyone wants it, pauses when nobody does.
export function want(v, who, on) {
  const had = v.wants.size > 0;
  if (on) v.wants.add(who); else v.wants.delete(who);
  const has = v.wants.size > 0;
  if (has && !had) v.el.play().catch(() => {});
  else if (!has && had) v.el.pause();
}

export function muteAll() { cache.forEach((v) => { v.el.muted = true; }); }

// "0:06", "1:12"
export const fmtDur = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// cover-crop numbers for showing a clip inside the film window (same framing as photos)
const WIN_ASPECT = (0.94 * 1024) / (0.66 * 1000);
export function coverCrop(w, h) {
  const va = w / h;
  if (va > WIN_ASPECT) return { crop: new THREE.Vector2(WIN_ASPECT / va, 1), offY: 0.5 };
  const f = va / WIN_ASPECT; // keep the upper part of tall clips, where faces usually are
  return { crop: new THREE.Vector2(1, f), offY: 1 - (0.38 * (1 - f) + f / 2) };
}
