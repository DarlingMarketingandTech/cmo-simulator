import * as THREE from 'three';
import type { MoveId, Report, TradeId } from '@/game/trade';
import { ball, box, gable, iconTexture, join, shadeTexture, sign, tube, type Icon } from './kit';
import { CAR_COLORS, bellShape, boardPicture, boardShape, carShape, doughnutShape, passShape, patioShape, restaurantShape, restaurantSign, restaurantSnow, rivalShape, rivalSign, scooterShape } from './restaurant';

/* The town. It draws what the money model has already worked out and never decides anything itself:
 * every bubble, truck and lit window stands for calls and jobs in the quarter's report. */

export type PlaceId = 'shop' | 'ads' | 'post' | 'online' | 'team';
export type SeasonId = 'winter' | 'spring' | 'summer' | 'fall';
export type Tally = { jobs: number; missed: number; rival: number; full: number; month: number };
export type Beat = { kind: 'start' | 'month' | 'job' | 'missed' | 'rival' | 'full' | 'end'; tally: Tally; first: boolean };

/** Anything that can appear in town: a marketing choice, the office, or someone who works there. */
export type Thing = MoveId | 'hq' | 'office' | 'marketer' | 'crews1' | 'crews2' | 'crews3';

const PITCH = 6, LOT = 1.28, HALF = 4;
const SEASONS: Record<SeasonId, { sky: string; ground: string; lot: string; leaf: string; pine: string; sun: string; sunPower: number; fill: string; shade: string; snow: boolean }> = {
  winter: { sky: '#a9d3f5', ground: '#dfe9f8', lot: '#f4f8ff', leaf: '#eaf1fd', pine: '#3f8f7d', sun: '#ffe9c9', sunPower: 2.5, fill: '#dcebff', shade: '#aab0e2', snow: true },
  spring: { sky: '#9fe0f2', ground: '#8ed46c', lot: '#a5e27d', leaf: '#ffb3cf', pine: '#3fa564', sun: '#fff0cf', sunPower: 2.7, fill: '#e2f6ff', shade: '#6fae7a', snow: false },
  summer: { sky: '#7fd0f5', ground: '#a9cf5c', lot: '#bfe06d', leaf: '#5fbf55', pine: '#2f9560', sun: '#fff3c4', sunPower: 3.1, fill: '#e6f6ff', shade: '#8fae5a', snow: false },
  fall: { sky: '#f6d3b0', ground: '#d6b66a', lot: '#e2c87c', leaf: '#f08a3c', pine: '#5a8f62', sun: '#ffd9a0', sunPower: 2.6, fill: '#fff0e0', shade: '#b0895e', snow: false },
};
const WALLS = ['#ffd9a8', '#ff9f8a', '#8ec9f0', '#fff0d4', '#b9a5ec', '#9be0c5'], ROOFS = ['#e5533d', '#3e6fd8', '#7a4a8f', '#d9793a', '#2f8f86', '#b8435f'];
const PLACES: Record<PlaceId, { at: [number, number]; look: number }> = { shop: { at: [0, 0], look: 1.2 }, ads: { at: [-PITCH, 0], look: 1.8 }, post: { at: [0, -PITCH], look: 1.3 }, online: { at: [PITCH, 0], look: 1.6 }, team: { at: [0, PITCH], look: 1.2 } };

const random = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ease = (t: number) => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const spring = (t: number) => t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const roadNear = (v: number) => (Math.floor(v / PITCH) + 0.5) * PITCH;

type House = { x: number; z: number; door: THREE.Vector3; index: number };
type Outcome = 'regular' | 'new' | 'missed' | 'rival' | 'full';
type Bubble = { sprite: THREE.Sprite; born: number; life: number; base: THREE.Vector3; pop: number; shake: boolean };
type Van = { mesh: THREE.Group; path: THREE.Vector3[]; leg: number; gone: number; speed: number; wait: number; job?: { house: House; kind: Outcome }; /** Where a guest is heading, and when they leave again. */ to?: 'table' | 'rival'; leaves?: number; side: number };

export class Town {
  private renderer: THREE.WebGLRenderer; private scene = new THREE.Scene(); private camera = new THREE.PerspectiveCamera(24, 1, 1, 200);
  private at: PlaceId | null = null; private slow = 0; private drawn = -1; private odd = false; private ratio = Math.min(devicePixelRatio, 2);
  private clock = new THREE.Clock(); private frame = 0; private time = 0; private still: boolean;
  private solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
  private groundMat = new THREE.MeshStandardMaterial({ roughness: 1 }); private lotMat = new THREE.MeshStandardMaterial({ roughness: 1 });
  private leafMat = new THREE.MeshStandardMaterial({ roughness: 0.9 }); private pineMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  private sun = new THREE.DirectionalLight('#fff', 2.5); private fill = new THREE.HemisphereLight('#fff', '#88a', 1.6);
  private snowThings: THREE.Object3D[] = []; private flakes!: THREE.Points;
  private houses: House[] = []; private windows!: THREE.InstancedMesh; private icons: Record<Icon, THREE.Texture>;
  private bubbles: Bubble[] = []; private vans: Van[] = []; private rivals: Van[] = []; private vanShape!: { yours: THREE.BufferGeometry; rival: THREE.BufferGeometry; badge: THREE.BufferGeometry };
  private guests: Van[] = []; private cars: THREE.BufferGeometry[] = []; private scooter?: THREE.BufferGeometry; private steam: THREE.Mesh[] = []; private season: SeasonId = 'winter';
  private extras: Partial<Record<Thing, THREE.Object3D[]>> = {}; private pond!: THREE.Object3D; private grown = new Map<THREE.Object3D, { from: number; to: number; at: number }>(); private spinners: THREE.Object3D[] = [];
  private view = { x: 0, z: 0, y: 0, width: 17, lift: 0 }; private glide?: { from: Town['view']; to: Town['view']; at: number; took: number };
  private run?: { queue: { at: number; house: House; kind: Outcome }[]; waiting: { house: House; kind: Outcome }[]; total: Record<Outcome, number>; shown: Record<Outcome, number>; tally: Tally; at: number; length: number; seen: Set<string>; onBeat: (beat: Beat) => void; ending?: number };
  private size = { w: 1, h: 1 }; speed = 1; onFrame?: (spots: Record<PlaceId, { x: number; y: number }>) => void;

