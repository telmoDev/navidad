import * as THREE from 'three';

/* ---------- deterministic random so every visit looks the same ---------- */

let seed = 20241225;
export function rand() {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/* ---------- pixel textures ---------- */

export type Swatch = string | readonly string[];

function hexRgb(hex: string): [number, number, number] {
	const n = parseInt(hex.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** A small pixel grid that becomes a crisp, slightly noisy texture. */
export class Grid {
	readonly cells: (Swatch | null)[];

	constructor(
		readonly w: number,
		readonly h: number,
		fill: Swatch | null = null,
		readonly jitter = 0.07,
	) {
		this.cells = new Array(w * h).fill(fill);
	}

	set(x: number, y: number, c: Swatch | null) {
		if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y * this.w + x] = c;
		return this;
	}

	rect(x: number, y: number, w: number, h: number, c: Swatch | null) {
		for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c);
		return this;
	}

	rows(lines: string[], pal: Record<string, Swatch | null>) {
		lines.forEach((line, y) => [...line].forEach((ch, x) => ch in pal && this.set(x, y, pal[ch])));
		return this;
	}

	mirrored() {
		const g = new Grid(this.w, this.h, null, this.jitter);
		for (let y = 0; y < this.h; y++)
			for (let x = 0; x < this.w; x++) g.cells[y * this.w + x] = this.cells[y * this.w + (this.w - 1 - x)];
		return g;
	}

	material() {
		const canvas = document.createElement('canvas');
		canvas.width = this.w;
		canvas.height = this.h;
		const ctx = canvas.getContext('2d')!;
		let holes = false;
		this.cells.forEach((sw, i) => {
			if (!sw) {
				holes = true;
				return;
			}
			const hex = typeof sw === 'string' ? sw : sw[Math.floor(rand() * sw.length)];
			const k = 1 + (rand() - 0.5) * this.jitter * 2;
			const [r, g, b] = hexRgb(hex).map((v) => Math.max(0, Math.min(255, Math.round(v * k))));
			ctx.fillStyle = `rgb(${r},${g},${b})`;
			ctx.fillRect(i % this.w, Math.floor(i / this.w), 1, 1);
		});
		const map = new THREE.CanvasTexture(canvas);
		map.magFilter = THREE.NearestFilter;
		map.minFilter = THREE.NearestFilter;
		map.generateMipmaps = false;
		map.colorSpace = THREE.SRGBColorSpace;
		return new THREE.MeshLambertMaterial({ map, alphaTest: holes ? 0.5 : 0 });
	}
}

export const solid = (c: Swatch, jitter = 0.07, n = 8) => new Grid(n, n, c, jitter);

const unitBox = new THREE.BoxGeometry(1, 1, 1);

/** Box mesh; pass one material or six in three.js face order (px, nx, py, ny, pz, nz). */
export function block(w: number, h: number, d: number, material: THREE.Material | THREE.Material[]) {
	const mesh = new THREE.Mesh(unitBox, material);
	mesh.scale.set(w, h, d);
	return mesh;
}

/* ---------- palette ---------- */

const HAIR = ['#22150e', '#2c1b12', '#38231a', '#2a1911'];
const SKIN = '#e0aa82';
const SKIN_SH = '#c9916b';
const FRAME = '#111111';
const EYE = '#3f6fc4';
const LENS = '#aac8ea';
const BEARD = ['#1f130d', '#2a1a12', '#26170f'];
const BROW = '#1b110b';
const MOUTH = '#6e3427';
const JACKET = ['#66804b', '#6b8650', '#617b47'];
const JACKET_SH = '#4f6738';
const BUTTON = '#d6b25a';
const SWEATER = ['#b8202c', '#c22633', '#ab1c28'];
const SWEATER_RIB = ['#8f1620', '#991a24'];
const TAN = ['#d9a866', '#cf9c5a'];
const PANTS = ['#1b2232', '#1f2738', '#192030'];
const SHOE = '#3a2920';
export const RED = ['#c8202f', '#d42a37', '#bb1c2a'];
export const WHITE = ['#f4f1ea', '#ebe7df', '#fbf9f4'];
export const SNOW = ['#f4f7fb', '#e8eef6', '#dde6f1'];
const DIRT = ['#6b4a2f', '#5c3f27', '#7a5636'];
const WOOD = ['#6a4527', '#5b3b21', '#77502e'];
const PINE = ['#1f6b3f', '#237a48', '#1a5c36'];

/* ---------- the character ---------- */

const HEAD_PAL = { H: HAIR, S: SKIN, s: SKIN_SH, K: FRAME, E: EYE, W: LENS, B: BEARD, b: BROW, M: MOUTH };

const HEAD_FRONT = [
	'HHHHHHHHHHHHHHHH',
	'HHHHHHHHHHHHHHHH',
	'HHHHHHHHHHHHHHHH',
	'HHSSSHSSSSSHSSHH',
	'HSSSSSSSSSSSSSSH',
	'HSbbbbSSSSbbbbSH',
	'KKKKKKKSSKKKKKKK',
	'SKWEEWKKKKWEEWKS',
	'SKWEEWKSSKWEEWKS',
	'SKKKKKKSSKKKKKKS',
	'HSSSSSSssSSSSSSH',
	'BSSSSSssssSSSSSB',
	'BBSBBBBBBBBBBSBB',
	'BBBBBMMMMMMBBBBB',
	'BBBBBBBBBBBBBBBB',
	'sBBBBBBBBBBBBBBs',
];

// Front of the face on the left columns.
const HEAD_SIDE = [
	'HHHHHHHHHHHHHHHH',
	'HHHHHHHHHHHHHHHH',
	'HHHHHHHHHHHHHHHH',
	'SSHHHHHHHHHHHHHH',
	'SSSHHHHHHHHHHHHH',
	'SSSSHHHHHHHHHHHH',
	'KKKKKKKKKHHHHHHH',
	'SSSSSSSsKHHHHHHH',
	'SSSSSssssHHHHHHH',
	'SSSSSSsssHHHHHHH',
	'BSSSSSSSSHHHHHHH',
	'BBSSSSSSHHHHHHHH',
	'BBBBSSSHHHHHHHHH',
	'BBBBBBSHHHHHHHHH',
	'BBBBBBBSSHHHHHHH',
	'BBBBBBBSSSHHHHHH',
];

type CharMats = ReturnType<typeof makeCharacterMaterials>;
let charMats: CharMats | null = null;

function makeCharacterMaterials() {
	const headFront = new Grid(16, 16).rows(HEAD_FRONT, HEAD_PAL);
	const headSide = new Grid(16, 16).rows(HEAD_SIDE, HEAD_PAL);
	const headBack = new Grid(16, 16, HAIR, 0.12).rect(5, 15, 6, 1, SKIN);
	const hairTop = new Grid(16, 16, HAIR, 0.12);
	const headBottom = new Grid(16, 16, BEARD);

	// Open green jacket over a red Christmas sweater with a reindeer and a checker band.
	const bodyFront = new Grid(16, 24, JACKET)
		.rect(4, 0, 8, 24, SWEATER)
		.rect(6, 0, 4, 1, SKIN)
		.rows(
			[
				'',
				'',
				'',
				'',
				'     T    T',
				'     TT  TT',
				'      TTTT',
				'      TTTT',
				'      TETE',
				'      TTTT',
				'       TT',
				'       NN',
			],
			{ T: TAN, E: '#3a2418', N: '#3a2418' },
		)
		.rect(4, 3, 8, 1, WHITE)
		.rect(4, 13, 8, 1, WHITE)
		.rect(4, 18, 8, 1, WHITE)
		.rect(4, 22, 8, 2, SWEATER_RIB);
	for (let y = 14; y < 18; y++) for (let x = 4; x < 12; x++) if ((x + y) % 2) bodyFront.set(x, y, WHITE);
	bodyFront
		.rect(4, 0, 1, 24, JACKET_SH)
		.rect(11, 0, 1, 24, JACKET_SH)
		.rect(3, 4, 1, 6, JACKET_SH)
		.rect(2, 15, 1, 1, BUTTON)
		.rect(2, 19, 1, 1, BUTTON)
		.rect(0, 23, 4, 1, JACKET_SH)
		.rect(12, 23, 4, 1, JACKET_SH);
	const bodyBack = new Grid(16, 24, JACKET).rect(8, 12, 1, 12, JACKET_SH).rect(0, 23, 16, 1, JACKET_SH);
	const bodySide = new Grid(8, 24, JACKET).rect(0, 23, 8, 1, JACKET_SH);
	const bodyTop = new Grid(16, 8, JACKET).rect(4, 0, 8, 8, SWEATER);
	const bodyBottom = new Grid(16, 8, PANTS);

	const armSide = new Grid(8, 24, JACKET)
		.rect(0, 11, 8, 2, WHITE)
		.rect(0, 14, 8, 4, SWEATER)
		.rect(0, 15, 8, 1, WHITE)
		.rect(0, 18, 8, 6, SKIN)
		.rect(0, 23, 8, 1, SKIN_SH);
	const legSide = new Grid(8, 24, PANTS).rect(0, 17, 8, 3, WHITE).rect(0, 20, 8, 4, SHOE);

	const m = (g: Grid) => g.material();
	const arm = m(armSide);
	const leg = m(legSide);
	return {
		head: [m(headSide), m(headSide.mirrored()), m(hairTop), m(headBottom), m(headFront), m(headBack)],
		body: [m(bodySide), m(bodySide), m(bodyTop), m(bodyBottom), m(bodyFront), m(bodyBack)],
		arm: [arm, arm, m(solid(JACKET)), m(solid(SKIN)), arm, arm],
		leg: [leg, leg, m(solid(PANTS)), m(solid(SHOE)), leg, leg],
		hair: HAIR.map((c) => m(solid(c, 0.1, 4))),
	};
}

/** World units per character pixel: the character is 32 px tall. */
export const PX = 0.07;

export interface Character {
	/** World-space handle (unscaled): move/rotate the whole character here. */
	root: THREE.Group;
	body: THREE.Group;
	head: THREE.Group;
	armL: THREE.Group;
	armR: THREE.Group;
	legL: THREE.Group;
	legR: THREE.Group;
}

function addCurls(head: THREE.Group, mats: THREE.Material[]) {
	const place = (x: number, y: number, z: number, top = false) => {
		const curl = new THREE.Mesh(unitBox, mats[Math.floor(rand() * mats.length)]);
		curl.scale.setScalar(1.3 + rand() * 0.9);
		curl.position.set(x, y, z);
		curl.rotation.set((rand() - 0.5) * 0.4, (rand() - 0.5) * 0.4, (rand() - 0.5) * 0.4);
		curl.userData.topCurl = top;
		head.add(curl);
	};
	for (let i = 0; i < 28; i++) place((rand() - 0.5) * 8.4, 8.2 + rand() * 0.7, (rand() - 0.5) * 8.4, true);
	for (let i = 0; i < 12; i++) place((i % 2 ? 1 : -1) * (4.1 + rand() * 0.3), 4.5 + rand() * 3.8, -4 + rand() * 6);
	for (let i = 0; i < 12; i++) place((rand() - 0.5) * 8.4, 2 + rand() * 6.3, -4.2 - rand() * 0.3);
	for (let i = 0; i < 6; i++) place(-3.5 + rand() * 7, 7.7 + rand() * 0.7, 4.1 + rand() * 0.3);
}

/** Blocky version of Telmo: curly hair, glasses, beard, green jacket. Faces +z. */
export function createCharacter({ scarf = true } = {}): Character {
	charMats ??= makeCharacterMaterials();
	const m = charMats;

	const root = new THREE.Group();
	const rig = new THREE.Group();
	rig.scale.setScalar(PX);
	root.add(rig);

	const limb = (mat: THREE.Material[], x: number, y: number, parent: THREE.Object3D) => {
		const pivot = new THREE.Group();
		pivot.position.set(x, y, 0);
		const mesh = block(4, 12, 4, mat);
		mesh.position.y = -6;
		pivot.add(mesh);
		parent.add(pivot);
		return pivot;
	};

	const legR = limb(m.leg, -2, 12, rig);
	const legL = limb(m.leg, 2, 12, rig);

	const body = new THREE.Group();
	body.position.y = 12;
	rig.add(body);
	const torso = block(8, 12, 4, m.body);
	torso.position.y = 6;
	body.add(torso);

	const armR = limb(m.arm, -6, 12, body);
	const armL = limb(m.arm, 6, 12, body);

	const head = new THREE.Group();
	head.position.y = 12;
	body.add(head);
	const skull = block(8, 8, 8, m.head);
	skull.position.y = 4;
	head.add(skull);
	addCurls(head, m.hair);

	const c = { root, body, head, armL, armR, legL, legR };
	if (scarf) wearScarf(c);
	return c;
}

/* ---------- accessories (character pixel units) ---------- */

let accMats: { red: THREE.Material; white: THREE.Material; antler: THREE.Material; scarf: THREE.Material } | null =
	null;
function accessories() {
	accMats ??= {
		red: solid(RED).material(),
		white: solid(WHITE, 0.05).material(),
		antler: solid(['#7a5232', '#6b4529', '#85603d']).material(),
		scarf: new Grid(8, 8, RED).rect(0, 2, 8, 1, WHITE).rect(0, 5, 8, 1, WHITE).material(),
	};
	return accMats;
}

/** Floppy Santa hat; base sits at y = 0 and is sized for an 8 px wide head. */
export function santaHat() {
	const { red, white } = accessories();
	const hat = new THREE.Group();
	const brim = block(9.6, 2, 9.6, white);
	brim.position.y = 0.6;
	hat.add(brim);
	const segs: [number, number, number, number][] = [
		[8, 2.2, 2.2, 0],
		[6.6, 2, 4.2, 0.5],
		[5.2, 1.9, 5.9, 1.4],
		[3.8, 1.8, 7.2, 2.7],
		[2.6, 1.6, 7.9, 4.1],
	];
	for (const [w, h, y, x] of segs) {
		const seg = block(w, h, w, red);
		seg.position.set(x, y, 0);
		hat.add(seg);
	}
	const pom = block(2.6, 2.6, 2.6, white);
	pom.position.set(5.8, 7.2, 0);
	hat.add(pom);
	return hat;
}

export function wearSantaHat(c: Character) {
	c.head.children.forEach((o) => o.userData.topCurl && (o.visible = false));
	const hat = santaHat();
	hat.position.y = 7.8;
	c.head.add(hat);
	return hat;
}

export function wearAntlers(c: Character) {
	const { antler } = accessories();
	for (const side of [-1, 1]) {
		const parts: [number, number, number, number, number][] = [
			[1, 4.5, 2.8, 10.2, 0],
			[3, 1, 4, 12, 0],
			[1, 2.4, 5, 13.2, 0],
			[1, 2.2, 2.8, 13.4, 0],
		];
		for (const [w, h, x, y, z] of parts) {
			const p = block(w, h, 1, antler);
			p.position.set(side * x, y, z);
			c.head.add(p);
		}
	}
}

export function wearRedNose(c: Character) {
	const nose = block(1.8, 1.6, 1.2, new THREE.MeshBasicMaterial({ color: '#ff2b2b' }));
	nose.position.set(0, 2.9, 4.5);
	c.head.add(nose);
	const glow = glowSprite('#ff4a3a', 9);
	glow.position.copy(nose.position);
	glow.position.z += 0.8;
	c.head.add(glow);
	return glow;
}

export function wearScarf(c: Character) {
	const { scarf } = accessories();
	const wrap = block(9, 2.2, 5, scarf);
	wrap.position.y = 11.3;
	c.body.add(wrap);
	const tail = block(2.4, 6, 1, scarf);
	tail.position.set(2.2, 7.4, 2.6);
	tail.rotation.z = 0.12;
	c.body.add(tail);
}

/* ---------- props (world units) ---------- */

let glowTex: THREE.Texture | null = null;
export function glowSprite(color: THREE.ColorRepresentation, scale: number, opacity = 1) {
	if (!glowTex) {
		const c = document.createElement('canvas');
		c.width = c.height = 64;
		const ctx = c.getContext('2d')!;
		const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
		g.addColorStop(0, 'rgba(255,255,255,1)');
		g.addColorStop(0.3, 'rgba(255,255,255,0.35)');
		g.addColorStop(1, 'rgba(255,255,255,0)');
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, 64, 64);
		glowTex = new THREE.CanvasTexture(c);
	}
	const sprite = new THREE.Sprite(
		new THREE.SpriteMaterial({
			map: glowTex,
			color,
			opacity,
			transparent: true,
			depthWrite: false,
			blending: THREE.AdditiveBlending,
		}),
	);
	sprite.scale.setScalar(scale * PX);
	return sprite;
}

