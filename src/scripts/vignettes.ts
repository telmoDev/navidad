import * as THREE from 'three';
import {
	PX,
	blobShadow,
	candyCane,
	createCharacter,
	gift,
	glowSprite,
	logSeat,
	miniTree,
	mug,
	platform,
	snowman,
	wearAntlers,
	wearRedNose,
	wearSantaHat,
	type Character,
} from './voxel';

export interface Vignette {
	/** Content laid out on a platform whose top is y = 0, roughly 6 wide and 4.6 tall. */
	content: THREE.Group;
	update(t: number): void;
}

function shadowAt(r: number, x: number, y: number, z: number) {
	const s = blobShadow(r);
	s.position.set(x, y, z);
	return s;
}

const BULB_COLORS = ['#ff3b4e', '#ffd25e', '#4fa3ff', '#4fe08a', '#ff8ad8'];

function withCharacter(content: THREE.Group, x: number, z: number, ry = 0) {
	const c = createCharacter();
	c.root.position.set(x, 0, z);
	c.root.rotation.y = ry;
	content.add(c.root);
	const shadow = blobShadow(0.75);
	shadow.position.set(x, 0.01, z);
	content.add(shadow);
	return c;
}

function walk(c: Character, t: number, amount = 0.5) {
	const s = Math.sin(t);
	c.legL.rotation.x = s * amount;
	c.legR.rotation.x = -s * amount;
}

const pulse = (x: number) => Math.max(0, Math.sin(Math.min(Math.max(x, 0), 1) * Math.PI));

/** Telmo tangled in Christmas lights next to a tiny tree. */
function tangled(): Vignette {
	const content = new THREE.Group();
	content.add(platform());

	const tree = miniTree();
	tree.position.set(1.7, 0, -0.3);
	content.add(tree, shadowAt(1, 1.7, 0.01, -0.3));

	const c = withCharacter(content, -0.6, 0.25, 0.35);
	wearSantaHat(c);
	c.armL.rotation.z = 0.06;
	c.armR.rotation.z = -0.06;

	// A coil of wire and bulbs wrapped around him, ending at the tree.
	const coil = new THREE.Group();
	c.root.add(coil);
	const points: THREE.Vector3[] = [];
	const bulbs: { mesh: THREE.Mesh; base: THREE.Color; phase: number }[] = [];
	const turns = 3.2;
	for (let i = 0; i <= 90; i++) {
		const k = i / 90;
		const a = k * turns * Math.PI * 2;
		const p = new THREE.Vector3(Math.cos(a) * 0.62, 0.35 + k * 1.45, Math.sin(a) * 0.42);
		points.push(p);
		if (i % 4 === 2) {
			const base = new THREE.Color(BULB_COLORS[bulbs.length % BULB_COLORS.length]);
			const mesh = new THREE.Mesh(
				new THREE.BoxGeometry(0.1, 0.14, 0.1),
				new THREE.MeshBasicMaterial({ color: base.clone() }),
			);
			mesh.position.copy(p);
			mesh.rotation.z = Math.sin(a) * 0.5;
			coil.add(mesh);
			bulbs.push({ mesh, base, phase: bulbs.length * 1.7 });
		}
	}
	// Drooping cable to the tree, in the character's local frame.
	const end = points[points.length - 1];
	const treeLocal = new THREE.Vector3(2.0, 1.3, -0.9);
	for (let i = 1; i <= 20; i++) {
		const k = i / 20;
		const p = end.clone().lerp(treeLocal, k);
		p.y -= Math.sin(k * Math.PI) * 0.5;
		points.push(p);
	}
	coil.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), new THREE.LineBasicMaterial({ color: '#173a26' })));

	// The tree only got three bulbs.
	const treeBulbs = [
		[-0.5, 0.8, 0.76],
		[0.35, 1.25, 0.58],
		[-0.15, 1.65, 0.41],
	].map(([x, y, z], i) => {
		const base = new THREE.Color(BULB_COLORS[i + 1]);
		const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.1), new THREE.MeshBasicMaterial({ color: base.clone() }));
		mesh.position.set(x, y, z);
		tree.add(mesh);
		return { mesh, base, phase: i * 2.1 };
	});

	const allBulbs = [...bulbs, ...treeBulbs];
	return {
		content,
		update(t) {
			const hop = Math.abs(Math.sin(t * 3.2));
			c.root.position.y = hop * 0.16;
			c.root.rotation.z = Math.sin(t * 3.2) * 0.06;
			c.head.rotation.y = Math.sin(t * 1.1) * 0.55;
			c.head.rotation.z = Math.sin(t * 0.7) * 0.08;
			c.legL.rotation.x = -hop * 0.15;
			c.legR.rotation.x = -hop * 0.15;
			for (const b of allBulbs) {
				const on = Math.sin(t * 3 + b.phase) > -0.3;
				(b.mesh.material as THREE.MeshBasicMaterial).color.copy(b.base).multiplyScalar(on ? 1 : 0.25);
			}
		},
	};
}

