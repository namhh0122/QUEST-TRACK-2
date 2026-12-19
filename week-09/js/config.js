// 게임 전체에서 쓰는 숫자를 한곳에 모아 둔다. 느낌을 바꾸고 싶으면 여기만 고치면 된다.

export const PLAYER = {
  eyeHeight: 1.45,      // 눈 높이(m). 엘프라서 사람보다 조금 작다.
  radius: 0.35,         // 몸 두께(반지름). 카메라가 벽에서 이만큼 떨어져 있게 된다.
  walkSpeed: 3.2,       // 걷는 속도(m/초)
  accel: 14,            // 걷기 시작할 때 속도가 붙는 정도
  decel: 10,            // 멈출 때 속도가 줄어드는 정도
  mouseSensitivity: 0.0022,
  maxPitch: (85 * Math.PI) / 180, // 위아래로 볼 수 있는 한계
  stepHeight: 0.25,     // 이 높이보다 낮은 것(러그 등)은 그냥 밟고 지나간다
  bobAmount: 0.03,      // 걸을 때 화면이 위아래로 흔들리는 정도
  bobSpeed: 9,
};

export const CAMERA = {
  fov: 72,
  near: 0.05,           // 몸 반지름(0.35)보다 훨씬 작아서 벽 속이 비쳐 보이지 않는다
  far: 60,
};

export const INTERACT = {
  distance: 2.7,        // E 키로 상호작용할 수 있는 거리(m). 책상 앞에서 레일 건너편 상자까지 닿는다
};

export const WRAP = {
  loops: 2,             // 8자를 몇 번 돌려야 포장이 끝나는지
  checkpoints: 24,      // 8자 한 바퀴에 있는 확인 점 개수
  hitRadius: 0.2,       // 점에 닿았다고 보는 거리 (8자 크기에 대한 비율)
  mouseScale: 1,        // 마우스 움직임 → 화면 위 리본 움직임
  cameraHeight: 0.95,   // 상자 위 몇 m 에서 내려다볼지
};
