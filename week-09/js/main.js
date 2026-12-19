// 게임 시작점: 화면 · 세상 · 엘프(나) · 게임 규칙을 만들고 매 프레임 돌린다.
import * as THREE from 'three';
import { CAMERA, PLAYER } from './config.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Interaction } from './interaction.js';
import { UI } from './ui.js';
import { World } from './world/World.js';
import { workshopRoom } from './world/rooms/workshop.js';
import { warehouseRoom } from './world/rooms/warehouse.js';
import { Game } from './game/Game.js';
import { HandView } from './game/hand.js';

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

const ui = new UI();
const input = new Input(canvas);
const hand = new HandView(camera);
const game = new Game({ ui, hand, camera, scene });

// 세상: 작업실 + 바로 북쪽 문 너머 선물 창고 (두 방이 벽 하나를 같이 쓴다)
const world = new World(scene);
world.game = game;
game.world = world;
world.addRoom(workshopRoom, new THREE.Vector3(0, 0, 0));
world.addRoom(warehouseRoom, new THREE.Vector3(0, 0, -(workshopRoom.size.d + warehouseRoom.size.d) / 2));

const player = new Player(camera, world);
player.spawn(world.spawn);
const interaction = new Interaction(camera, world, ui);
game.onWrapFinished = () => { player.velocity.set(0, 0, 0); player.applyCamera(); };

ui.onStart(() => input.lock());
input.on('lockchange', (locked) => {
  ui.setPlaying(locked);
  if (!locked) game.closeLetter();
});
input.on('lockerror', () => ui.showLockError());
input.on('press', (code) => game.onKey(code));
input.on('interact', () => {
  if (game.mode === 'letter') game.closeLetter();
  else if (game.mode === 'award') game.closeAward();
  else if (game.mode === 'play') interaction.interact();
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  hand.resize(camera.aspect);
  renderer.setSize(innerWidth, innerHeight);
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (game.mode === 'play') player.update(dt, input);
  else if (game.mode === 'wrap') game.wrapping.update(dt, input.locked ? input.consumeMouse() : { dx: 0, dy: 0 });
  else input.consumeMouse();
  world.update(dt, t);
  game.update(dt, t);
  hand.update(dt, Math.min(1, Math.hypot(player.velocity.x, player.velocity.z) / PLAYER.walkSpeed), t);
  interaction.update(input.locked && game.mode === 'play');
  renderer.render(scene, camera);
  if (game.mode !== 'wrap') hand.render(renderer);
});

// 주소 끝에 ?debug 를 붙이면 개발자 도구에서 살펴볼 수 있다
if (new URLSearchParams(location.search).has('debug')) {
  window.__elf = { THREE, renderer, scene, camera, world, player, input, interaction, ui, game, hand };
}
