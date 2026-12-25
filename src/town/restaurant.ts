import * as THREE from 'three';
import { ball, box, join, paintShape, sign, tube } from './kit';

/* Everything only the restaurant's town has: the restaurant itself, the place down the road, and the people who come to eat.
 * Shapes only. town.ts decides where they stand and when they move. */

const stripes = (from: number, count: number, each: number, y: number, z: number, deep: number, a: string, b: string) =>
  Array.from({ length: count }, (_, i) => box(each * 0.98, 0.09, deep, i % 2 ? b : a, { x: from + each * i, y, z, rx: 0.32 }, 0.03));

export const restaurantShape = () => join([
  box(3.7, 1.55, 2.2, '#d9583f', { y: 0.06, z: -0.45 }, 0.1), box(3.9, 0.2, 2.4, '#fff3da', { y: 1.58, z: -0.45 }, 0.07), box(3.6, 0.16, 2.1, '#a83a2a', { y: 1.62, z: -0.45 }, 0.05),
  // Two big windows with the lights on, and a door between them.
  ...[-1.12, 1.12].flatMap(x => [box(1.2, 0.86, 0.08, '#fff3da', { x, y: 0.3, z: 0.64 }, 0.03), box(1.06, 0.72, 0.1, '#ffdf7a', { x, y: 0.37, z: 0.64 }, 0.02), box(0.05, 0.72, 0.12, '#fff3da', { x, y: 0.37, z: 0.64 }, 0.01), box(0.36, 0.05, 0.1, '#a45a2a', { x: x - 0.27, y: 0.55, z: 0.67 }, 0.01), box(0.36, 0.05, 0.1, '#a45a2a', { x: x + 0.27, y: 0.55, z: 0.67 }, 0.01), box(1.2, 0.16, 0.24, '#7a4a35', { x, y: 0.14, z: 0.76 }, 0.03), ...[-0.4, -0.13, 0.13, 0.4].map(dx => ball(0.12, '#4fae5a', { x: x + dx, y: 0.34, z: 0.78 }, 1))]),
  box(0.66, 1.02, 0.09, '#1f7f78', { y: 0.06, z: 0.64 }, 0.03), box(0.4, 0.46, 0.11, '#ffdf7a', { y: 0.5, z: 0.64 }, 0.02),
  ...stripes(-1.75, 11, 0.35, 1.2, 0.92, 0.72, '#e5533d', '#fff8ea'),
  box(3.7, 0.04, 1.15, '#d8cfe2', { y: 0.06, z: 1.4 }, 0.02),
  // The kitchen chimney, and a soup pot on the roof big enough to see from across town.
  box(0.42, 0.75, 0.42, '#b4604e', { x: 1.35, y: 1.7, z: -1.05 }, 0.04), box(0.54, 0.12, 0.54, '#fff3da', { x: 1.35, y: 2.42, z: -1.05 }, 0.03),
  tube(0.72, 0.62, 0.72, '#ffc21a', { x: -0.55, y: 1.76, z: -0.55 }, 26), tube(0.78, 0.78, 0.1, '#ffe07a', { x: -0.55, y: 2.46, z: -0.55 }, 26), tube(0.64, 0.64, 0.04, '#e2762f', { x: -0.55, y: 2.54, z: -0.55 }, 26),
  box(0.26, 0.12, 0.3, '#d98a00', { x: -1.36, y: 2.2, z: -0.55 }, 0.05), box(0.26, 0.12, 0.3, '#d98a00', { x: 0.26, y: 2.2, z: -0.55 }, 0.05),
  tube(0.05, 0.05, 1.3, '#8a5a44', { x: -0.3, y: 2.35, z: -0.75, rz: -0.5 }, 8),
]);
export const restaurantSnow = () => join([box(1.5, 0.12, 2.1, '#ffffff', { x: 1.05, y: 1.77, z: -0.4 }, 0.06), box(3.5, 0.1, 0.5, '#ffffff', { y: 1.77, z: 0.42 }, 0.05), box(0.5, 0.1, 0.5, '#ffffff', { x: 1.35, y: 2.53, z: -1.05 }, 0.04)]);
export const restaurantSign = () => sign(256, 256, c => {
  c.fillStyle = '#33285a'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.fillStyle = '#fff8ea'; c.beginPath(); c.arc(128, 128, 106, 0, 7); c.fill();
  c.fillStyle = '#e5533d'; c.beginPath(); c.roundRect(82, 118, 16, 84, 8); c.fill(); for (const x of [68, 86, 104]) { c.beginPath(); c.roundRect(x, 52, 9, 46, 4); c.fill(); } c.beginPath(); c.roundRect(68, 88, 45, 34, 16); c.fill();
  c.beginPath(); c.roundRect(158, 118, 16, 84, 8); c.fill(); c.beginPath(); c.moveTo(158, 128); c.lineTo(158, 52); c.quadraticCurveTo(192, 66, 186, 128); c.fill(); });