let shadowTex: THREE.Texture | null = null;
export function blobShadow(radius: number) {
	if (!shadowTex) {
		const c = document.createElement('canvas');
		c.width = c.height = 64;
		const ctx = c.getContext('2d')!;
		const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
		g.addColorStop(0, 'rgba(10,20,40,0.45)');
		g.addColorStop(1, 'rgba(10,20,40,0)');
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, 64, 64);
		shadowTex = new THREE.CanvasTexture(c);
	}
	const mesh = new THREE.Mesh(
		new THREE.PlaneGeometry(radius * 2, radius * 2),
		new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
	);
	mesh.rotation.x = -Math.PI / 2;
	mesh.position.y = 0.01;
	return mesh;
}

/** Snowy diorama base; its top surface is at y = 0. */
export function platform(w = 5.4, d = 3, h = 0.65) {
	const D = 6; // texture pixels per world unit
	const side = (len: number) => {
		const g = new Grid(Math.round(len * D), Math.round(h * D), DIRT, 0.12);
		g.rect(0, 0, g.w, 1, SNOW);
		for (let x = 0; x < g.w; x++) if (rand() < 0.45) g.set(x, 1, SNOW);
		for (let i = 0; i < g.w / 3; i++) g.set(Math.floor(rand() * g.w), 2 + Math.floor(rand() * (g.h - 2)), '#8b8b8b');
		return g.material();
	};
	const top = new Grid(Math.round(w * D), Math.round(d * D), SNOW, 0.05).material();
	const sd = side(d);
	const sw = side(w);
	const base = block(w, h, d, [sd, sd, top, solid(DIRT).material(), sw, sw]);
	base.position.y = -h / 2;
	const group = new THREE.Group();
	group.add(base);
	// A few snow lumps on top.
	const snowMat = solid(SNOW, 0.04).material();
	for (let i = 0; i < 7; i++) {
		const s = 0.15 + rand() * 0.25;
		const lump = block(s * 1.6, s * 0.6, s, snowMat);
		const edge = rand() < 0.5 ? -1 : 1;
		lump.position.set((rand() - 0.5) * w * 0.9, s * 0.3, edge * (d / 2 - 0.25 - rand() * 0.3));
		group.add(lump);
	}
	// String of lights draped along the front edge.
	const wire: THREE.Vector3[] = [];
	const swags = Math.round(w / 0.9);
	for (let i = 0; i <= swags * 8; i++) {
		const k = i / (swags * 8);
		const x = -w / 2 + 0.1 + k * (w - 0.2);
		const sag = Math.sin(((k * swags) % 1) * Math.PI) * 0.16;
		wire.push(new THREE.Vector3(x, -0.12 - sag, d / 2 + 0.02));
		if (i % 4 === 2) {
			const bulb = block(0.08, 0.11, 0.05, new THREE.MeshBasicMaterial({ color: BULBS[((i / 4) | 0) % BULBS.length] }));
			bulb.position.set(x, -0.2 - sag, d / 2 + 0.04);
			group.add(bulb);
		}
	}
	group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: '#173a26' })));
	return group;
}

