import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* The toy box: every building, tree and truck is put together from a few soft shapes with the colour
 * painted into the shape itself, so a whole building is one mesh and one draw call. */
type At = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number };
const paint = (geometry: THREE.BufferGeometry, color: string, at: At = {}) => {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const { r, g, b } = new THREE.Color(color), count = plain.attributes.position.count, colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  plain.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  plain.deleteAttribute('uv');
  plain.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(at.x ?? 0, at.y ?? 0, at.z ?? 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0)), new THREE.Vector3(1, 1, 1)));
  return plain;
};
export const paintShape = paint;
/** A box standing on `y`, with soft edges. */
export const box = (w: number, h: number, d: number, color: string, at: At = {}, round = 0.06) =>
  // Nobody can see a soft edge on something this small, and a plain box is a ninth of the work for a phone.
  paint(round <= 0.03 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, round > 0.075 ? 3 : 1, Math.min(round, w / 2.01, h / 2.01, d / 2.01)), color, { ...at, y: (at.y ?? 0) + h / 2 });
export const tube = (top: number, bottom: number, h: number, color: string, at: At = {}, sides = 14) => paint(new THREE.CylinderGeometry(top, bottom, h, sides), color, { ...at, y: (at.y ?? 0) + h / 2 });
export const ball = (radius: number, color: string, at: At = {}, detail = 2) => paint(new THREE.IcosahedronGeometry(radius, detail), color, at);
/** A gable roof: a triangle pulled along z, sitting on `y`. */
export const gable = (w: number, h: number, d: number, color: string, at: At = {}) => {
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  return paint(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 1 }).translate(0, 0, -d / 2), color, at);
};
export const join = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!;

/** A soft dark patch that sits under things and grounds them. */
export function shadeTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d')!, glow = c.createRadialGradient(32, 32, 6, 32, 32, 32);
  glow.addColorStop(0, 'rgba(40,30,80,.55)'); glow.addColorStop(1, 'rgba(40,30,80,0)'); c.fillStyle = glow; c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/* ---- Bubbles over the houses ---- */
export type Icon = 'ring' | 'hungry' | 'heart' | 'coin' | 'missed' | 'rival' | 'full';
const ICONS: Record<Icon, { back: string; draw: (c: CanvasRenderingContext2D) => void }> = {
  ring: { back: '#ffffff', draw: c => handset(c, '#2b7de0') },
  hungry: { back: '#ffffff', draw: c => { c.fillStyle = '#e5533d'; for (const x of [38, 47, 56]) { c.beginPath(); c.roundRect(x, 27, 5, 20, 2); c.fill(); } c.beginPath(); c.roundRect(38, 42, 23, 13, 6); c.roundRect(45, 48, 9, 40, 4); c.fill(); c.beginPath(); c.roundRect(74, 48, 9, 40, 4); c.moveTo(74, 60); c.lineTo(74, 27); c.quadraticCurveTo(93, 36, 89, 60); c.fill(); } },
  heart: { back: '#ffffff', draw: c => { c.fillStyle = '#f0476b'; c.beginPath(); c.moveTo(64, 88); c.bezierCurveTo(14, 56, 34, 24, 64, 46); c.bezierCurveTo(94, 24, 114, 56, 64, 88); c.fill(); } },
  coin: { back: '#ffc928', draw: c => { c.fillStyle = '#a45a00'; c.font = '800 66px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 64, 61); } },
  missed: { back: '#e8344e', draw: c => { handset(c, '#ffffff'); c.strokeStyle = '#ffffff'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(36, 30); c.lineTo(92, 84); c.stroke(); c.strokeStyle = '#e8344e'; c.lineWidth = 5; c.beginPath(); c.moveTo(43, 27); c.lineTo(98, 80); c.stroke(); } },
  rival: { back: '#7a4be0', draw: c => { c.strokeStyle = '#ffffff'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(36, 57); c.lineTo(90, 57); c.moveTo(68, 35); c.lineTo(91, 57); c.lineTo(68, 79); c.stroke(); } },
  full: { back: '#ff8a1f', draw: c => { c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.arc(64, 57, 25, 0, Math.PI * 2); c.moveTo(64, 42); c.lineTo(64, 58); c.lineTo(75, 64); c.stroke(); } },
};
function handset(c: CanvasRenderingContext2D, color: string) {
  c.save(); c.translate(64, 57); c.rotate(-0.72); c.fillStyle = color;
  c.beginPath(); c.roundRect(-31, -5, 20, 22, 7); c.roundRect(11, -5, 20, 22, 7); c.fill();
  c.strokeStyle = color; c.lineWidth = 14; c.lineCap = 'round'; c.beginPath(); c.arc(0, 21, 30, Math.PI * 1.2, Math.PI * 1.8); c.stroke(); c.restore();
}
export function iconTexture(icon: Icon) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!, { back, draw } = ICONS[icon];
  c.shadowColor = 'rgba(35,20,70,.35)'; c.shadowBlur = 8; c.shadowOffsetY = 4; c.fillStyle = back;
  c.beginPath(); c.arc(64, 57, 48, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(46, 96); c.lineTo(64, 120); c.lineTo(82, 96); c.fill();
  c.shadowColor = 'transparent'; draw(c);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4; return texture;
}
/** A flat picture for signs and screens. */
export function sign(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height; draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; return texture;
}
