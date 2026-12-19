// 손에 든 물건을 화면 오른쪽 아래에 보여 준다.
// 따로 그려서(장면을 하나 더 써서) 벽에 바짝 붙어도 물건이 벽 속으로 파묻히지 않는다.
import * as THREE from 'three';

export class HandView {
  constructor(mainCamera) {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(mainCamera.fov, mainCamera.aspect, 0.01, 10);
    this.scene.add(new THREE.HemisphereLight(0xffe6c0, 0x50301a, 1.4));
    const sun = new THREE.DirectionalLight(0xffd8a0, 1.6);
    sun.position.set(-1, 2, 1.5);
    this.scene.add(sun);
    this.holder = new THREE.Group();
    this.holder.position.set(0.3, -0.3, -0.72);
    this.scene.add(this.holder);
    this.obj = null;
    this.bob = 0;
    this.pop = 1;
  }

  // 물건을 손에 든다 (원래 있던 곳에서 떼어 와서)
  hold(obj, { scale = 1, rotY = -0.5 } = {}) {
    this.drop();
    if (obj.parent) obj.parent.remove(obj);
    obj.position.set(0, -0.08, 0);
    obj.rotation.set(0.35, rotY, 0);
    obj.scale.setScalar(scale);
    this.holder.add(obj);
    this.obj = obj;
    this.pop = 0;
  }

  // 손에서 내려놓는다 (물건을 돌려준다)
  drop() {
    const o = this.obj;
    if (o) {
      this.holder.remove(o);
      o.scale.setScalar(1);
      o.rotation.set(0, 0, 0);
    }
    this.obj = null;
    return o;
  }

  update(dt, speedRatio, t) {
    this.pop = Math.min(1, this.pop + dt * 5);
    const k = 1 - Math.pow(1 - this.pop, 3);
    this.holder.position.set(0.3, -0.3 - (1 - k) * 0.3 + Math.sin(t * 9) * 0.008 * speedRatio, -0.72);
    this.holder.rotation.z = Math.sin(t * 4.5) * 0.02 * speedRatio;
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  render(renderer) {
    if (!this.obj) return;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
}
