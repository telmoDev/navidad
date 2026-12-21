import * as THREE from 'three';
import { VIGNETTES, heroCharacter } from './vignettes';

const TREE_HEIGHT = 4.6;
const TREE_RADIUS = 1.85;

// Shared glow-dot shader: soft round points that twinkle by phase.
const glowVertex = /* glsl */ `
	attribute float aSize;
	attribute float aPhase;
	attribute vec3 aColor;
	uniform float uTime;
	uniform float uPixelRatio;
	uniform float uTwinkle;
	varying vec3 vColor;
	varying float vAlpha;

	void main() {
		vec4 mv = modelViewMatrix * vec4(position, 1.0);
		gl_Position = projectionMatrix * mv;
		float tw = mix(1.0, 0.55 + 0.45 * sin(uTime * 2.2 + aPhase), uTwinkle);
		vAlpha = tw;
		vColor = aColor;
		gl_PointSize = aSize * uPixelRatio * (0.75 + 0.5 * tw) * (32.0 / -mv.z);
	}
`;

const glowFragment = /* glsl */ `
	varying vec3 vColor;
	varying float vAlpha;

	void main() {
		float d = length(gl_PointCoord - 0.5);
		float core = smoothstep(0.5, 0.0, d);
		float a = pow(core, 1.8);
		gl_FragColor = vec4(vColor * (0.6 + core), a * vAlpha);
	}
`;

// Snow falls entirely on the GPU: y wraps inside a box, x/z sway.
const snowVertex = /* glsl */ `
	attribute float aSize;
	attribute float aPhase;
	attribute float aSpeed;
	uniform float uTime;
	uniform float uPixelRatio;
	uniform vec3 uBox;
	varying float vAlpha;

	void main() {
		vec3 p = position;
		p.y = mod(p.y - uTime * aSpeed + uBox.y * 0.5, uBox.y) - uBox.y * 0.5 + 2.0;
		p.x += sin(uTime * 0.6 + aPhase) * 0.35;
		p.z += cos(uTime * 0.5 + aPhase * 1.3) * 0.25;
		vec4 mv = modelViewMatrix * vec4(p, 1.0);
		gl_Position = projectionMatrix * mv;
		gl_PointSize = aSize * uPixelRatio * (32.0 / -mv.z);
		vAlpha = smoothstep(26.0, 6.0, -mv.z) * 0.85;
	}
`;

const snowFragment = /* glsl */ `
	varying float vAlpha;

	void main() {
		float d = length(gl_PointCoord - 0.5);
		float a = smoothstep(0.5, 0.15, d);
		gl_FragColor = vec4(vec3(1.0, 0.98, 0.95), a * vAlpha);
	}
`;

function glowMaterial(uniforms: Record<string, THREE.IUniform>, twinkle: number) {
	return new THREE.ShaderMaterial({
		uniforms: { ...uniforms, uTwinkle: { value: twinkle } },
		vertexShader: glowVertex,
		fragmentShader: glowFragment,
		transparent: true,
		depthWrite: false,
		blending: THREE.AdditiveBlending,
	});
}

function pointsGeometry(positions: number[], colors: number[], sizes: number[], phases: number[]) {
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	g.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
	g.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
	g.setAttribute('aPhase', new THREE.Float32BufferAttribute(phases, 1));
	return g;
}