  constructor(private canvas: HTMLCanvasElement, still: boolean, private trade: TradeId = 'home') {
    this.still = still;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.autoUpdate = false; this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.NeutralToneMapping; this.renderer.toneMappingExposure = 1.05;
    this.icons = Object.fromEntries((['ring', 'hungry', 'heart', 'coin', 'missed', 'rival', 'full'] as Icon[]).map(icon => [icon, iconTexture(icon)])) as unknown as Record<Icon, THREE.Texture>;
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.radius = 5; this.sun.shadow.normalBias = 0.04;
    Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 });
    this.sun.position.set(-9, 22, 13); this.scene.add(this.sun, this.sun.target, this.fill);
    this.build(); this.setSeason('winter'); this.resize();
    this.tick = this.tick.bind(this); this.frame = requestAnimationFrame(this.tick);
  }

  /** Moves to another business. The town is rebuilt around it, in the same picture. */
  setTrade(trade: TradeId) {
    if (trade === this.trade) return; this.trade = trade; this.run = undefined;
    this.scene.traverse(item => { const mesh = item as THREE.Mesh; mesh.geometry?.dispose?.(); const { map } = (mesh.material ?? {}) as THREE.MeshBasicMaterial; if (map && !Object.values(this.icons).includes(map)) map.dispose(); if (item instanceof THREE.InstancedMesh) item.dispose(); }); this.scene.clear(); this.scene.add(this.sun, this.sun.target, this.fill);
    this.snowThings = []; this.houses = []; this.bubbles = []; this.vans = []; this.rivals = []; this.guests = []; this.cars = []; this.steam = []; this.extras = {}; this.grown.clear(); this.spinners = []; this.chosen = {};
    this.build(); this.setSeason(this.season);
  }

  /* ---- Building it ---- */
  private add(geometry: THREE.BufferGeometry, material: THREE.Material = this.solid, x = 0, z = 0, turn = 0, parent: THREE.Object3D = this.scene) {
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, 0, z); mesh.rotation.y = turn; mesh.castShadow = mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  private many(geometry: THREE.BufferGeometry, material: THREE.Material, spots: { x: number; y?: number; z: number; turn?: number; size?: number }[], shadow = true) {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length), dummy = new THREE.Object3D();
    spots.forEach((spot, i) => { dummy.position.set(spot.x, spot.y ?? 0, spot.z); dummy.rotation.y = spot.turn ?? 0; dummy.scale.setScalar(spot.size ?? 1); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); });
    mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false; this.scene.add(mesh); return mesh;
  }
  private build() {
    const next = random(5), span = (HALF * 2 + 1) * PITCH;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(span * 3, span * 3).rotateX(-Math.PI / 2), this.groundMat); ground.receiveShadow = true; this.scene.add(ground);
    // Roads, with kerbs and a dashed line down the middle.
    const roads: THREE.BufferGeometry[] = [], dashes: { x: number; z: number; turn?: number }[] = [];
    for (let k = -HALF - 1; k <= HALF; k++) { const at = (k + 0.5) * PITCH;
      roads.push(box(span, 0.03, 1.72, '#f1edf8', { z: at }, 0.01), box(1.72, 0.03, span, '#f1edf8', { x: at }, 0.01), box(span, 0.045, 1.36, '#aab6dc', { z: at }, 0.01), box(1.36, 0.045, span, '#aab6dc', { x: at }, 0.01));
      for (let d = -span / 2; d < span / 2; d += 1) if (Math.abs(((d / PITCH - 0.5) % 1 + 1.5) % 1 - 0.5) > 0.16) dashes.push({ x: d, z: at }, { x: at, z: d, turn: Math.PI / 2 }); }
    this.add(join(roads)).castShadow = false; this.many(box(0.4, 0.052, 0.06, '#f5f0ff', {}, 0.01), this.solid, dashes, false);

    const lots: { x: number; z: number }[] = [], pines: { x: number; z: number; size: number }[] = [], puffs: { x: number; z: number; size: number }[] = [];
    const kinds: { x: number; z: number; turn: number }[][] = WALLS.map(() => []), shades: { x: number; z: number; size: number }[] = [];
    const special = Object.values(PLACES).map(place => place.at.map(v => v / PITCH).join());
    for (let i = -HALF; i <= HALF; i++) for (let j = -HALF; j <= HALF; j++) {
      const x = i * PITCH, z = j * PITCH; lots.push({ x, z });
      // A pond until the second year, when the office is built on it.
      if (i === 0 && j === 1) { this.park(x, z, puffs, pines); continue; }
      // The place down the road that people pick when they don't pick you.
      if (this.trade === 'restaurant' && i === -1 && j === -1) { shades.push({ x, z, size: 3.4 }); this.add(rivalShape(), this.solid, x, z); this.scene.add(this.picture(rivalSign(), 1.4, 0.52, x + 1.28, 2.8, z + 0.08, Math.PI / 4)); continue; }
      if (special.includes(`${i},${j}`)) { shades.push({ x, z, size: 3.4 }); continue; }
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const hx = x + sx * LOT, hz = z + sz * LOT;
        if (next() < 0.1) { puffs.push({ x: hx, z: hz, size: 1.1 }, { x: hx + 0.7, z: hz - 0.5, size: 0.7 }); pines.push({ x: hx - 0.6, z: hz + 0.5, size: 0.8 }); continue; }
        kinds[Math.floor(next() * kinds.length)].push({ x: hx, z: hz, turn: sz > 0 ? 0 : sx > 0 ? Math.PI / 2 : Math.PI });
        this.houses.push({ x: hx, z: hz, door: new THREE.Vector3(hx + 0.2, 0, roadNear(hz + sz * 2)), index: 0 }); shades.push({ x: hx, z: hz, size: 1.5 });
        if (next() < 0.55) (next() < 0.5 ? pines : puffs).push({ x: hx + sx * 0.98, z: hz + (next() - 0.5) * 1.3, size: 0.55 + next() * 0.3 });
      }
      if (next() < 0.7) puffs.push({ x, z, size: 0.75 + next() * 0.4 }); else pines.push({ x, z, size: 1 });
    }
    // Hills of trees around the edge, so the town never ends in nothing.
    for (let i = 0; i < 420; i++) { const turn = next() * Math.PI * 2, far = span / 2 + 1.5 + next() * 16; const x = Math.cos(turn) * far * 1.25, z = Math.sin(turn) * far * 1.25; if (Math.max(Math.abs(x), Math.abs(z)) > span / 2 + 1) pines.push({ x, z, size: 1.1 + next() * 0.9 }); }
    this.many(box(PITCH - 1.72, 0.07, PITCH - 1.72, '#ffffff', {}, 0.03), this.lotMat, lots);
    const shade = new THREE.MeshBasicMaterial({ map: shadeTexture(), transparent: true, depthWrite: false });
    this.many(new THREE.PlaneGeometry(1.75, 1.75).rotateX(-Math.PI / 2).translate(0.05, 0.08, 0.05), shade, shades, false).renderOrder = 1;

    // Houses, six colours of them. Windows are their own mesh, so each home can light up.
    const order: { x: number; z: number; turn: number }[] = [];
    kinds.forEach((spots, kind) => { if (!spots.length) return;
      this.many(join([box(1.36, 0.92, 1.14, WALLS[kind], { y: 0.06 }), gable(1.62, 0.66, 1.3, ROOFS[kind], { y: 0.95 }), box(0.3, 0.52, 0.06, '#6b3f3a', { x: 0.36, y: 0.07, z: 0.575 }, 0.02), box(0.42, 0.06, 0.3, '#cfc8dc', { x: 0.36, y: 0.05, z: 0.7 }, 0.02), box(0.2, 0.42, 0.2, '#b4604e', { x: -0.4, y: 1.2, z: -0.25 }, 0.02)]), this.solid, spots);
      const snow = this.many(join([gable(1.56, 0.62, 1.24, '#ffffff', { y: 1.055 }), box(0.26, 0.08, 0.26, '#ffffff', { x: -0.4, y: 1.6, z: -0.25 }, 0.03)]), this.solid, spots); this.snowThings.push(snow);
      order.push(...spots); });
    const pane = '#ffffff';
    this.windows = this.many(join([box(0.44, 0.36, 0.05, pane, { x: -0.26, y: 0.42, z: 0.565 }, 0.02), box(0.05, 0.36, 0.4, pane, { x: 0.675, y: 0.42, z: -0.05 }, 0.02), box(0.05, 0.36, 0.4, pane, { x: -0.675, y: 0.42, z: 0 }, 0.02), box(0.24, 0.2, 0.05, pane, { y: 1.1, z: 0.66 }, 0.02)]), new THREE.MeshBasicMaterial({ toneMapped: false }), order, false);
    order.forEach((spot, i) => { this.houses.find(house => house.x === spot.x && house.z === spot.z)!.index = i; this.windows.setColorAt(i, new THREE.Color('#5a7396')); });

    const cones = join([new THREE.ConeGeometry(0.46, 0.7, 9).translate(0, 0.72, 0), new THREE.ConeGeometry(0.36, 0.6, 9).translate(0, 1.1, 0), new THREE.ConeGeometry(0.24, 0.5, 9).translate(0, 1.46, 0)]);
    this.many(cones, this.pineMat, pines); this.many(tube(0.08, 0.1, 0.45, '#8a5a44', {}, 5), this.solid, [...pines, ...puffs], false);
    this.snowThings.push(this.many(join([new THREE.ConeGeometry(0.2, 0.36, 9).translate(0, 1.58, 0), new THREE.ConeGeometry(0.33, 0.24, 9).translate(0, 1.3, 0)]), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), pines, false));
    this.many(join([new THREE.IcosahedronGeometry(0.46, 2).translate(0, 0.86, 0), new THREE.IcosahedronGeometry(0.33, 1).translate(0.28, 0.72, 0.16), new THREE.IcosahedronGeometry(0.31, 1).translate(-0.27, 0.78, -0.1), new THREE.IcosahedronGeometry(0.28, 1).translate(0.03, 1.18, 0.03)]), this.leafMat, puffs);

    this.buildPlaces(); this.buildOffice(); this.buildVans();
    const flakes = new Float32Array(500 * 3); for (let i = 0; i < 500; i++) flakes.set([(next() - 0.5) * 34, next() * 13, (next() - 0.5) * 34], i * 3);
    this.flakes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(flakes, 3)), new THREE.PointsMaterial({ color: '#ffffff', size: 0.13, map: this.dot(), transparent: true, depthWrite: false, opacity: 0.95 })); this.flakes.frustumCulled = false; this.scene.add(this.flakes);
  }
  private dot() { return sign(32, 32, c => { c.fillStyle = '#fff'; c.beginPath(); c.arc(16, 16, 13, 0, 7); c.fill(); }); }
  private park(x: number, z: number, puffs: { x: number; z: number; size: number }[], pines: { x: number; z: number; size: number }[]) {
    this.pond = this.add(join([tube(1.35, 1.35, 0.04, '#cfd9ea', { y: 0.06 }, 28), tube(1.2, 1.2, 0.05, '#79c6ef', { y: 0.06 }, 28)]), this.solid, x, z);
    for (const [dx, dz, size] of [[-1.7, -1.6, 1], [1.7, -1.5, 0.9], [-1.7, 1.5, 0.8]]) puffs.push({ x: x + dx, z: z + dz, size });
    pines.push({ x: x + 1.7, z: z + 1.6, size: 0.9 }, { x: x - 0.2, z: z - 1.8, size: 0.8 });
  }

  private grow(id: Thing, object: THREE.Object3D, parent: THREE.Object3D) { object.scale.setScalar(0.0001); object.visible = false; parent.add(object); (this.extras[id] ??= []).push(object); return object; }
  private picture(texture: THREE.Texture, w: number, h: number, x: number, y: number, z: number, turn = 0) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false })); mesh.position.set(x, y, z); mesh.rotation.y = turn; return mesh;
  }
  private buildPlaces() {
    const spot = (id: PlaceId) => { const group = new THREE.Group(); group.position.set(PLACES[id].at[0], 0, PLACES[id].at[1]); this.scene.add(group); return group; };
    const wrench = (c: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) => { c.save(); c.translate(x, y); c.rotate(-0.75); c.fillStyle = color; c.beginPath(); c.roundRect(-size * 0.12, -size * 0.3, size * 0.24, size * 0.8, size * 0.1); c.fill(); c.beginPath(); c.arc(0, -size * 0.36, size * 0.27, 0, 7); c.fill(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.roundRect(-size * 0.09, -size * 0.7, size * 0.18, size * 0.36, 3); c.fill(); c.restore(); };

    if (this.trade === 'restaurant') this.buildRestaurant(spot('shop')); else {
      /* Your shop: the garage the trucks leave from. */
      const shop = spot('shop');
      this.add(join([box(3.5, 1.5, 2.3, '#fff3da', { y: 0.06, z: -0.35 }, 0.1), box(3.7, 0.22, 2.5, '#ffb81f', { y: 1.52, z: -0.35 }, 0.08), box(1.2, 0.95, 1.5, '#ffe2a6', { x: -1.05, y: 1.7, z: -0.5 }, 0.08), box(1.36, 0.16, 1.66, '#ffb81f', { x: -1.05, y: 2.62, z: -0.5 }, 0.06),
        ...[-0.05, 1.12].flatMap(x => [box(1, 1.05, 0.08, '#5b6078', { x, y: 0.06, z: 0.8 }, 0.03), ...[0.2, 0.42, 0.64, 0.86].map(y => box(0.92, 0.035, 0.1, '#8b91ab', { x, y, z: 0.81 }, 0.01))]),
        box(0.62, 0.95, 0.08, '#3d7be0', { x: -1.2, y: 0.06, z: 0.8 }, 0.03), box(0.4, 0.34, 0.08, '#cdeaff', { x: -1.2, y: 0.55, z: 0.82 }, 0.03), box(0.9, 0.1, 0.45, '#e5533d', { x: -1.2, y: 1.12, z: 0.98 }, 0.04),
        box(0.5, 0.36, 0.06, '#cdeaff', { x: -1.05, y: 2.02, z: 0.26 }, 0.02), box(3.5, 0.04, 1, '#c9c3da', { x: 0.1, y: 0.06, z: 1.45 }, 0.02)]), this.solid, 0, 0, 0, shop);
      this.snowThings.push(this.add(join([box(2.25, 0.12, 2.3, '#ffffff', { x: 0.7, y: 1.72, z: -0.35 }, 0.06), box(1.3, 0.12, 1.58, '#ffffff', { x: -1.05, y: 2.76, z: -0.5 }, 0.06)]), this.solid, 0, 0, 0, shop));
      const badge = this.picture(sign(256, 256, c => { c.fillStyle = '#33285a'; c.beginPath(); c.arc(128, 128, 124, 0, 7); c.fill(); c.fillStyle = '#e5533d'; c.beginPath(); c.arc(128, 128, 106, 0, 7); c.fill(); const inner = document.createElement('canvas'); inner.width = inner.height = 256; wrench(inner.getContext('2d')!, 128, 128, 150, '#fff'); c.drawImage(inner, 0, 0); }), 1.45, 1.45, 0.75, 2.62, -0.2, Math.PI / 4);
      shop.add(badge); this.add(join([box(0.1, 0.5, 0.1, '#7d7898', { x: 0.75, y: 1.7, z: -0.26 }, 0.02)]), this.solid, 0, 0, 0, shop);
      const dish = new THREE.Group(); this.add(join([tube(0.05, 0.07, 0.7, '#7d7898', { y: 0 }, 8), ball(0.13, '#ff5b6e', { y: 0.98 }), paintDish()]), this.solid, 0, 0, 0, dish); dish.position.set(-1.05, 2.78, -0.5); this.grow('phones', dish, shop); this.spinners.push(dish);
      const annex = new THREE.Group(); this.add(join([box(1.15, 1.05, 1.5, '#ffe2a6', { y: 0.06 }, 0.08), box(1.3, 0.16, 1.65, '#ffb81f', { y: 1.08 }, 0.06), box(0.85, 0.72, 0.08, '#5b6078', { y: 0.06, z: 0.75 }, 0.03)]), this.solid, 0, 0, 0, annex); annex.position.set(1.6, 0, -1.35); this.grow('crew', annex, shop);
    }

    /* The ad board. */
    const ads = spot('ads');
    this.add(join([...[-1.05, 1.05].map(x => tube(0.11, 0.13, 1.5, '#7d7898', { x, y: 0.06 }, 10)), box(3.3, 1.95, 0.26, '#3c3560', { y: 1.35 }, 0.1), box(3.1, 0.1, 0.5, '#7d7898', { y: 1.25, z: 0.3 }, 0.03), box(1.2, 0.75, 0.9, '#ff7f66', { x: -1.3, y: 0.06, z: 1.15 }, 0.08), box(1.34, 0.14, 1.04, '#c8453a', { x: -1.3, y: 0.8, z: 1.15 }, 0.05), box(0.5, 0.3, 0.06, '#cdeaff', { x: -1.3, y: 0.34, z: 1.61 }, 0.02)]), this.solid, 0, 0, Math.PI / 5, ads);
    const board = (back: string, draw: (c: CanvasRenderingContext2D) => void) => sign(512, 290, c => { c.fillStyle = back; c.fillRect(0, 0, 512, 290); draw(c); });
    const screen = (texture: THREE.Texture, lift: number) => { const holder = new THREE.Group(); holder.add(this.picture(texture, 3.06, 1.72, 0, 2.33, 0.135 + lift)); holder.rotation.y = Math.PI / 5; return holder; };
    ads.add(screen(board('#57508a', c => { c.strokeStyle = '#8c84c4'; c.lineWidth = 8; c.setLineDash([22, 16]); c.strokeRect(34, 34, 444, 222); c.fillStyle = '#b9b2e6'; c.font = '700 44px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('Space to rent', 256, 160); }), 0));
    this.grow('search', screen(board('#ffc928', c => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(40, 38, 432, 78, 39); c.fill(); c.strokeStyle = '#2b7de0'; c.lineWidth = 11; c.beginPath(); c.arc(86, 74, 17, 0, 7); c.moveTo(99, 87); c.lineTo(113, 101); c.stroke(); c.fillStyle = '#3a2f5c'; c.font = '700 38px system-ui, sans-serif'; c.fillText(this.trade === 'home' ? 'no heat, need help' : 'dinner near me', 134, 91); c.font = '800 62px system-ui, sans-serif'; c.fillText(this.trade === 'home' ? 'We’re on it.' : 'Come hungry.', 44, 208); c.fillStyle = '#e5533d'; c.beginPath(); c.roundRect(44, 232, 240, 30, 15); c.fill(); }), 0.02), ads);
    const blimp = new THREE.Group(); this.add(this.trade === 'restaurant' ? doughnutShape() : join([new THREE.SphereGeometry(0.62, 20, 14).scale(1.7, 1, 1).toNonIndexed(), box(0.5, 0.2, 0.28, '#3c3560', { y: -0.85 }, 0.05), box(0.4, 0.7, 0.06, '#ffffff', { x: -0.98, y: -0.35 }, 0.02), box(0.4, 0.06, 0.7, '#ffffff', { x: -0.98, y: -0.03 }, 0.02)].map((g, i) => i ? g : tinted(g, '#ff6f91'))), this.solid, 0, 0, 0, blimp); blimp.position.set(0.8, 4.7, -0.6); this.grow('social', blimp, ads);

    /* The post office. */
    const post = spot('post');
    this.add(join([box(2.7, 1.35, 1.9, '#7db7f2', { y: 0.06, z: -0.4 }, 0.1), box(2.9, 0.2, 2.1, '#3e6fd8', { y: 1.38, z: -0.4 }, 0.07), box(0.6, 0.85, 0.08, '#ffffff', { x: 0.75, y: 0.06, z: 0.55 }, 0.03), box(1, 0.5, 0.08, '#fff4c9', { x: -0.5, y: 0.5, z: 0.55 }, 0.03), ...[-0.94, -0.62, -0.3, 0.02].map((x, i) => box(0.33, 0.1, 0.5, i % 2 ? '#ffffff' : '#3e6fd8', { x: x - 0.02, y: 1.08, z: 0.75 }, 0.03)),
      box(0.62, 0.8, 0.52, '#e5533d', { x: -1.5, y: 0.35, z: 1.35 }, 0.2), box(0.12, 0.4, 0.12, '#7d7898', { x: -1.5, y: 0.05, z: 1.35 }, 0.02), box(0.4, 0.05, 0.05, '#3a2f5c', { x: -1.5, y: 0.9, z: 1.61 }, 0.01)]), this.solid, 0, 0, 0, post);
    this.add(join([box(1.5, 1, 0.24, '#fffdf4', { y: 1.72, z: -0.4 }, 0.08), box(0.92, 0.055, 0.05, '#d9cfe8', { x: -0.34, y: 2.33, z: -0.26, rz: -0.62 }, 0.01), box(0.92, 0.055, 0.05, '#d9cfe8', { x: 0.34, y: 2.33, z: -0.26, rz: 0.62 }, 0.01), ball(0.17, '#e5533d', { y: 2.12, z: -0.25 })]), this.solid, 0, 0, 0, post);
    this.snowThings.push(this.add(join([box(2.72, 0.11, 0.8, '#ffffff', { y: 1.57, z: -0.95 }, 0.05), box(1.5, 0.12, 0.28, '#ffffff', { y: 2.69, z: -0.4 }, 0.06), box(0.6, 0.1, 0.5, '#ffffff', { x: -1.5, y: 1.12, z: 1.35 }, 0.05)]), this.solid, 0, 0, 0, post));
    const letters = (color: string, count: number, high: number) => { const ring = new THREE.Group(); for (let i = 0; i < count; i++) { const turn = i / count * Math.PI * 2; this.add(join([box(0.44, 0.3, 0.05, '#ffffff', {}, 0.02), box(0.16, 0.12, 0.07, color, { y: 0.09 }, 0.02)]), this.solid, Math.cos(turn) * 1.5, Math.sin(turn) * 1.5, -turn + Math.PI / 2, ring); } ring.position.set(0, high, -0.4); this.spinners.push(ring); return ring; };
    this.grow('reminders', letters('#f0476b', 5, 3.05), post); this.grow('mail', letters('#2b9a6a', 7, 3.55), post);

    /* How people find you online: a phone the size of a building. */
    const online = spot('online'), tilt = Math.PI / 5;
    const phone = new THREE.Group(); phone.rotation.y = tilt; online.add(phone);
    this.add(join([box(1.9, 3.3, 0.36, '#3a2f5c', { y: 0.12 }, 0.17), box(2.5, 0.14, 1.5, '#b9a5ec', { y: 0.05 }, 0.06), box(1.0, 0.62, 0.8, '#9be0c5', { x: 1.65, y: 0.06, z: 0.5 }, 0.08), box(1.12, 0.12, 0.92, '#2f8f86', { x: 1.65, y: 0.67, z: 0.5 }, 0.05)]), this.solid, 0, 0, 0, phone);
    const page = (draw: (c: CanvasRenderingContext2D) => void) => sign(280, 500, c => { c.beginPath(); c.roundRect(0, 0, 280, 500, 26); c.clip(); draw(c); });
    phone.add(this.picture(page(c => { c.fillStyle = '#c9c4da'; c.fillRect(0, 0, 280, 500); c.fillStyle = '#a9a3c2'; c.fillRect(0, 0, 280, 90); for (let i = 0; i < 9; i++) c.fillRect(20, 120 + i * 22, 90 + (i * 53) % 140, 9); c.strokeStyle = '#8b84a8'; c.lineWidth = 12; c.beginPath(); c.arc(140, 400, 38, 0, 4.6); c.stroke(); }), 1.66, 2.98, 0, 1.77, 0.19));
    const fixed = new THREE.Group(); fixed.add(this.picture(page(c => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, 280, 500); c.fillStyle = '#ffc928'; c.fillRect(0, 0, 280, 190); if (this.trade === 'home') { c.fillStyle = '#e5533d'; c.beginPath(); c.moveTo(60, 120); c.lineTo(140, 52); c.lineTo(220, 120); c.fill(); c.fillStyle = '#fff'; c.fillRect(84, 118, 112, 62); }
      else for (const [r, color] of [[78, '#fff'], [58, '#f1e8da'], [44, '#e2762f'], [14, '#4fae5a']] as const) { c.fillStyle = color; c.beginPath(); c.arc(140, 98, r, 0, 7); c.fill(); } c.fillStyle = '#3a2f5c'; c.fillRect(24, 220, 190, 20); c.fillStyle = '#bdb6d6'; c.fillRect(24, 256, 232, 12); c.fillRect(24, 280, 200, 12); c.fillStyle = '#22a565'; c.beginPath(); c.roundRect(24, 330, 232, 74, 37); c.fill(); c.fillStyle = '#fff'; c.font = '800 34px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(this.trade === 'home' ? 'Call now' : 'Book a table', 140, 379, 205); }), 1.66, 2.98, 0, 1.77, 0.2)); this.grow('website', fixed, phone);
    const pin = new THREE.Group(); this.add(join([ball(0.42, '#e8344e', { y: 0.9 }, 3), tinted(new THREE.ConeGeometry(0.37, 0.85, 18).rotateX(Math.PI).translate(0, 0.42, 0).toNonIndexed(), '#e8344e'), ball(0.19, '#ffffff', { y: 0.95, z: 0.3 })]), this.solid, 0, 0, 0, pin); pin.position.set(1.65, 0.95, 0.5); this.grow('local', pin, phone);
    const rating = new THREE.Group(); rating.add(this.picture(sign(500, 130, c => { c.fillStyle = '#fff'; c.beginPath(); c.roundRect(4, 4, 492, 122, 61); c.fill(); for (let i = 0; i < 5; i++) { c.fillStyle = '#ffb81f'; c.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 17 : 39, a = -Math.PI / 2 + k * Math.PI / 5; c.lineTo(76 + i * 87 + Math.cos(a) * r, 67 + Math.sin(a) * r); } c.fill(); } }), 2.3, 0.6, 0, 3.85, 0.1)); this.grow('reviews', rating, phone);
    if (this.trade === 'restaurant') { const ride = new THREE.Group(); this.add(join([scooterShape().scale(1.7, 1.7, 1.7)]), this.solid, 0, 0, 0, ride); ride.position.set(-1.35, 0.05, 1.3); ride.rotation.y = -0.5; this.grow('delivery', ride, phone); }
  }

  private buildRestaurant(place: THREE.Group) {
    this.add(restaurantShape(), this.solid, 0, 0, 0, place); this.snowThings.push(this.add(restaurantSnow(), this.solid, 0, 0, 0, place));
    place.add(this.picture(restaurantSign(), 1.35, 1.35, -1.95, 2.25, 1.55, Math.PI / 4)); this.add(box(0.12, 1.7, 0.12, '#33285a', { x: -1.97, y: 0.06, z: 1.5 }, 0.02), this.solid, 0, 0, 0, place);
    // Steam from the pot, so the kitchen looks busy even in the quiet.
    const puff = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.8 });
    for (let i = 0; i < 4; i++) { const cloud = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 2), puff); cloud.position.set(-0.55 + (i % 2) * 0.16, 2.7 + i * 0.32, -0.55); cloud.scale.setScalar(1 - i * 0.18); place.add(cloud); this.steam.push(cloud); }
    const put = (id: Thing, shape: THREE.BufferGeometry, x = 0, y = 0, z = 0, turn = 0) => { const group = new THREE.Group(); this.add(shape, this.solid, 0, 0, 0, group); group.position.set(x, y, z); group.rotation.y = turn; this.grow(id, group, place); return group; };
    put('phones', bellShape().scale(1.25, 1.25, 1.25), 1.05, 1.78, 0.05); put('crew', passShape(), -2.05, 0, -0.5); put('patio', patioShape());
    const board = put('special', boardShape(), 1.62, 0, 1.6, 0.5), picture = this.picture(boardPicture(), 0.86, 0.98, 0, 0.62, 0.055); picture.rotation.x = -0.14; board.add(picture);
  }
  private buildOffice() {
    const lot = new THREE.Group(); lot.position.set(PLACES.team.at[0], 0, PLACES.team.at[1]); this.scene.add(lot);
    const office = new THREE.Group(), glass = '#cdeaff';
    this.add(join([box(2.9, 1.25, 1.7, '#9be0c5', { y: 0.06, z: -0.5 }, 0.1), box(3.05, 0.16, 1.85, '#2f8f86', { y: 1.28, z: -0.5 }, 0.06), box(1.7, 0.95, 1.5, '#c9f0de', { x: -0.5, y: 1.42, z: -0.55 }, 0.08), box(1.86, 0.18, 1.66, '#2f8f86', { x: -0.5, y: 2.34, z: -0.55 }, 0.06),
      box(0.56, 0.86, 0.08, '#3a2f5c', { x: 0.95, y: 0.06, z: 0.36 }, 0.03), box(0.8, 0.09, 0.42, '#e5533d', { x: 0.95, y: 0.98, z: 0.52 }, 0.03), ...[-1, -0.25].map(x => box(0.56, 0.5, 0.06, glass, { x, y: 0.42, z: 0.35 }, 0.03)), ...[-0.85, -0.15].map(x => box(0.48, 0.44, 0.06, glass, { x, y: 1.66, z: 0.2 }, 0.03)),
      box(3.2, 0.04, 1.3, '#c9c3da', { y: 0.06, z: 1.05 }, 0.02)]), this.solid, 0, 0, 0, office);
    office.add(this.picture(sign(300, 130, c => { c.fillStyle = '#33285a'; c.beginPath(); c.roundRect(4, 4, 292, 122, 30); c.fill(); c.fillStyle = '#ffc928'; c.font = '800 66px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('Office', 150, 88); }), 1.3, 0.56, 0.72, 1.86, 0.32)); this.grow('hq', office, lot);
    // Everyone on the payroll stands outside, so hiring and letting go can be seen from across town.
    const person = (body: string, skin: string, hat: string) => join([tube(0.16, 0.2, 0.42, body, { y: 0.1 }, 12), ball(0.17, skin, { y: 0.66 }), tube(0.17, 0.18, 0.1, hat, { y: 0.72 }, 12)]);
    const stand = (id: Thing, people: [number, number, string, string, string][]) => { const group = new THREE.Group(); for (const [x, z, body, skin, hat] of people) this.add(person(body, skin, hat), this.solid, x, z, 0, group); this.grow(id, group, lot); };
    stand('office', [[0.45, 0.95, '#e5533d', '#c98a5e', '#3a2f5c']]); stand('marketer', [[1.35, 1.1, '#ff6f91', '#ffd9a8', '#8a5a44']]);
    const cooks = this.trade === 'restaurant', body = cooks ? '#ffffff' : '#3d7be0', hat = cooks ? '#ffffff' : '#ffc21a';
    stand('crews1', [[-0.15, 1.35, body, '#ffd9a8', hat], [-0.5, 1.15, body, '#8a5a44', hat]]); stand('crews2', [[-0.95, 1.4, body, '#c98a5e', hat], [-1.25, 1.05, body, '#ffd9a8', hat]]); stand('crews3', [[0.2, 1.7, body, '#8a5a44', hat], [-0.55, 1.75, body, '#ffd9a8', hat]]);
  }

  private buildVans() {
    const van = (body: string, band: string, trim: string) => join([box(1.12, 0.5, 0.56, body, { y: 0.14 }, 0.11), box(0.72, 0.36, 0.53, body, { x: -0.16, y: 0.5 }, 0.12), box(0.34, 0.26, 0.5, '#cdeaff', { x: 0.17, y: 0.55 }, 0.09), box(1.14, 0.1, 0.58, band, { y: 0.32 }, 0.03), box(0.08, 0.11, 0.42, '#fff7d6', { x: 0.55, y: 0.3 }, 0.03), box(0.72, 0.05, 0.08, trim, { x: -0.14, y: 0.9, z: -0.13 }, 0.02), box(0.72, 0.05, 0.08, trim, { x: -0.14, y: 0.9, z: 0.13 }, 0.02),
      ...[[-0.33, 0.27], [0.33, 0.27], [-0.33, -0.27], [0.33, -0.27]].map(([x, z]) => tinted(new THREE.CylinderGeometry(0.145, 0.145, 0.12, 14).rotateX(Math.PI / 2).translate(x, 0.15, z).toNonIndexed(), '#2f2a45'))]);
    this.vanShape = { yours: van('#ffc21a', '#ffffff', '#8a5a44'), rival: van('#8a5cf0', '#5a35b8', '#3c3560'),
      badge: join([box(0.62, 0.3, 0.6, '#e5533d', { x: -0.18, y: 0.5 }, 0.04), box(0.34, 0.07, 0.62, '#ffffff', { x: -0.18, y: 0.62 }, 0.01)]) };
    if (this.trade === 'restaurant') { this.cars = CAR_COLORS.map(carShape); this.scooter = scooterShape().scale(1.25, 1.25, 1.25); return this.parkGuests(); }
    // Two parked outside while you plan.
    this.vans = [0, 1, 2].map(i => this.makeVan('yours', i)); this.park3();
  }
  private makeVan(kind: 'yours' | 'rival', side = 0): Van {
    const mesh = new THREE.Group(); this.add(this.vanShape[kind], this.solid, 0, 0, 0, mesh);
    if (kind === 'yours') { const badge = this.add(this.vanShape.badge, this.solid, 0, 0, 0, mesh); badge.scale.setScalar(this.chosen.trucks ? 1 : 0.0001); badge.visible = Boolean(this.chosen.trucks); (this.extras.trucks ??= []).push(badge); }
    this.scene.add(mesh); return { mesh, path: [], leg: 0, gone: 0, speed: 5.2, wait: 0, side };
  }
  /** A guest in a car, or a scooter with somebody's dinner on it. */
  private makeGuest(x: number, z: number, color: number, scooter = false): Van {
    const mesh = new THREE.Group(); this.add(scooter ? this.scooter! : this.cars[color % this.cars.length], this.solid, 0, 0, 0, mesh); mesh.position.set(x, 0.05, z); this.scene.add(mesh);
    return { mesh, path: [], leg: 0, gone: 0, speed: 6, wait: 0, side: color };
  }
  private parkGuests() { this.guests.forEach(car => this.scene.remove(car.mesh)); this.guests = [-1.1, 1.3].map((x, i) => this.makeGuest(x, PITCH / 2 - 0.42, i)); }
  private park3() { this.vans.forEach((van, i) => { van.path = []; van.job = undefined; van.mesh.position.set([-0.35, 1.1, 2.2, -1.6, 0.35, -1.2, 1.9, -2.75][i], 0.05, [1.75, 1.75, 1.2, 1.9, PITCH / 2 + 0.3][Math.min(i, 4)]); van.mesh.rotation.y = [-1.15, -1.15, -0.4, -1.9][i] ?? 0; }); }

  /* ---- What the player changes ---- */
  private chosen: Partial<Record<Thing, number>> = {};
  setMoves(moves: Partial<Record<Thing, number>>) {
    this.chosen = moves; this.pond.visible = !moves.hq;
    for (const id of Object.keys(this.extras) as Thing[]) for (const object of this.extras[id]!) {
      const to = moves[id] ? (id === 'search' ? 1 : id === 'social' || id === 'mail' ? 0.85 + 0.15 * moves[id]! : 1) : 0.0001;
      const now = this.grown.get(object); if ((now?.to ?? 0.0001) === to) continue;
      object.visible = true; this.grown.set(object, { from: object.scale.x, to, at: this.time });
    }
  }
  setSeason(id: SeasonId) {
    this.season = id; const s = SEASONS[id]; this.scene.background = new THREE.Color(s.sky); this.scene.fog = new THREE.Fog(s.sky, 62, 96);
    this.groundMat.color.set(s.ground); this.lotMat.color.set(s.lot); this.leafMat.color.set(s.leaf); this.pineMat.color.set(s.pine);
    this.sun.color.set(s.sun); this.sun.intensity = s.sunPower; this.fill.color.set(s.fill); this.fill.groundColor.set(s.shade); this.fill.intensity = 1.75;
    this.snowThings.forEach(thing => { thing.visible = s.snow; }); this.flakes.visible = s.snow;
  }
  /** Moves the camera to a building, or back out to the whole town. */
  focus(place: PlaceId | null, sheet = 0.34) {
    this.at = place;
    const wide = this.size.w / this.size.h > 1.05, at = place && PLACES[place];
    this.goTo(at ? { x: at.at[0], z: at.at[1], y: at.look, width: wide ? 19 : 9.8, lift: wide ? 0 : sheet } : { x: 0, z: 0, y: 0, width: wide ? 34 : 17, lift: 0 });
  }
  private goTo(to: Town['view'], took = 0.9) { if (this.still || !this.frame) { this.view = to; this.glide = undefined; } else this.glide = { from: { ...this.view }, to, at: this.time, took }; }

  /* ---- Playing a quarter ---- */
  play(report: Report, onBeat: (beat: Beat) => void) {
    const total: Record<Outcome, number> = { regular: report.regularJobs, new: report.newJobs, missed: report.callsTotal - report.answered, rival: report.answered - report.booked, full: report.turnedAway };
    const all = Object.values(total).reduce((sum, value) => sum + value, 0), step = all / 44, next = random(17), length = 21;
    const kinds = (Object.keys(total) as Outcome[]).flatMap(kind => Array.from({ length: total[kind] < 1 ? 0 : Math.max(1, Math.round(total[kind] / step)) }, () => kind));
    // The first few seconds show one of each, so nothing important hides at the end.
    const mixed = kinds.map(kind => ({ kind, at: next() })).sort((a, b) => a.at - b.at).map(item => item.kind), opening = [...new Set(['new', 'missed', 'rival', 'regular'] as Outcome[])].filter(kind => mixed.includes(kind));
    for (const kind of opening) mixed.splice(mixed.indexOf(kind), 1); mixed.unshift(...opening);
    const wide = this.size.w / this.size.h > 1.05, near = this.houses.filter(house => Math.abs(house.x - house.z) / Math.SQRT2 < (wide ? 13 : 6.6) && Math.abs(house.x + house.z) / Math.SQRT2 < (wide ? 10 : 13)).map(house => ({ house, at: next() + Math.hypot(house.x, house.z) / 22 })).sort((a, b) => a.at - b.at).map(item => item.house);
    this.houses.forEach(house => this.light(house, '#5a7396'));
    if (this.trade === 'home') { const { crew, crews1, crews2, crews3 } = this.chosen, crews = 3 + (crew ? 2 : 0) + Number(Boolean(crews1)) + Number(Boolean(crews2)) + Number(Boolean(crews3));
    while (this.vans.length > crews) { const { mesh } = this.vans.pop()!; this.scene.remove(mesh); this.extras.trucks = this.extras.trucks!.filter(badge => badge.parent !== mesh); }
    while (this.vans.length < crews) this.vans.push(this.makeVan('yours', this.vans.length));
    this.vans.forEach((van, i) => { van.mesh.position.set([0, 1.2, -1.2, 2.2, -2.2, 3.4, -3.4, 4.600][i], 0.05, PITCH / 2); }); } else { this.guests.forEach(car => this.scene.remove(car.mesh)); this.guests = []; }
    this.orders = report.nights ? report.nights.delivered / Math.max(1, report.newJobs) : 0;
    this.run = { queue: mixed.map((kind, i) => ({ kind, at: 0.5 + i / mixed.length * length, house: near[i % near.length] })), waiting: [], total, shown: { regular: 0, new: 0, missed: 0, rival: 0, full: 0 }, tally: { jobs: 0, missed: 0, rival: 0, full: 0, month: 0 }, at: 0, length, seen: new Set(), onBeat };
    this.run.shown = Object.fromEntries((Object.keys(total) as Outcome[]).map(kind => [kind, mixed.filter(item => item === kind).length])) as Record<Outcome, number>;
    this.beat('start');
    if (this.still) this.finish();
  }
  /** The part of new business that is a delivery, so that many scooters go out. */
  private orders = 0;
  /** The walkthrough's first lesson: a few phones ring and one rings out, or a few hungry people go somewhere else. */
  demo() {
    const near = this.houses.filter(house => Math.abs(house.x - house.z) < 8.5 && house.x + house.z > 4 && house.x + house.z < 15).slice(0, 12);
    [0, 5, 9].forEach((pick, i) => { const house = near[pick % near.length]; if (!house) return; const wait = this.still ? 0 : 1; setTimeout(() => { if (this.run || !this.frame) return; this.pop(this.still && i ? (this.trade === 'home' ? 'missed' : 'rival') : this.trade === 'home' ? 'ring' : 'hungry', house, this.still ? 60 : 1.6, true); }, i * 500 * wait);
      if (!this.still) setTimeout(() => { if (this.run || !this.frame) return; this.pop(this.trade === 'restaurant' ? (i ? 'rival' : 'coin') : i === 1 ? 'missed' : 'coin', house, i === 1 ? 3 : 1.4); }, i * 500 + 1500); });
  }
  /** Jumps to the end of the quarter with every home in its final state. */
  finish() {
    const run = this.run; if (!run) return;
    for (const item of [...run.queue, ...run.waiting, ...[...this.vans, ...this.guests].flatMap(van => van.job ? [van.job] : [])]) if (item.kind === 'regular' || item.kind === 'new') this.light(item.house, item.kind === 'new' ? '#ffd23e' : '#ffb14a');
    this.bubbles.forEach(bubble => this.scene.remove(bubble.sprite)); this.bubbles = [];
    this.rivals.forEach(van => this.scene.remove(van.mesh)); this.rivals = []; if (this.trade === 'home') this.park3(); else this.parkGuests();
    run.tally = { jobs: Math.round(run.total.regular + run.total.new), missed: Math.round(run.total.missed), rival: Math.round(run.total.rival), full: Math.round(run.total.full), month: 2 };
    const { onBeat, tally } = run; this.run = undefined; onBeat({ kind: 'end', tally, first: true });
  }
  private beat(kind: Beat['kind']) { const run = this.run!; const first = !run.seen.has(kind); run.seen.add(kind); run.onBeat({ kind, tally: { ...run.tally, jobs: Math.round(run.tally.jobs), missed: Math.round(run.tally.missed), rival: Math.round(run.tally.rival), full: Math.round(run.tally.full) }, first }); }
  private light(house: House, color: string) { this.windows.setColorAt(house.index, new THREE.Color(color)); this.windows.instanceColor!.needsUpdate = true; }
  private pop(icon: Icon, house: House, life: number, shake = false) {
    for (const old of this.bubbles.filter(bubble => bubble.base.x === house.x && bubble.base.z === house.z)) { this.scene.remove(old.sprite); this.bubbles.splice(this.bubbles.indexOf(old), 1); }
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.icons[icon], transparent: true, depthTest: false, toneMapped: false })); sprite.renderOrder = 10; sprite.center.set(0.5, 0.06); this.scene.add(sprite);
    this.bubbles.push({ sprite, born: this.time, life, base: new THREE.Vector3(house.x, 1.75, house.z), pop: 1.35, shake });
  }
  /** The same bubble, over a building instead of a house. */
  private popAt(icon: Icon, x: number, y: number, z: number, life: number) { this.pop(icon, { x, z } as House, life); this.bubbles.at(-1)!.base.y = y; }
  private route(van: Van, to: THREE.Vector3) {
    const from = van.mesh.position, za = roadNear(from.z), zb = to.z, path = [from.clone()];
    if (Math.abs(from.z - za) > 0.05) path.push(new THREE.Vector3(from.x, 0.05, za));
    if (Math.abs(za - zb) > 0.1) { const a = roadNear(to.x), b = Math.abs(a - to.x) < Math.abs(a + PITCH - to.x) ? a : a + PITCH; path.push(new THREE.Vector3(b, 0.05, za), new THREE.Vector3(b, 0.05, zb)); }
    path.push(new THREE.Vector3(to.x, 0.05, zb)); van.path = path; van.leg = 0; van.gone = 0;
  }
  private drive(van: Van, dt: number) {
    if (van.wait > 0) { van.wait -= dt; van.mesh.position.y = 0.05 + Math.abs(Math.sin(van.wait * 18)) * 0.05; return false; }
    if (!van.path.length) return false;
    const a = van.path[van.leg], b = van.path[van.leg + 1]; if (!b) { van.path = []; return true; }
    const long = a.distanceTo(b); van.gone += van.speed * dt;
    if (van.gone >= long || long < 0.01) { van.mesh.position.copy(b); van.leg++; van.gone = 0; return !van.path[van.leg + 1] && (van.path = [], true); }
    van.mesh.position.lerpVectors(a, b, van.gone / long); van.mesh.position.y = 0.05 + Math.sin(this.time * 22 + van.side) * 0.012;
    const want = Math.atan2(-(b.z - a.z), b.x - a.x); let turn = want - van.mesh.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); van.mesh.rotation.y += turn * Math.min(1, dt * 14); return false;
  }
  /** Restaurants work the other way round: people leave home and come to you. */
  private serve(item: { house: House; kind: Outcome }, n: number) {
    const { house, kind } = item, front = PITCH / 2, seat = ((n * 7) % 9 - 4) * 0.62;
    if (kind === 'new' && (n * 0.618) % 1 < this.orders) { const ride = this.makeGuest(-1.8, front, n, true); ride.job = item; this.route(ride, house.door); ride.speed = 8; this.guests.push(ride); return; }
    const car = this.makeGuest(house.door.x, house.door.z, n), rival = kind === 'rival', to = rival ? new THREE.Vector3(-PITCH + seat * 0.5, 0.05, -front) : new THREE.Vector3(seat, 0.05, front);
    car.job = item; car.to = rival ? 'rival' : 'table'; car.wait = 0.45; this.route(car, to); car.speed = Math.max(6, house.door.distanceTo(to) / 1.9); this.guests.push(car);
  }
  private host(dt: number) {
    const run = this.run!;
    this.guests = this.guests.filter(car => {
      if (this.drive(car, dt) && car.job) {
        const { house, kind } = car.job, { x, z } = car.mesh.position;
        if (kind === 'regular' || kind === 'new') { if (car.to) this.popAt('coin', x, 2.3, z - 1.6, 1.1); else this.pop('coin', house, 1.1); this.light(house, kind === 'new' ? '#ffd23e' : '#ffb14a'); run.tally.jobs += run.total[kind] / run.shown[kind]; this.beat('job'); car.leaves = this.time + 0.8; car.job = undefined; }
        else if (kind === 'full' && car.to === 'table') { this.popAt('full', x, 2.3, z - 1.6, 1.5); run.tally.full += run.total.full / run.shown.full; this.beat('full'); car.to = 'rival'; car.wait = 0.5; this.route(car, new THREE.Vector3(-PITCH + 0.4, 0.05, -PITCH / 2)); }
        else { this.light(house, '#a985ff'); if (kind === 'rival') { this.popAt('rival', -PITCH, 2.6, -PITCH, 1.2); run.tally.rival += run.total.rival / run.shown.rival; this.beat('rival'); } car.leaves = this.time + 0.6; car.job = undefined; }
      }
      const gone = car.leaves !== undefined && this.time > car.leaves; if (gone) this.scene.remove(car.mesh); return !gone; });
  }
  private playOn(dt: number) {
    const run = this.run!; run.at += dt;
    const month = Math.min(2, Math.floor(run.at / run.length * 3)); if (month !== run.tally.month) { run.tally.month = month; this.beat('month'); }
    while (run.queue[0] && run.queue[0].at <= run.at) {
      const item = run.queue.shift()!;
      this.pop(item.kind === 'regular' ? 'heart' : this.trade === 'home' ? 'ring' : 'hungry', item.house, item.kind === 'missed' ? 1.5 : this.trade === 'restaurant' ? 1.1 : item.kind === 'regular' || item.kind === 'new' ? 9 : 1.2, item.kind !== 'regular');
      if (this.trade === 'restaurant' && item.kind !== 'missed') this.serve(item, run.queue.length);
      else if (item.kind === 'regular' || item.kind === 'new') run.waiting.push(item);
      else setTimeout(() => { if (this.run !== run) return; const kind = item.kind as 'missed' | 'rival' | 'full'; this.pop(kind, item.house, 1.7); run.tally[kind] += run.total[kind] / run.shown[kind]; this.beat(kind);
        if (kind === 'rival' && this.rivals.length < 4) { const van = this.makeVan('rival'); van.mesh.position.set(item.house.door.x - PITCH * 1.6, 0.05, item.house.door.z); van.speed = 6.5; this.route(van, item.house.door); van.job = { house: item.house, kind }; this.rivals.push(van); } }, (item.kind === 'missed' ? 1100 : 850) / this.speed);
    }
    this.host(dt);
    for (const van of this.vans) {
      if (this.drive(van, dt) && van.job) { const { house, kind } = van.job, job = kind as 'regular' | 'new'; this.pop('coin', house, 1.1); this.light(house, job === 'new' ? '#ffd23e' : '#ffb14a'); run.tally.jobs += run.total[job] / run.shown[job]; this.beat('job'); van.job = undefined; van.wait = 0.32; }
      if (!van.job && van.wait <= 0 && run.waiting.length) {
        const here = van.mesh.position; run.waiting.sort((a, b) => a.house.door.distanceTo(here) - b.house.door.distanceTo(here)); van.job = run.waiting.shift()!; this.route(van, van.job.house.door); van.speed = 5.2 + run.waiting.length * 0.9;
      }
    }
    this.rivals = this.rivals.filter(van => { if (this.drive(van, dt) && van.job) { this.light(van.job.house, '#a985ff'); van.job = undefined; van.wait = 0.4; const out = van.mesh.position.clone(); setTimeout(() => this.route(van, new THREE.Vector3(out.x + 26, 0.05, out.z)), 0); } const gone = !van.job && van.mesh.position.x > 24; if (gone) this.scene.remove(van.mesh); return !gone; });
    if (!run.queue.length && !run.waiting.length && !this.vans.some(van => van.job) && !(this.guests.length && this.trade === 'restaurant') && !this.bubbles.some(bubble => bubble.shake)) { run.ending ??= run.at + 1.1; if (run.at > run.ending) this.finish(); }
  }

  /* ---- Every frame ---- */
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas; if (!w || !h) return; this.size = { w, h };
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    // Phones resize the page whenever their address bar slides away, so stay wherever the player was looking.
    this.focus(this.at); if (this.glide) { this.view = this.glide.to; this.glide = undefined; }
  }
  private aim() {
    const { x, y, z, width, lift } = this.view, { w, h } = this.size, tall = width * h / w, distance = tall / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const drift = this.still ? 0 : Math.sin(this.time * 0.22) * 0.012, yaw = Math.PI / 4 + drift, pitch = 0.74;
    this.camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * distance, y + Math.sin(pitch) * distance, z + Math.cos(yaw) * Math.cos(pitch) * distance); this.camera.lookAt(x, y, z);
    // A sheet covers the bottom of the picture, so the subject moves up into what is left.
    if (lift) this.camera.setViewOffset(w, h, 0, h * lift / 2, w, h); else this.camera.clearViewOffset();
    const fog = this.scene.fog as THREE.Fog; fog.near = distance + 14; fog.far = distance + 46; this.camera.far = distance + 90; this.camera.near = Math.max(1, distance - 45); this.camera.updateProjectionMatrix();
    this.sun.target.position.set(x, 0, z); this.sun.position.set(x - 9, 24, z + 13);
  }
  private tick() {
    this.frame = requestAnimationFrame(this.tick);
    const took = this.clock.getDelta(), dt = Math.min(0.05, took) * (this.run ? this.speed : 1);
    // A slow phone gets a softer picture, then no shadows, before it gets a jerky one.
    if (took < 0.5 && !this.still) this.slow = Math.max(0, this.slow + (took > 0.03 ? 1 : -2));
    if (this.slow > 45) { this.slow = 0; if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.5); this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(this.size.w, this.size.h, false); } else this.sun.castShadow = false; }
    this.time += dt;
    if (this.glide) { const t = Math.min(1, (this.time - this.glide.at) / this.glide.took), k = ease(t), { from, to } = this.glide; this.view = Object.fromEntries((Object.keys(to) as (keyof Town['view'])[]).map(key => [key, from[key] + (to[key] - from[key]) * k])) as Town['view']; if (t >= 1) this.glide = undefined; }
    for (const [object, change] of this.grown) { const t = this.still ? 1 : Math.min(1, (this.time - change.at) / (change.to > change.from ? 0.55 : 0.2)); object.scale.setScalar(Math.max(0.0001, change.from + (change.to - change.from) * (change.to > change.from ? spring(t) : t))); if (t >= 1 && change.to < 0.01) object.visible = false; }
    if (!this.still) {
      this.spinners.forEach(item => { item.rotation.y += dt * 0.7; }); this.steam.forEach((cloud, i) => { const t = (this.time * 0.32 + i / 4) % 1; cloud.position.y = 2.62 + t * 1.5; cloud.scale.setScalar(Math.sin(t * Math.PI) * (1.05 - t * 0.35) + 0.001); }); const blimp = this.extras.social?.[0]; if (blimp) { blimp.position.y = 4.7 + Math.sin(this.time * 1.1) * 0.16; blimp.rotation.y = Math.sin(this.time * 0.3) * 0.5; }
      if (this.flakes.visible) { const at = this.flakes.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < at.count; i++) { let y = at.getY(i) - dt * (0.9 + (i % 7) * 0.12); if (y < 0) y += 13; at.setY(i, y); at.setX(i, at.getX(i) + Math.sin(this.time + i) * dt * 0.18); } at.needsUpdate = true; }
    }
    if (this.run) this.playOn(dt);
    this.bubbles = this.bubbles.filter(bubble => { const age = this.time - bubble.born; if (age > bubble.life) { this.scene.remove(bubble.sprite); bubble.sprite.material.dispose(); return false; }
      const zoom = this.size.w / this.size.h > 1.05 ? 1.25 : 1, size = bubble.pop * zoom * spring(Math.min(1, age / 0.3)) * Math.min(1, (bubble.life - age) / 0.18); bubble.sprite.scale.set(size, size, 1); bubble.sprite.position.copy(bubble.base); bubble.sprite.position.y += Math.abs(Math.sin(age * 4)) * 0.08;
      bubble.sprite.material.rotation = bubble.shake ? Math.sin(age * 34) * 0.16 * (age % 0.9 < 0.5 ? 1 : 0) : 0; return true; });
    // With motion turned off the picture rarely changes, so it is drawn a few times a second.
    if (this.still && this.time - this.drawn < 0.2) return;
    this.drawn = this.time;
    // Shadows are half the drawing, and nothing here moves fast enough to need a new one every frame.
    this.renderer.shadowMap.needsUpdate = this.still || (this.odd = !this.odd);
    this.aim(); this.renderer.render(this.scene, this.camera);
    if (this.onFrame) { const point = new THREE.Vector3(); this.onFrame(Object.fromEntries((Object.keys(PLACES) as PlaceId[]).map(id => { const { at } = PLACES[id]; point.set(at[0], { shop: 3.6, ads: 4.1, post: 3.4, online: 4.2, team: 3.4 }[id], at[1]).project(this.camera); return [id, { x: (point.x + 1) / 2 * this.size.w, y: (1 - point.y) / 2 * this.size.h }]; })) as Record<PlaceId, { x: number; y: number }>); }
  }
  dispose() { cancelAnimationFrame(this.frame); this.frame = 0; this.run = undefined; this.scene.traverse(item => { const mesh = item as THREE.Mesh; mesh.geometry?.dispose?.(); }); this.renderer.dispose(); }
}

function tinted(geometry: THREE.BufferGeometry, color: string) {
  const { r, g, b } = new THREE.Color(color), count = geometry.attributes.position.count, colors = new Float32Array(count * 3); for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geometry.deleteAttribute('uv'); return geometry;
}
const paintDish = () => tinted(new THREE.SphereGeometry(0.42, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2.3).rotateX(1.95).translate(0, 0.98, -0.12).toNonIndexed(), '#ffffff');