export const BULBS = ['#ff3b4e', '#ffd25e', '#4fa3ff', '#4fe08a', '#ff8ad8'];

export function candyCane() {
	const group = new THREE.Group();
	const red = solid(RED).material();
	const white = solid(WHITE, 0.04).material();
	for (let i = 0; i < 7; i++) {
		const seg = block(0.1, 0.12, 0.1, i % 2 ? white : red);
		seg.position.y = 0.06 + i * 0.12;
		group.add(seg);
	}
	const hook: [number, number][] = [
		[0.06, 0.92],
		[0.16, 0.96],
		[0.25, 0.9],
		[0.27, 0.8],
	];
	hook.forEach(([x, y], i) => {
		const seg = block(0.1, 0.1, 0.1, i % 2 ? red : white);
		seg.position.set(x, y, 0);
		group.add(seg);
	});
	return group;
}

const GIFT_COLORS: [Swatch, Swatch][] = [
	[RED, ['#f2d27a', '#e8c262']],
	[['#2f7fd1', '#2a72bd'], WHITE],
	[['#2c8a52', '#25784a'], RED],
	[['#f2d27a', '#e8c262'], RED],
	[['#b44fbf', '#a043ab'], WHITE],
];

export function gift(size: number, variant = 0) {
	const [paper, ribbon] = GIFT_COLORS[variant % GIFT_COLORS.length];
	const sideMat = new Grid(8, 8, paper).rect(3, 0, 2, 8, ribbon).material();
	const topMat = new Grid(8, 8, paper).rect(3, 0, 2, 8, ribbon).rect(0, 3, 8, 2, ribbon).material();
	const group = new THREE.Group();
	const box = block(size, size * 0.85, size, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
	box.position.y = (size * 0.85) / 2;
	group.add(box);
	const bowMat = solid(ribbon).material();
	for (const s of [-1, 1]) {
		const loop = block(size * 0.28, size * 0.18, size * 0.14, bowMat);
		loop.position.set(s * size * 0.14, size * 0.85 + size * 0.08, 0);
		loop.rotation.z = s * 0.4;
		group.add(loop);
	}
	group.userData.height = size * 0.85;
	return group;
}

export function miniTree() {
	const group = new THREE.Group();
	const trunk = block(0.3, 0.4, 0.3, solid(WOOD).material());
	trunk.position.y = 0.2;
	group.add(trunk);
	const pine = solid(PINE, 0.1).material();
	const layers: [number, number, number][] = [
		[1.5, 0.55, 0.65],
		[1.15, 0.5, 1.15],
		[0.8, 0.45, 1.6],
		[0.45, 0.4, 1.98],
	];
	for (const [s, h, y] of layers) {
		const l = block(s, h, s, pine);
		l.position.y = y;
		group.add(l);
	}
	const star = block(0.24, 0.24, 0.08, new THREE.MeshBasicMaterial({ color: '#ffd76a' }));
	star.position.y = 2.36;
	star.rotation.z = Math.PI / 4;
	group.add(star);
	const glow = glowSprite('#ffcf6a', 14);
	glow.position.y = 2.36;
	group.add(glow);
	return group;
}

export function mug() {
	const group = new THREE.Group();
	const mugMat = new Grid(8, 8, RED).rect(0, 3, 8, 2, WHITE).material();
	const cup = block(0.26, 0.3, 0.26, mugMat);
	cup.position.y = 0.15;
	const cocoa = block(0.22, 0.02, 0.22, solid('#5a3220').material());
	cocoa.position.y = 0.3;
	const handle = block(0.06, 0.16, 0.06, solid(RED).material());
	handle.position.set(0.16, 0.15, 0);
	group.add(cup, cocoa, handle);
	return group;
}

export function logSeat() {
	const bark = solid(WOOD, 0.14).material();
	const rings = new Grid(8, 8, '#c49a66').rect(1, 1, 6, 6, '#b3895a').rect(3, 3, 2, 2, '#a07a4e').material();
	return block(1.4, 0.45, 0.6, [rings, rings, bark, bark, bark, bark]);
}

export function snowman() {
	const group = new THREE.Group();
	const snow = solid(SNOW, 0.05).material();
	const coal = new THREE.MeshLambertMaterial({ color: '#1a1a1a' });
	const add = (parent: THREE.Object3D, m: THREE.Mesh, x: number, y: number, z: number) => {
		m.position.set(x, y, z);
		parent.add(m);
		return m;
	};
	add(group, block(1.5, 1.4, 1.5, snow), 0, 0.7, 0);
	add(group, block(1.1, 1.0, 1.1, snow), 0, 1.9, 0);
	for (const y of [1.65, 1.95, 2.2]) add(group, block(0.1, 0.1, 0.05, coal), 0, y, 0.56);

	const head = new THREE.Group();
	head.position.y = 2.4;
	group.add(head);
	add(head, block(0.9, 0.85, 0.9, snow), 0, 0.425, 0);
	// Same glasses as the real one.
	const frame = new THREE.MeshLambertMaterial({ color: '#111111' });
	const lens = new THREE.MeshLambertMaterial({ color: '#aac8ea' });
	for (const s of [-1, 1]) {
		add(head, block(0.3, 0.26, 0.04, frame), s * 0.2, 0.55, 0.46);
		add(head, block(0.2, 0.16, 0.05, lens), s * 0.2, 0.55, 0.47);
		add(head, block(0.08, 0.08, 0.06, coal), s * 0.2, 0.55, 0.48);
	}
	add(head, block(0.12, 0.05, 0.05, frame), 0, 0.58, 0.46);
	add(head, block(0.1, 0.1, 0.42, solid(['#ff8a2a', '#f07a1e']).material()), 0, 0.38, 0.62);
	for (let i = 0; i < 5; i++) add(head, block(0.06, 0.06, 0.04, coal), (i - 2) * 0.1, 0.2 + Math.abs(i - 2) * 0.03, 0.46);
	const hat = santaHat();
	hat.scale.setScalar(0.9 / 8);
	hat.position.y = 0.82;
	head.add(hat);

	add(group, block(1.16, 0.18, 1.16, accessories().scarf), 0, 2.42, 0);

	const stick = solid(WOOD, 0.15).material();
	const arm = (side: number) => {
		const pivot = new THREE.Group();
		pivot.position.set(side * 0.55, 2.1, 0);
		add(pivot, block(0.08, 0.8, 0.08, stick), 0, 0.4, 0);
		add(pivot, block(0.06, 0.25, 0.06, stick), side * -0.08, 0.7, 0).rotation.z = side * 0.6;
		pivot.rotation.z = side * -0.9;
		group.add(pivot);
		return pivot;
	};
	const armL = arm(-1);
	const armR = arm(1);
	return { group, head, armL, armR };
}