function buildTree(uniforms: Record<string, THREE.IUniform>) {
	const group = new THREE.Group();
	const needles = { p: [] as number[], c: [] as number[], s: [] as number[], f: [] as number[] };
	const lights = { p: [] as number[], c: [] as number[], s: [] as number[], f: [] as number[] };

	const greens = [new THREE.Color('#1f7a4d'), new THREE.Color('#2fa36a'), new THREE.Color('#5fd39a')];
	const ornaments = [
		new THREE.Color('#ff4d5e'),
		new THREE.Color('#ffd27a'),
		new THREE.Color('#7ab8ff'),
		new THREE.Color('#ffffff'),
		new THREE.Color('#ff9ad5'),
	];
	const warm = new THREE.Color('#ffe3a8');

	// Body: points scattered in a cone, denser near the surface.
	for (let i = 0; i < 4200; i++) {
		const h = 1 - Math.sqrt(Math.random()); // more points near the base
		const maxR = (1 - h) * TREE_RADIUS;
		const r = maxR * (0.55 + 0.45 * Math.sqrt(Math.random()));
		const a = Math.random() * Math.PI * 2;
		needles.p.push(Math.cos(a) * r, h * TREE_HEIGHT, Math.sin(a) * r);
		const g = greens[Math.floor(Math.random() * greens.length)];
		needles.c.push(g.r * 0.6, g.g * 0.6, g.b * 0.6);
		needles.s.push(1.4 + Math.random() * 1.6);
		needles.f.push(Math.random() * Math.PI * 2);
	}

	// Garland: two warm spirals wrapping the cone.
	const turns = 5.5;
	for (let arm = 0; arm < 2; arm++) {
		for (let i = 0; i < 420; i++) {
			const t = i / 420;
			const h = t * 0.96;
			const r = (1 - h) * TREE_RADIUS * 1.04;
			const a = t * turns * Math.PI * 2 + arm * Math.PI;
			lights.p.push(Math.cos(a) * r, h * TREE_HEIGHT, Math.sin(a) * r);
			lights.c.push(warm.r, warm.g, warm.b);
			lights.s.push(3.2);
			lights.f.push(t * 40 + arm * 3);
		}
	}

	// Ornaments: larger colored bulbs on the surface.
	for (let i = 0; i < 140; i++) {
		const h = 0.05 + Math.random() * 0.85;
		const r = (1 - h) * TREE_RADIUS * 1.02;
		const a = Math.random() * Math.PI * 2;
		const c = ornaments[i % ornaments.length];
		lights.p.push(Math.cos(a) * r, h * TREE_HEIGHT, Math.sin(a) * r);
		lights.c.push(c.r, c.g, c.b);
		lights.s.push(6 + Math.random() * 4);
		lights.f.push(Math.random() * Math.PI * 2);
	}

	group.add(new THREE.Points(pointsGeometry(needles.p, needles.c, needles.s, needles.f), glowMaterial(uniforms, 0.35)));
	group.add(new THREE.Points(pointsGeometry(lights.p, lights.c, lights.s, lights.f), glowMaterial(uniforms, 1)));

	return group;
}

function buildStar() {
	const shape = new THREE.Shape();
	for (let i = 0; i < 10; i++) {
		const r = i % 2 === 0 ? 0.36 : 0.15;
		const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
		const x = Math.cos(a) * r;
		const y = Math.sin(a) * r;
		if (i === 0) shape.moveTo(x, y);
		else shape.lineTo(x, y);
	}
	shape.closePath();

	const geometry = new THREE.ExtrudeGeometry(shape, {
		depth: 0.06,
		bevelEnabled: true,
		bevelSize: 0.02,
		bevelThickness: 0.02,
		bevelSegments: 2,
	});
	geometry.center();
	const star = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: '#ffe08a' }));

	// Halo sprite from a radial-gradient canvas.
	const c = document.createElement('canvas');
	c.width = c.height = 128;
	const ctx = c.getContext('2d')!;
	const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
	grad.addColorStop(0, 'rgba(255, 236, 170, 0.9)');
	grad.addColorStop(0.25, 'rgba(255, 210, 120, 0.35)');
	grad.addColorStop(1, 'rgba(255, 200, 100, 0)');
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 128, 128);
	const halo = new THREE.Sprite(
		new THREE.SpriteMaterial({
			map: new THREE.CanvasTexture(c),
			blending: THREE.AdditiveBlending,
			depthWrite: false,
			transparent: true,
		}),
	);
	halo.scale.setScalar(2.2);

	const group = new THREE.Group();
	group.add(halo, star);
	group.position.y = TREE_HEIGHT + 0.25;
	return { group, star, halo };
}

