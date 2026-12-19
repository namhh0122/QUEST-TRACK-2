// 게임 시작점: 화면 · 세상 · 엘프 · 입력을 만들고 매 프레임 돌린다.
import * as THREE from 'three';
import { CAMERA } from './config.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Interaction } from './interaction.js';
import { UI } from './ui.js';
import { World } from './world/World.js';
import { workshopRoom } from './world/rooms/workshop.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x140b06);

const camera = new THREE.PerspectiveCamera(CAMERA.fov, innerWidth / innerHeight, CAMERA.near, CAMERA.far);
scene.add(camera);

// 세상: 방을 하나씩 붙여 간다. 다음 단계에서 창고 등을 같은 방식으로 추가한다.
//   예) world.addRoom(warehouseRoom, new THREE.Vector3(0, 0, -12));
const world = new World(scene);
world.addRoom(workshopRoom, new THREE.Vector3(0, 0, 0));

const ui = new UI();
const input = new Input(canvas);
const player = new Player(camera, world);
player.spawn(world.spawn);
const interaction = new Interaction(camera, world, ui);

ui.onStart(() => input.lock());
input.on('lockchange', (locked) => ui.setPlaying(locked));
input.on('lockerror', () => ui.showLockError());
input.on('interact', () => interaction.interact());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  player.update(dt, input);
  world.update(dt, clock.elapsedTime);
  interaction.update(input.locked);
  renderer.render(scene, camera);
});

// 주소 끝에 ?debug 를 붙이면 개발자 도구에서 살펴볼 수 있다
if (new URLSearchParams(location.search).has('debug')) {
  window.__elf = { THREE, renderer, scene, camera, world, player, input, interaction, ui };
}
