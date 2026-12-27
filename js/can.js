import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const container = document.querySelector('.can');
const hero = document.querySelector('.hero');

// Scene = the world, camera = the eye, renderer = draws it
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.z = 7;

const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
container.append(renderer.domElement);

// Studio light for the metal to reflect
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment()).texture;

// Load the can and centre it
const can = new THREE.Group();
scene.add(can);
can.rotation.y = -1.6; // logo facing the front
let targetRotation = can.rotation.y;

new GLTFLoader().load('assets/models/can.glb', (gltf) => {
  const model = gltf.scene;
  const box = new THREE.Box3().setFromObject(model);
  model.position.sub(box.getCenter(new THREE.Vector3()));
  const drops = model.getObjectByName('Drops');
  drops.material = new THREE.MeshStandardMaterial({
    metalness: 1, // reflects the room, like wet surfaces do
    roughness: 0.08,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  // Clear in the middle of each drop, shiny towards its edge
  drops.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float edge = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
      float shine = smoothstep(0.5, 1.2, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)));
      diffuseColor.a *= clamp(0.08 + 0.55 * edge * edge + 0.6 * shine, 0.0, 1.0);
      #include <opaque_fragment>`
    );
  };
  // Prepare everything in the background first, so the page doesn't freeze
  const holder = new THREE.Group();
  holder.add(model);
  renderer.compileAsync(holder, camera, scene).then(() => can.add(model));
});

// Fit the drawing to the container, but only draw the part people can see:
// skip the empty edges and everything cut off below the hero
function resize() {
  const width = container.clientWidth;
  const height = container.clientHeight;
  const hidden = container.getBoundingClientRect().bottom - hero.getBoundingClientRect().bottom;

  const left = Math.floor(Math.max(width * 0.08, width / 2 - window.innerHeight * 0.4));
  const top = Math.floor(height * 0.11);
  const drawWidth = width - left * 2;
  const drawHeight = Math.ceil(height - top - Math.max(0, hidden));

  renderer.setSize(drawWidth, drawHeight);
  renderer.domElement.style.margin = `${top}px 0 0 ${left}px`;

  camera.aspect = width / height;
  // On narrow screens, move the camera back so the whole can fits
  camera.position.z = 7 * Math.max(1, 0.65 / camera.aspect);
  camera.setViewOffset(width, height, left, top, drawWidth, drawHeight);
}
new ResizeObserver(resize).observe(container);
// Drag to spin
let dragging = false;
let lastX = 0;

// On phones swipes go through the can to the slides (see .can in the CSS),
// so listen there too: the can turns a little while you swipe
const slides = document.querySelector('.slides');

[container, slides].forEach((area) => {
  area.addEventListener('pointerdown', (event) => {
    const swipesPassThrough = getComputedStyle(container).pointerEvents === 'none';
    if (area === slides && !swipesPassThrough) return;
    dragging = true;
    lastX = event.clientX;
    area.setPointerCapture(event.pointerId);
  });

  area.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const moved = event.clientX - lastX;
    targetRotation += moved * 0.01;
    lastX = event.clientX;
  });

  area.addEventListener('lostpointercapture', () => {
    dragging = false;
  });
});

// Draw every frame: turn slowly, and glide towards the target
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let lastTime = 0;

function draw(time) {
  // Measure in 60ths of a second, so the speed is the same on every screen
  const frames = Math.min((time - lastTime) / (1000 / 60), 4);
  lastTime = time;

  if (!dragging && !reducedMotion.matches) targetRotation += 0.005 * frames;
  can.rotation.y += (targetRotation - can.rotation.y) * (1 - 0.95 ** frames);
  renderer.render(scene, camera);
}

// Only draw while the can is on screen and the first slide is showing
let onScreen = false;

function updateLoop() {
  const visible = onScreen && hero.dataset.slide === '0';
  renderer.setAnimationLoop(visible ? draw : null);
}

new IntersectionObserver(([entry]) => {
  onScreen = entry.isIntersecting;
  updateLoop();
}).observe(hero);
new MutationObserver(updateLoop).observe(hero, { attributeFilter: ['data-slide'] });