function buildSnow(uniforms: Record<string, THREE.IUniform>, count: number) {
	const box = new THREE.Vector3(28, 18, 22);
	const p: number[] = [];
	const s: number[] = [];
	const f: number[] = [];
	const v: number[] = [];
	for (let i = 0; i < count; i++) {
		p.push((Math.random() - 0.5) * box.x, (Math.random() - 0.5) * box.y, (Math.random() - 0.5) * box.z);
		s.push(1.2 + Math.random() * 2.4);
		f.push(Math.random() * Math.PI * 2);
		v.push(0.35 + Math.random() * 0.6);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
	g.setAttribute('aSize', new THREE.Float32BufferAttribute(s, 1));
	g.setAttribute('aPhase', new THREE.Float32BufferAttribute(f, 1));
	g.setAttribute('aSpeed', new THREE.Float32BufferAttribute(v, 1));
	const material = new THREE.ShaderMaterial({
		uniforms: { ...uniforms, uBox: { value: box } },
		vertexShader: snowVertex,
		fragmentShader: snowFragment,
		transparent: true,
		depthWrite: false,
	});
	const points = new THREE.Points(g, material);
	points.frustumCulled = false; // positions move in the shader
	return points;
}

function buildSky(uniforms: Record<string, THREE.IUniform>) {
	const p: number[] = [];
	const c: number[] = [];
	const s: number[] = [];
	const f: number[] = [];
	for (let i = 0; i < 900; i++) {
		// Upper hemisphere shell behind the tree.
		const theta = Math.random() * Math.PI * 2;
		const phi = Math.acos(Math.random() * 0.9);
		const r = 40 + Math.random() * 10;
		p.push(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) - 4, r * Math.sin(phi) * Math.sin(theta));
		const b = 0.5 + Math.random() * 0.5;
		c.push(b * 0.85, b * 0.9, b);
		s.push(4 + Math.random() * 8);
		f.push(Math.random() * Math.PI * 2);
	}
	return new THREE.Points(pointsGeometry(p, c, s, f), glowMaterial(uniforms, 0.8));
}

function buildGround(uniforms: Record<string, THREE.IUniform>) {
	const p: number[] = [];
	const c: number[] = [];
	const s: number[] = [];
	const f: number[] = [];
	for (let i = 0; i < 1600; i++) {
		const r = Math.pow(Math.random(), 0.6) * 6;
		const a = Math.random() * Math.PI * 2;
		p.push(Math.cos(a) * r, -0.05 + Math.random() * 0.05, Math.sin(a) * r);
		const fade = 1 - r / 6;
		c.push(0.55 * fade, 0.65 * fade, 0.85 * fade);
		s.push(1.5 + Math.random() * 1.5);
		f.push(Math.random() * Math.PI * 2);
	}
	return new THREE.Points(pointsGeometry(p, c, s, f), glowMaterial(uniforms, 0.5));
}

function addLights(scene: THREE.Scene) {
	scene.add(new THREE.HemisphereLight('#c9dcff', '#24304d', 2.2));
	const key = new THREE.DirectionalLight('#ffe2b8', 2.4);
	key.position.set(-4, 6, 8);
	scene.add(key);
	const rim = new THREE.DirectionalLight('#8fb4ff', 1.2);
	rim.position.set(5, 3, -4);
	scene.add(rim);
}