/** Online booking: the bell on a host's stand, on the roof. */
export const bellShape = () => join([tube(0.56, 0.6, 0.12, '#33285a', {}, 22), paintShape(new THREE.SphereGeometry(0.46, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#ffc928', { y: 0.12 }), ball(0.1, '#e5533d', { y: 0.62 })]);
/** Extra weekend staff: two more cooks at a pass window on the side. */
export const passShape = () => join([box(0.9, 1.1, 1.5, '#f2a45c', { y: 0.06 }, 0.08), box(1.04, 0.16, 1.64, '#fff3da', { y: 1.13 }, 0.06), box(0.66, 0.4, 0.08, '#ffdf7a', { y: 0.55, z: 0.74 }, 0.02), box(0.8, 0.08, 0.3, '#7a4a35', { y: 0.46, z: 0.84 }, 0.03)]);
/** The weeknight special, on a board out front. */
export const boardShape = () => join([box(1, 1.12, 0.08, '#8a5a44', { y: 0.06, rx: -0.14 }, 0.04), box(0.95, 1.0, 0.06, '#8a5a44', { y: 0.04, z: -0.24, rx: 0.16 }, 0.03)]);
export const boardPicture = () => sign(220, 250, c => { c.fillStyle = '#2f2a45'; c.fillRect(0, 0, 220, 250); c.textAlign = 'center'; c.fillStyle = '#ffc928'; c.font = '800 50px system-ui, sans-serif'; c.fillText('Tues.', 110, 62); c.fillStyle = '#fff'; c.font = '800 38px system-ui, sans-serif'; c.fillText('special', 110, 106);
  c.beginPath(); c.arc(110, 178, 50, 0, 7); c.fill(); c.fillStyle = '#f08a3c'; c.beginPath(); c.arc(110, 178, 32, 0, 7); c.fill(); c.fillStyle = '#4fae5a'; c.beginPath(); c.arc(120, 168, 10, 0, 7); c.fill(); });
export const patioShape = () => join([[-1.45, '#ffc928'], [-0.35, '#2f9f96'], [0.75, '#ffc928']].flatMap(([x, color]) => { const at = x as number; return [
  tube(0.03, 0.03, 1.05, '#fff8ea', { x: at, y: 0.08, z: 1.72 }, 6), paintShape(new THREE.ConeGeometry(0.6, 0.32, 10), color as string, { x: at, y: 1.2, z: 1.72 }), tube(0.27, 0.27, 0.05, '#ffffff', { x: at, y: 0.42, z: 1.72 }, 14), box(0.2, 0.26, 0.2, '#e5533d', { x: at - 0.38, y: 0.08, z: 1.72 }, 0.03), box(0.2, 0.26, 0.2, '#e5533d', { x: at + 0.38, y: 0.08, z: 1.72 }, 0.03)]; }));
/** Food photos: a balloon in the shape of a doughnut. */
export const doughnutShape = () => join([paintShape(new THREE.TorusGeometry(0.62, 0.34, 12, 26), '#d79a5b'), paintShape(new THREE.TorusGeometry(0.62, 0.35, 12, 26).scale(1, 1, 0.75).translate(0, 0, 0.12), '#ff6f91'),
  ...Array.from({ length: 14 }, (_, i) => { const turn = i * 2.4, far = 0.62 + ((i * 7) % 5 - 2) * 0.08; return box(0.05, 0.14, 0.05, ['#ffffff', '#ffc928', '#5ac8ee'][i % 3], { x: Math.cos(turn) * far, y: Math.sin(turn) * far, z: 0.4, rz: turn }, 0.01); }), tube(0.012, 0.012, 1.7, '#ffffff', { y: -2.6 }, 4)]);

export const rivalShape = () => join([box(3.5, 1.4, 2.4, '#8a5cf0', { y: 0.06 }, 0.1), box(3.7, 0.24, 2.6, '#5a35b8', { y: 1.42 }, 0.08), ...[-1.05, 0.1].map(x => box(0.95, 0.7, 0.08, '#e9deff', { x, y: 0.35, z: 1.2 }, 0.03)), box(0.6, 0.95, 0.08, '#3c3560', { x: 1.15, y: 0.06, z: 1.2 }, 0.03), box(3.5, 0.1, 0.55, '#c9b3ff', { y: 1.12, z: 1.42, rx: 0.25 }, 0.03),
  box(0.14, 1.1, 0.14, '#3c3560', { x: 1.2, y: 1.6 }, 0.02), box(1.5, 0.6, 0.2, '#ffffff', { x: 1.2, y: 2.5, ry: Math.PI / 4 }, 0.08)]);
export const rivalSign = () => sign(300, 110, c => { c.fillStyle = '#5a35b8'; c.font = '800 62px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('BIG EATS', 150, 78, 280); });

const wheels = (r: number, spots: [number, number][]) => spots.map(([x, z]) => paintShape(new THREE.CylinderGeometry(r, r, 0.1, 12).rotateX(Math.PI / 2), '#2f2a45', { x, y: r, z }));
export const carShape = (color: string) => join([box(0.92, 0.26, 0.5, color, { y: 0.12 }, 0.1), box(0.52, 0.24, 0.44, '#d8efff', { x: -0.04, y: 0.36 }, 0.09), box(0.5, 0.07, 0.45, color, { x: -0.04, y: 0.56 }, 0.03), box(0.05, 0.08, 0.36, '#fff7d6', { x: 0.455, y: 0.22 }, 0.02), ...wheels(0.12, [[-0.27, 0.23], [0.27, 0.23], [-0.27, -0.23], [0.27, -0.23]])]);
export const CAR_COLORS = ['#5ac8ee', '#ff9f8a', '#9be0c5', '#ffffff'];
/** One scooter for the delivery app, with the dinner in the box. */
export const scooterShape = () => join([box(0.62, 0.12, 0.2, '#22a565', { y: 0.14 }, 0.05), box(0.1, 0.4, 0.14, '#22a565', { x: 0.27, y: 0.18 }, 0.04), box(0.08, 0.06, 0.42, '#33285a', { x: 0.24, y: 0.58 }, 0.02), box(0.4, 0.36, 0.42, '#22a565', { x: -0.22, y: 0.32 }, 0.05), box(0.42, 0.08, 0.44, '#ffffff', { x: -0.22, y: 0.46 }, 0.02), tube(0.1, 0.13, 0.32, '#33285a', { x: 0.08, y: 0.26 }, 10), ball(0.12, '#ffc928', { x: 0.08, y: 0.7 }), ...wheels(0.13, [[-0.26, 0], [0.3, 0]])]);