/** Carrying every gift in one trip, the tower wobbling. */
function giftTower(): Vignette {
	const content = new THREE.Group();
	content.add(platform());

	for (const x of [-2.4, 2.45]) {
		const cane = candyCane();
		cane.position.set(x, 0, 0.9);
		cane.rotation.y = x > 0 ? Math.PI : 0;
		content.add(cane);
	}

	const c = withCharacter(content, 0, 0.2, 0.15);
	wearSantaHat(c);
	c.armL.rotation.set(-1.4, 0, -0.12);
	c.armR.rotation.set(-1.4, 0, 0.12);

	// Nested gifts: each sits on the previous one, so the wobble adds up.
	const stack = new THREE.Group();
	stack.position.set(0, 1.72, 0.72);
	c.root.add(stack);
	const sizes = [0.62, 0.52, 0.46, 0.38, 0.3];
	const tiers: THREE.Group[] = [];
	let parent: THREE.Object3D = stack;
	sizes.forEach((s, i) => {
		const tier = new THREE.Group();
		const g = gift(s, i);
		g.position.x = (i % 2 ? 1 : -1) * 0.05;
		g.rotation.y = (i % 2 ? 1 : -1) * 0.25;
		tier.add(g);
		if (i > 0) tier.position.y = (gift(sizes[i - 1]).userData.height as number) + 0.02;
		parent.add(tier);
		tiers.push(tier);
		parent = tier;
	});

	for (const [x, z, s, v] of [
		[-1.9, -0.6, 0.5, 3],
		[1.8, -0.4, 0.62, 1],
		[2.05, 0.5, 0.36, 4],
	]) {
		const g = gift(s, v);
		g.position.set(x, 0, z);
		g.rotation.y = x * 0.3;
		content.add(g);
	}

	return {
		content,
		update(t) {
			const sway = Math.sin(t * 2.4);
			tiers.forEach((tier, i) => (tier.rotation.z = Math.sin(t * 2.4 - i * 0.45) * 0.06));
			c.body.rotation.z = -sway * 0.06;
			c.head.rotation.y = Math.sin(t * 1.2) * 0.45;
			c.head.rotation.z = Math.sin(t * 1.2) * 0.12;
			walk(c, t * 5, 0.4);
			c.root.position.x = Math.sin(t * 0.7) * 0.45;
			c.root.position.y = Math.abs(Math.sin(t * 5)) * 0.04;
		},
	};
}

