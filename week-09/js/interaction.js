// 조준점이 가리키는 물건을 찾고, E 키를 누르면 그 물건에 "상호작용" 신호를 보낸다.
import * as THREE from 'three';
import { INTERACT } from './config.js';

export class Interaction {
  constructor(camera, world, ui) {
    this.camera = camera;
    this.world = world;
    this.ui = ui;
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = INTERACT.distance;
    this.center = new THREE.Vector2(0, 0);
    this.current = null;
    this.currentLabel = null;
  }

  update(active) {
    let found = null, label = null;
    if (active) {
      this.camera.updateMatrixWorld();
      this.raycaster.setFromCamera(this.center, this.camera);
      // 벽 · 가구도 같이 검사해서, 벽 너머 물건은 고를 수 없게 한다
      const hit = this.raycaster.intersectObjects(this.world.rayTargets, true)[0];
      if (hit) found = findInteractable(hit.object);
      if (found) {
        label = typeof found.label === 'function' ? found.label() : found.label;
        if (!label) found = null;
      }
    }
    if (found !== this.current || label !== this.currentLabel) {
      this.current = found;
      this.currentLabel = label;
      this.ui.setHint(label);
    }
  }

  interact() {
    const target = this.current;
    if (!target) return;
    // 다른 기능이 듣고 반응할 수 있게 world 에 신호를 보낸다
    this.world.events.dispatchEvent(new CustomEvent('interact', { detail: target }));
    if (target.onInteract) target.onInteract(target, this.ui);
    else if (target.message) this.ui.toast(target.message);
  }
}

function findInteractable(obj) {
  for (let o = obj; o; o = o.parent) {
    if (o.userData.interactable) return o.userData.interactable;
  }
  return null;
}