export function createChristmasScene(canvas: HTMLCanvasElement) {
	const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const speed = reducedMotion ? 0.2 : 1;

	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	const pixelRatio = Math.min(window.devicePixelRatio, 2);
	renderer.setPixelRatio(pixelRatio);
	renderer.autoClear = false;

	const scene = new THREE.Scene();
	scene.fog = new THREE.Fog('#08142b', 18, 40);
	addLights(scene);
	const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);

	const uniforms = {
		uTime: { value: 0 },
		uPixelRatio: { value: pixelRatio },
	};

	// Hero: tree, ground and the character scroll away together.
	const hero = new THREE.Group();
	scene.add(hero);
	const tree = buildTree(uniforms);
	const star = buildStar();
	tree.add(star.group);
	hero.add(tree, buildGround(uniforms));
	const me = heroCharacter();
	hero.add(me.root);
	const treeLight = new THREE.PointLight('#ffcf8a', 6, 0, 2);
	treeLight.position.set(0.8, 1.6, 1.2);
	hero.add(treeLight);

	scene.add(buildSky(uniforms));
	const isSmall = window.innerWidth < 700;
	scene.add(buildSnow(uniforms, isSmall ? 1200 : 2600));

	// Little scenes anchored to [data-stage] elements between the paragraphs.
	const stageScene = new THREE.Scene();
	addLights(stageScene);
	const stageCamera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
	stageCamera.position.set(0, 0, 22);
	const stageViewH = 2 * Math.tan(THREE.MathUtils.degToRad(16)) * 22;
	const stages = [...document.querySelectorAll<HTMLElement>('[data-stage]')].flatMap((el, i) => {
		const make = VIGNETTES[el.dataset.stage ?? ''];
		if (!make) return [];
		const v = make();
		const anchor = new THREE.Group();
		const tilt = new THREE.Group();
		tilt.rotation.x = 0.28;
		v.content.position.y = -1.75;
		tilt.add(v.content);
		anchor.add(tilt);
		stageScene.add(anchor);
		return [{ el, v, anchor, tilt, offset: i * 1.7 }];
	});

	// Camera framing: the tree sits in the upper part, leaving room for the title below.
	const target = new THREE.Vector3(0, 1.5, 0);
	let baseDistance = 11;

	function resize() {
		const w = window.innerWidth;
		const h = window.innerHeight;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		stageCamera.aspect = w / h;
		// Pull back on narrow/portrait screens so the whole tree fits.
		const portrait = camera.aspect < 0.8;
		baseDistance = portrait ? 15.5 : camera.aspect < 1.2 ? 14 : 12.5;
		me.root.position.set(portrait ? 1.25 : 2.55, 0, portrait ? 2.2 : 0.9);
		me.root.rotation.y = portrait ? -0.25 : -0.45;
		camera.updateProjectionMatrix();
		stageCamera.updateProjectionMatrix();
	}
	resize();
	window.addEventListener('resize', resize);

	const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
	window.addEventListener('pointermove', (e) => {
		pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
		pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
	});

	const clock = new THREE.Clock();
	renderer.setAnimationLoop(() => {
		const t = clock.getElapsedTime() * speed;
		const w = window.innerWidth;
		const h = window.innerHeight;
		uniforms.uTime.value = t;

		const scrolled = Math.min(window.scrollY / h, 1.6);
		hero.position.y = scrolled * 7;
		hero.visible = scrolled < 1.55;

		tree.rotation.y = t * 0.18;
		star.star.rotation.y = -t * 0.18 + Math.sin(t * 0.8) * 0.4; // keep the star mostly facing the camera
		star.halo.scale.setScalar(2.1 + Math.sin(t * 1.6) * 0.15);
		if (hero.visible) me.update(t);

		pointer.x += (pointer.tx - pointer.x) * 0.04;
		pointer.y += (pointer.ty - pointer.y) * 0.04;
		camera.position.set(pointer.x * 1.6, 3.4 - pointer.y * 0.8, baseDistance);
		camera.lookAt(target);

		const unitsPerPx = stageViewH / h;
		for (const s of stages) {
			const r = s.el.getBoundingClientRect();
			s.anchor.visible = r.bottom > -40 && r.top < h + 40;
			if (!s.anchor.visible) continue;
			const cx = r.left + r.width / 2;
			const cy = r.top + r.height * 0.44;
			s.anchor.position.set((cx / w - 0.5) * stageViewH * (w / h), (0.5 - cy / h) * stageViewH, 0);
			s.anchor.scale.setScalar(Math.min((r.height * 0.92) / 4.6, (r.width * 0.96) / 6.0) * unitsPerPx);
			s.tilt.rotation.y = Math.sin(t * 0.35 + s.offset) * 0.25 + pointer.x * 0.3;
			s.v.update(t + s.offset);
		}

		renderer.clear();
		renderer.render(scene, camera);
		renderer.clearDepth();
		renderer.render(stageScene, stageCamera);
	});
}