/** His snow twin (same glasses) has very good aim. */
function snowTwin(): Vignette {
	const content = new THREE.Group();
	content.add(platform());

	const sm = snowman();
	sm.group.position.set(1.35, 0, -0.1);
	sm.group.rotation.y = -0.35;
	content.add(sm.group, shadowAt(1, 1.35, 0.01, -0.1));

	const c = withCharacter(content, -1.1, 0.35, 0.45);
	wearSantaHat(c);

	const ball = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshLambertMaterial({ color: '#f4f7fb' }));
	content.add(ball);
	const puffMat = new THREE.MeshLambertMaterial({ color: '#f4f7fb', transparent: true });
	const puffs = Array.from({ length: 10 }, (_, i) => {
		const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), puffMat);
		const a = (i / 10) * Math.PI * 2;
		content.add(m);
		return { m, dir: new THREE.Vector3(Math.cos(a), Math.sin(a) * 0.8 + 0.4, 0.4) };
	});

	const from = new THREE.Vector3(0.75, 2.75, 0.1);
	const hitAt = new THREE.Vector3(-1.0, 2.0, 0.7);
	const period = 3.6;
	const flight = 0.7;

	return {
		content,
		update(t) {
			const p = t % period;
			// Snowman winds up and throws.
			sm.armL.rotation.z = 0.9 + pulse(p / flight) * 1.2;
			sm.head.rotation.z = Math.sin(t * 1.5) * 0.06;

			if (p < flight) {
				const k = p / flight;
				ball.visible = true;
				ball.position.lerpVectors(from, hitAt, k);
				ball.position.y += Math.sin(k * Math.PI) * 0.7;
				ball.rotation.set(k * 6, k * 4, 0);
				c.head.rotation.y = 0.55; // admiring his twin…
				c.armL.rotation.set(-0.3, 0, 1.25); // …and pointing at it
				c.root.position.y = 0;
				c.head.rotation.z = 0;
				for (const { m } of puffs) m.visible = false;
			} else {
				ball.visible = false;
				const k = p - flight;
				const shake = Math.exp(-k * 3.5);
				c.head.rotation.z = Math.sin(k * 28) * 0.35 * shake;
				c.head.rotation.y = 0.55 * Math.exp(-k * 4) + Math.sin(k * 3) * 0.2 * (1 - shake);
				c.armL.rotation.set(-0.3 * shake, 0, 1.25 * Math.exp(-k * 6) + 0.05);
				c.root.position.y = pulse(k / 0.35) * 0.18;
				puffMat.opacity = Math.max(0, 1 - k / 0.9);
				for (const { m, dir } of puffs) {
					m.visible = k < 0.9;
					m.position.copy(hitAt).addScaledVector(dir, k * 0.9);
					m.position.y -= k * k * 1.2;
				}
			}
		},
	};
}

/** Cozy: sitting on a log with hot cocoa. */
function cocoa(): Vignette {
	const content = new THREE.Group();
	content.add(platform());

	const seat = logSeat();
	seat.position.set(-0.2, 0.225, 0);
	content.add(seat, shadowAt(1.1, -0.2, 0.01, 0.1));

	const c = createCharacter();
	c.root.position.set(-0.2, 0.45 - 12 * PX, 0.05);
	content.add(c.root);
	wearSantaHat(c);
	c.legL.rotation.x = -1.35;
	c.legR.rotation.x = -1.35;

	const cup = mug();
	cup.scale.setScalar(1 / PX);
	c.body.add(cup);

	const steam = Array.from({ length: 4 }, (_, i) => {
		const s = glowSprite('#ffffff', 3.5, 0.5);
		cup.add(s);
		return { s, phase: i / 4 };
	});

	const gifts = [
		[1.6, -0.3, 0.55, 0],
		[2.1, 0.4, 0.4, 2],
	].map(([x, z, s, v]) => {
		const g = gift(s, v);
		g.position.set(x, 0, z);
		g.rotation.y = -0.4;
		content.add(g);
		return g;
	});
	const lantern = glowSprite('#ffb54a', 40, 0.55);
	lantern.position.set(1.8, 0.5, 0);
	content.add(lantern);
	void gifts;

	return {
		content,
		update(t) {
			const sip = pulse(((t % 5) - 3) / 1.4);
			c.armL.rotation.set(-1.85 - sip * 0.25, 0, -0.4);
			c.armR.rotation.set(-1.85 - sip * 0.25, 0, 0.4);
			cup.position.set(0, 15.2 + sip * 1.5, 9.6 - sip * 1.6);
			c.head.rotation.x = sip * 0.18;
			c.head.rotation.z = Math.sin(t * 0.9) * 0.08 * (1 - sip);
			c.body.rotation.z = Math.sin(t * 0.9) * 0.03;
			for (const { s, phase } of steam) {
				const k = (t * 0.45 + phase) % 1;
				s.position.set(Math.sin(k * 6 + phase * 9) * 0.06, 0.35 + k * 0.7, 0);
				(s.material as THREE.SpriteMaterial).opacity = 0.45 * Math.sin(k * Math.PI);
			}
			lantern.material.opacity = 0.45 + Math.sin(t * 7) * 0.04 + Math.sin(t * 13) * 0.03;
		},
	};
}

/** Reindeer mode: antlers, glowing nose, dancing. */
function reindeerDance(): Vignette {
	const content = new THREE.Group();
	content.add(platform());

	const tree = miniTree();
	tree.position.set(-1.9, 0, -0.4);
	content.add(tree);
	for (const [x, z, s, v] of [
		[1.8, -0.5, 0.5, 0],
		[2.2, 0.3, 0.38, 3],
	]) {
		const g = gift(s, v);
		g.position.set(x, 0, z);
		content.add(g);
	}

	for (const x of [-2.4, 2.45]) {
		const cane = candyCane();
		cane.position.set(x, 0, 0.9);
		cane.rotation.y = x > 0 ? Math.PI : 0;
		content.add(cane);
	}

	const c = withCharacter(content, 0, 0.3);
	wearAntlers(c);
	const nose = wearRedNose(c);

	const sparkles = Array.from({ length: 16 }, (_, i) => {
		const s = glowSprite(i % 3 ? '#ffd76a' : '#ff7a8a', 6);
		content.add(s);
		return { s, a: (i / 16) * Math.PI * 2, y: 0.6 + (i % 5) * 0.5, r: 1.3 + (i % 3) * 0.25 };
	});

	return {
		content,
		update(t) {
			const beat = t * 4;
			c.root.position.y = Math.abs(Math.sin(beat)) * 0.14;
			c.body.rotation.y = Math.sin(t * 2) * 0.35;
			c.armL.rotation.set(0, 0, 2.6 + Math.sin(beat) * 0.4);
			c.armR.rotation.set(0, 0, -(2.6 + Math.sin(beat + Math.PI) * 0.4));
			c.head.rotation.z = Math.sin(beat) * 0.15;
			c.legL.rotation.z = Math.max(0, Math.sin(beat)) * 0.3;
			c.legR.rotation.z = -Math.max(0, -Math.sin(beat)) * 0.3;
			nose.material.opacity = 0.7 + Math.sin(t * 6) * 0.3;
			for (const sp of sparkles) {
				const a = sp.a + t * 0.6;
				sp.s.position.set(Math.cos(a) * sp.r, sp.y + Math.sin(t * 2 + sp.a) * 0.15, Math.sin(a) * sp.r * 0.6);
				sp.s.material.opacity = 0.5 + 0.5 * Math.sin(t * 5 + sp.a * 3);
			}
		},
	};
}

export const VIGNETTES: Record<string, () => Vignette> = {
	luces: tangled,
	regalos: giftTower,
	nieve: snowTwin,
	chocolate: cocoa,
	baile: reindeerDance,
};

/** Hero version: standing by the big tree, waving. */
export function heroCharacter() {
	const c = createCharacter();
	wearSantaHat(c);
	const g = gift(0.42, 0);
	g.scale.setScalar(1 / PX);
	g.position.set(0, -13.5, 3);
	c.armR.add(g);
	c.armR.rotation.x = -0.35;
	c.root.add(blobShadow(0.8));
	return {
		root: c.root,
		update(t: number) {
			c.armL.rotation.set(0, 0, 2.55 + Math.sin(t * 6) * 0.35);
			c.head.rotation.z = Math.sin(t * 1.5) * 0.06;
			c.head.rotation.y = Math.sin(t * 0.8) * 0.15;
			c.body.rotation.z = Math.sin(t * 1.5) * 0.02;
		},
	};
}
