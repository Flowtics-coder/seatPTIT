// client/src/components/SeatMap3D.jsx
// High-craft architectural 3D library viewer: instanced books & chairs, PBR textures,
// contact AO decals, warm window sunbeams, smooth FPS physics & hitbox raycasting.
import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Lock, DoorOpen, Gamepad2, Eye, Compass } from 'lucide-react';
import { formatVND, getStatusLabel } from '../utils/format.js';
import {
  createWoodTextures,
  createFabricTextures,
  createTiledFloorTextures,
  createPlasterWallTexture,
  createAcousticPanelTexture,
  createCampusLawnTexture,
  createPlazaPavingTextures,
  createAsphaltRoadTexture,
  createBuildingFacadeTextures,
  createSignboardTexture,
  createFoliageClusterTexture,
  createBarkTextures,
  createCarpetTextures,
  createWelcomeMatTexture,
  createPowerOutletTopTexture,
  createContactShadowTexture,
  createSunbeamFloorTexture,
  createVolumetricGodRayTexture,
  createDustMoteTexture,
  createSkyDomeTexture,
  createMonitorScreenTexture,
  createWallArtTexture,
  createTextSprite,
  createRoundedRectExtrude,
  createChairSharedGeometries,
  buildSculptedChair,
  buildOpenableLocker,
  buildDetailedBookshelf,
  buildBotanicalPlant,
  buildArchitecturalEntranceDoors,
  buildOrganicTree,
  buildCampusBuilding,
  buildUtilityPolesAndWires,
  buildStreetSign,
  buildCampusVendingAndBin,
  buildCampusBench,
  buildStreetLamp,
  buildHedgePlanter,
  buildParkedBike,
  buildParkedCar,
  buildWallClock,
  buildExitSign,
  buildFireExtinguisher,
  buildCeilingDiffuserAndWifi,
  buildDeskBook,
  buildDeskPen,
  buildDeskEraser,
  buildDeskWaterCup,
  buildMiniDeskPlant,
  buildStudentBackpack,
  buildSpiralNotebook,
  buildLoosePapers,
  buildDeskRuler,
  buildDeskCompass,
  buildStudyPropCluster,
  resolvePlayerCollisions,
} from '../utils/threeHelpers.js';

const STATUS_COLORS = {
  available: 0x1e8e4e, // Xanh lá trầm (Còn trống)
  pending_payment: 0xd97706, // Vàng hổ phách (Đang đợi thanh toán)
  occupied: 0xc81e2b, // Đỏ PTIT (Đã đặt)
  away: 0xf97316, // Cam (Tạm nghỉ tối đa 20p)
};

// Đồng bộ chính xác với server/src/data/seatLayout.js (phòng 40m x 28m, 148 ghế)
const ROOM_BOUNDS = { minX: -19.55, maxX: 19.55, minZ: -13.55, maxZ: 13.55 };
const SINGLE_BANK_ZS = [0.4, 4.4, 8.4];
const SINGLE_LEFT_XS = Array.from({ length: 8 }, (_, i) => Number((-16.58 + i * 1.28).toFixed(2)));
const SINGLE_RIGHT_XS = Array.from({ length: 8 }, (_, i) => Number((-4.18 + i * 1.28).toFixed(2)));
const SINGLE_HALF_TABLES = [
  { x: -12.1, width: 10.2, cols: SINGLE_LEFT_XS },
  { x: 0.3, width: 10.2, cols: SINGLE_RIGHT_XS },
];

// 6 kệ sách rộng nằm ngang (2 cột x 3 hàng)
const BOOKSHELF_LENGTH = 8.4;
const BOOKSHELF_POSITIONS = [
  { x: -5.9, z: -8.1 },
  { x: 5.3, z: -8.1 },
  { x: -5.9, z: -5.6 },
  { x: 5.3, z: -5.6 },
  { x: -5.9, z: -3.1 },
  { x: 5.3, z: -3.1 },
];

// 1 dãy Tủ đồ liền mạch duy nhất (16 ngăn #01-#16, dài 12.8m) dọc tường phải
const LOCKER_BANK = { x: 19.44, zStart: -4.2, stepZ: 0.8, count: 16, width: 0.8, height: 1.98, depth: 0.56 };

// Framerate-independent exponential smoothing helper
function dampFactor(lambda, dt) {
  return 1 - Math.exp(-lambda * dt);
}

export default function SeatMap3D({
  seats = [],
  lockers = [],
  selectedSeatCode,
  matchedSeatCodes,
  theme = 'light',
  showLabels = true,
  isFullscreen = false,
  cameraCommand,
  onSelectSeat,
  onCameraModeChange,
  onSeatNotify,
}) {
  const containerRef = useRef(null);
  const [sceneReadySeq, setSceneReadySeq] = useState(0);
  // 'overview' | 'seat_view' | 'seat_orbit' | 'fps_walk'
  const [cameraMode, setCameraMode] = useState('overview');
  const [pointerLocked, setPointerLocked] = useState(false);
  const [seatedCode, setSeatedCode] = useState(null);
  const [hoveredInfo, setHoveredInfo] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [crosshairPrompt, setCrosshairPrompt] = useState('');

  const seatsRef = useRef(seats);
  const lockersRef = useRef(lockers);
  const onSelectRef = useRef(onSelectSeat);
  const onModeChangeRef = useRef(onCameraModeChange);
  const onNotifyRef = useRef(onSeatNotify);
  const cameraModeRef = useRef(cameraMode);
  const seatedCodeRef = useRef(seatedCode);
  const themeRef = useRef(theme);
  const pointerLockedRef = useRef(pointerLocked);
  const hoveredSeatCodeRef = useRef(null);

  seatsRef.current = seats;
  lockersRef.current = lockers;
  onSelectRef.current = onSelectSeat;
  onModeChangeRef.current = onCameraModeChange;
  onNotifyRef.current = onSeatNotify;
  cameraModeRef.current = cameraMode;
  seatedCodeRef.current = seatedCode;
  themeRef.current = theme;
  pointerLockedRef.current = pointerLocked;

  const updateMode = useCallback((nextMode) => {
    setCameraMode(nextMode);
    onModeChangeRef.current?.(nextMode);
  }, []);

  const threeRef = useRef({
    scene: null,
    camera: null,
    renderer: null,
    controls: null,
    maxAniso: 8,
    seatMeshes: new Map(),
    seatHardwareInstanced: null, // { frameMesh, stemMesh, shellMesh, aoMesh, codeToIndex, hiddenIndex }
    seatHitboxes: [],
    studyProps: new Map(),
    sharedChairGeos: null,
    lockers: [],
    staffChairs: [],
    staticColliders: [],
    seatColliders: [],
    allColliders: [],
    labelGroup: null,
    ceilingGroup: null,
    envObjects: {},
    transition: null,
    targetFov: 45,
    keys: new Set(),
    fpsState: {
      pos: new THREE.Vector3(14.6, 1.62, 10.2),
      vel: new THREE.Vector3(0, 0, 0),
      walkPhase: 0,
      yaw: -2.35,
      pitch: -0.05,
      targetYaw: -2.35,
      targetPitch: -0.05,
      targetY: 1.62,
      dragging: false,
      lastX: 0,
      lastY: 0,
      seatedSeatCode: null,
      standReturnPos: null,
      sitLerp: null, // Smooth sit/stand interpolation inside FPS mode
    },
  });

  const requestFpsPointerLock = useCallback(() => {
    const dom = threeRef.current.renderer?.domElement;
    if (dom && document.pointerLockElement !== dom && dom.requestPointerLock) {
      try {
        const res = dom.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Fallback drag look vẫn hoạt động
      }
    }
  }, []);

  const exitFpsPointerLock = useCallback(() => {
    if (document.pointerLockElement && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore
      }
    }
  }, []);

  const startTransition = useCallback((toPos, toTarget, duration = 620, onComplete = null, toFov = null) => {
    const t = threeRef.current;
    if (!t.camera || !t.controls) return;
    t.transition = {
      startTime: performance.now(),
      duration,
      fromPos: t.camera.position.clone(),
      toPos: toPos.clone(),
      fromTarget: t.controls.target.clone(),
      toTarget: toTarget.clone(),
      fromFov: t.camera.fov,
      toFov: toFov ?? t.camera.fov,
      onComplete,
    };
    if (toFov != null) t.targetFov = toFov;
  }, []);

  // Ngồi thử vào 1 ghế (mượt mà trong cả FPS lẫn chế độ click ghế!)
  const sitInSeat = useCallback(
    (seat, { keepFpsMode = false } = {}) => {
      if (!seat) return;
      const t = threeRef.current;
      if (!t.camera || !t.controls) return;

      const rotY = seat.position?.rotationY ?? 0;
      const eyeHeight = 1.24;
      const eyePos = new THREE.Vector3(
        seat.position.x + Math.sin(rotY) * 0.08,
        eyeHeight,
        seat.position.z + Math.cos(rotY) * 0.08
      );
      const lookDir = new THREE.Vector3(Math.sin(rotY), -0.08, Math.cos(rotY)).normalize();
      const targetPos = eyePos.clone().addScaledVector(lookDir, 4.0);

      const backStep = new THREE.Vector3(
        seat.position.x - Math.sin(rotY) * 0.72,
        1.62,
        seat.position.z - Math.cos(rotY) * 0.72
      );
      const safeReturn = resolvePlayerCollisions(
        backStep.x,
        backStep.z,
        0.25,
        t.allColliders.length ? t.allColliders : t.staticColliders,
        ROOM_BOUNDS,
        new Set([seat.code])
      );
      t.fpsState.standReturnPos = new THREE.Vector3(safeReturn.x, 1.62, safeReturn.z);
      t.fpsState.seatedSeatCode = seat.code;
      t.fpsState.vel.set(0, 0, 0);
      setSeatedCode(seat.code);

      if (keepFpsMode) {
        t.transition = null;
        t.targetFov = 66;
        t.fpsState.sitLerp = {
          startTime: performance.now(),
          duration: 320,
          fromPos: t.fpsState.pos.clone(),
          toPos: eyePos.clone(),
        };
        t.fpsState.targetY = eyeHeight;
        t.fpsState.targetYaw = rotY;
        t.fpsState.targetPitch = -0.08;
        onNotifyRef.current?.(`Đang ngồi thử tại ghế ${seat.code} — Nhấn F hoặc WASD để đứng dậy`, 'info');
        return;
      }

      t.fpsState.pos.copy(eyePos);
      t.fpsState.targetY = eyeHeight;
      t.fpsState.yaw = rotY;
      t.fpsState.targetYaw = rotY;
      t.fpsState.pitch = -0.08;
      t.fpsState.targetPitch = -0.08;
      t.fpsState.sitLerp = null;

      exitFpsPointerLock();
      t.controls.enabled = false;
      updateMode('seat_view');

      startTransition(eyePos, targetPos, 640, null, 66);
    },
    [startTransition, exitFpsPointerLock, updateMode]
  );

  // Đứng dậy mượt khỏi ghế đang ngồi thử trong chế độ FPS
  const standUpFromSeat = useCallback(() => {
    const t = threeRef.current;
    if (!t.fpsState.seatedSeatCode) return;
    const prevCode = t.fpsState.seatedSeatCode;
    const ret = t.fpsState.standReturnPos;
    t.fpsState.seatedSeatCode = null;
    setSeatedCode(null);
    if (ret) {
      t.fpsState.sitLerp = {
        startTime: performance.now(),
        duration: 280,
        fromPos: t.fpsState.pos.clone(),
        toPos: new THREE.Vector3(ret.x, 1.62, ret.z),
      };
    }
    t.fpsState.targetY = 1.62;
    t.targetFov = 68;
    onNotifyRef.current?.(`Đã đứng dậy khỏi ghế ${prevCode}`, 'info');
  }, []);

  // Bật chế độ di chuyển FPS
  const enterFpsWalkMode = useCallback(
    (fromCurrentSeat = false) => {
      const t = threeRef.current;
      if (!t.camera || !t.controls) return;

      t.controls.enabled = false;
      t.transition = null;
      t.keys.clear();
      t.fpsState.vel.set(0, 0, 0);
      t.fpsState.sitLerp = null;

      if (fromCurrentSeat && cameraModeRef.current === 'seat_view' && t.fpsState.seatedSeatCode) {
        const ret = t.fpsState.standReturnPos;
        if (ret) {
          t.fpsState.sitLerp = {
            startTime: performance.now(),
            duration: 300,
            fromPos: t.fpsState.pos.clone(),
            toPos: new THREE.Vector3(ret.x, 1.62, ret.z),
          };
        }
        t.fpsState.seatedSeatCode = null;
        setSeatedCode(null);
        t.fpsState.targetY = 1.62;
        t.targetFov = 68;
        updateMode('fps_walk');
        requestFpsPointerLock();
        return;
      }

      const spawnPos = new THREE.Vector3(14.6, 1.62, 10.2);
      const spawnYaw = -2.35;
      t.fpsState.pos.copy(spawnPos);
      t.fpsState.targetY = 1.62;
      t.fpsState.yaw = spawnYaw;
      t.fpsState.targetYaw = spawnYaw;
      t.fpsState.pitch = -0.04;
      t.fpsState.targetPitch = -0.04;
      t.fpsState.seatedSeatCode = null;
      setSeatedCode(null);

      updateMode('fps_walk');
      t.camera.position.copy(spawnPos);
      t.targetFov = 68;
      t.camera.fov = 68;
      t.camera.updateProjectionMatrix();
      requestFpsPointerLock();
    },
    [requestFpsPointerLock, updateMode]
  );

  const enterSeatOrbit = useCallback(
    (seat) => {
      if (!seat) return;
      const t = threeRef.current;
      if (!t.camera || !t.controls) return;

      exitFpsPointerLock();
      t.fpsState.seatedSeatCode = null;
      t.fpsState.sitLerp = null;
      setSeatedCode(null);

      const rotY = seat.position?.rotationY ?? 0;
      const seatCenter = new THREE.Vector3(seat.position.x, 0.72, seat.position.z);
      const destPos = seatCenter
        .clone()
        .add(new THREE.Vector3(-Math.sin(rotY) * 2.5 + 1.3, 2.25, -Math.cos(rotY) * 2.5 + 1.3));

      updateMode('seat_orbit');
      t.controls.enabled = false;

      startTransition(
        destPos,
        seatCenter,
        580,
        () => {
          t.controls.minDistance = 1.6;
          t.controls.maxDistance = 64;
          t.controls.enablePan = true;
          t.controls.enabled = true;
        },
        48
      );
    },
    [startTransition, exitFpsPointerLock, updateMode]
  );

  const goOverview = useCallback(() => {
    const t = threeRef.current;
    if (!t.camera || !t.controls) return;
    exitFpsPointerLock();
    t.keys.clear();
    t.fpsState.seatedSeatCode = null;
    t.fpsState.sitLerp = null;
    t.fpsState.vel.set(0, 0, 0);
    setSeatedCode(null);
    setCrosshairPrompt('');
    updateMode('overview');
    t.controls.enabled = false;

    startTransition(
      new THREE.Vector3(0, 31.5, 30.0),
      new THREE.Vector3(0, 0, 0.4),
      640,
      () => {
        t.controls.minDistance = 3.2;
        t.controls.maxDistance = 68;
        t.controls.enablePan = true;
        t.controls.enabled = true;
      },
      45
    );
  }, [startTransition, exitFpsPointerLock, updateMode]);

  const goTopView = useCallback(() => {
    const t = threeRef.current;
    if (!t.camera || !t.controls) return;
    exitFpsPointerLock();
    t.keys.clear();
    t.fpsState.seatedSeatCode = null;
    t.fpsState.sitLerp = null;
    setSeatedCode(null);
    setCrosshairPrompt('');
    updateMode('overview');
    t.controls.enabled = false;

    startTransition(
      new THREE.Vector3(0, 46.5, 2.4),
      new THREE.Vector3(0, 0, 0),
      600,
      () => {
        t.controls.minDistance = 3.2;
        t.controls.maxDistance = 68;
        t.controls.enablePan = true;
        t.controls.enabled = true;
      },
      45
    );
  }, [startTransition, exitFpsPointerLock, updateMode]);

  const handleZoomStep = useCallback((dir) => {
    const t = threeRef.current;
    if (!t.camera || !t.controls) return;
    if (cameraModeRef.current === 'seat_view' || cameraModeRef.current === 'fps_walk') {
      t.targetFov = Math.max(34, Math.min(84, t.targetFov + dir * -7));
    } else {
      const offset = t.camera.position.clone().sub(t.controls.target);
      const factor = dir > 0 ? 0.78 : 1.28;
      const newLen = Math.max(3.2, Math.min(66, offset.length() * factor));
      offset.setLength(newLen);
      const destPos = t.controls.target.clone().add(offset);
      startTransition(destPos, t.controls.target, 240, () => {
        t.controls.enabled = true;
      });
    }
  }, [startTransition]);

  useEffect(() => {
    if (!cameraCommand) return;
    if (cameraCommand.type === 'overview') goOverview();
    else if (cameraCommand.type === 'top') goTopView();
    else if (cameraCommand.type === 'fps') enterFpsWalkMode(cameraModeRef.current === 'seat_view');
    else if (cameraCommand.type === 'zoom_in') handleZoomStep(1);
    else if (cameraCommand.type === 'zoom_out') handleZoomStep(-1);
    else if (cameraCommand.type === 'focus_seat' && cameraCommand.seatCode) {
      const target = seatsRef.current.find((s) => s.code === cameraCommand.seatCode);
      if (target) sitInSeat(target, { keepFpsMode: false });
    }
  }, [cameraCommand, sitInSeat, enterFpsWalkMode, goOverview, goTopView, handleZoomStep]);

  useEffect(() => {
    const onLockChange = () => {
      const dom = threeRef.current.renderer?.domElement;
      const locked = Boolean(dom && document.pointerLockElement === dom);
      setPointerLocked(locked);
      threeRef.current.keys.clear();
    };
    document.addEventListener('pointerlockchange', onLockChange);
    return () => document.removeEventListener('pointerlockchange', onLockChange);
  }, []);

  const toggleLocker = useCallback((lockerIndex) => {
    const locker = threeRef.current.lockers[lockerIndex];
    if (!locker) return;
    locker.isOpen = !locker.isOpen;
    locker.targetAngle = locker.isOpen ? -1.85 : 0;
  }, []);

  // Ultra-fast raycast using lightweight hitboxes (no high-poly mesh traversal!)
  const pickFromCenter = useCallback(() => {
    const t = threeRef.current;
    if (!t.camera) return null;
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(0, 0), t.camera);
    rc.far = 5.5;

    const targets = [];
    for (let i = 0; i < t.seatHitboxes.length; i += 1) targets.push(t.seatHitboxes[i]);
    for (let i = 0; i < t.lockers.length; i += 1) targets.push(t.lockers[i].group);
    for (let i = 0; i < t.staffChairs.length; i += 1) targets.push(t.staffChairs[i]);

    const hits = rc.intersectObjects(targets, true);
    for (const hit of hits) {
      let obj = hit.object;
      while (obj) {
        if (obj.userData?.isLocker) {
          return {
            type: 'locker',
            lockerIndex: obj.userData.lockerIndex,
            number: obj.userData.lockerNumber,
            distance: hit.distance,
          };
        }
        if (obj.userData?.isSeat) {
          if (t.fpsState.seatedSeatCode === obj.userData.seatCode) break;
          return { type: 'seat', seatCode: obj.userData.seatCode, distance: hit.distance };
        }
        if (obj.userData?.isStaffChair) {
          return { type: 'staff', label: obj.userData.staffLabel, distance: hit.distance };
        }
        obj = obj.parent;
      }
    }
    return null;
  }, []);

  // ---------------- KEYBOARD CONTROLLER (e.code + e.repeat guard) ----------------
  useEffect(() => {
    const isTyping = () => {
      const tag = document.activeElement?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
    };

    const onKeyDown = (e) => {
      if (isTyping()) return;
      const code = e.code;

      if (e.repeat) {
        if (
          cameraModeRef.current === 'fps_walk' &&
          ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)
        ) {
          e.preventDefault();
        }
        return;
      }

      if (code === 'Escape' && (cameraModeRef.current === 'seat_view' || cameraModeRef.current === 'seat_orbit')) {
        goOverview();
        return;
      }

      if (code === 'KeyE' && (cameraModeRef.current === 'fps_walk' || cameraModeRef.current === 'seat_view')) {
        e.preventDefault();
        if (cameraModeRef.current === 'fps_walk') {
          const hit = pickFromCenter();
          if (hit?.type === 'locker') {
            toggleLocker(hit.lockerIndex);
            return;
          }
          if (hit?.type === 'seat') {
            onSelectRef.current?.(hit.seatCode);
            onNotifyRef.current?.(`Đã chọn ghế ${hit.seatCode} để đặt (Nhấn ESC để bấm Đặt giữ chỗ bên phải)`, 'success');
            return;
          }
          if (threeRef.current.fpsState.seatedSeatCode) {
            const sc = threeRef.current.fpsState.seatedSeatCode;
            onSelectRef.current?.(sc);
            onNotifyRef.current?.(`Đã chọn ghế ${sc} để đặt (Nhấn ESC để bấm Đặt giữ chỗ bên phải)`, 'success');
          }
        }
        return;
      }

      if (code === 'KeyF' && cameraModeRef.current === 'fps_walk') {
        e.preventDefault();
        if (threeRef.current.fpsState.seatedSeatCode) {
          standUpFromSeat();
          return;
        }
        const hit = pickFromCenter();
        if (hit?.type === 'seat' && hit.distance <= 4.8) {
          const seat = seatsRef.current.find((s) => s.code === hit.seatCode);
          if (seat) {
            onSelectRef.current?.(seat.code);
            sitInSeat(seat, { keepFpsMode: true });
          }
        }
        return;
      }

      if (cameraModeRef.current === 'fps_walk') {
        if (
          [
            'KeyW', 'KeyA', 'KeyS', 'KeyD',
            'ShiftLeft', 'ShiftRight', 'KeyC', 'KeyQ', 'Space',
            'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
          ].includes(code)
        ) {
          if (code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
          if (
            threeRef.current.fpsState.seatedSeatCode &&
            ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(code)
          ) {
            standUpFromSeat();
          }
          threeRef.current.keys.add(code);
        }
      } else if (cameraModeRef.current === 'seat_view') {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
          e.preventDefault();
          threeRef.current.keys.add(code);
        }
      }
    };

    const onKeyUp = (e) => {
      threeRef.current.keys.delete(e.code);
    };

    const clearAllKeys = () => {
      threeRef.current.keys.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllKeys);
    window.addEventListener('contextmenu', clearAllKeys);
    document.addEventListener('visibilitychange', clearAllKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllKeys);
      window.removeEventListener('contextmenu', clearAllKeys);
      document.removeEventListener('visibilitychange', clearAllKeys);
    };
  }, [goOverview, pickFromCenter, toggleLocker, sitInSeat, standUpFromSeat]);

  // ---------------- THREE.JS SCENE CONSTRUCTION (40m x 28m) ----------------
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    threeRef.current.seatMeshes.clear();
    threeRef.current.seatHitboxes = [];
    threeRef.current.seatHardwareInstanced = null;
    threeRef.current.studyProps.clear();
    threeRef.current.sharedChairGeos = null;
    threeRef.current.lockers = [];
    threeRef.current.staffChairs = [];
    threeRef.current.staticColliders = [];
    threeRef.current.seatColliders = [];
    threeRef.current.allColliders = [];

    const width = container.clientWidth || 880;
    const height = container.clientHeight || 580;
    const isDarkInit = themeRef.current === 'dark';

    const scene = new THREE.Scene();
    // Subtle far-distance atmospheric fog for depth outside windows
    scene.fog = new THREE.FogExp2(isDarkInit ? 0x0b1224 : 0xdde7ef, isDarkInit ? 0.0052 : 0.0034);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.04, 340);
    camera.position.set(0, 31.5, 30.0);
    threeRef.current.targetFov = 45;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isDarkInit ? 0.92 : 0.9;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Next-gen MSAA Post-Processing Pipeline (high threshold 1.45 -> ONLY real lamps/LEDs bloom, tables NEVER blow out!)
    let composer = null;
    let bloomPass = null;
    let msaaRT = null;
    try {
      const pixelRatio = renderer.getPixelRatio();
      msaaRT = new THREE.WebGLRenderTarget(
        Math.max(1, Math.floor(width * pixelRatio)),
        Math.max(1, Math.floor(height * pixelRatio)),
        {
          type: THREE.HalfFloatType,
          samples: renderer.capabilities.isWebGL2 ? 4 : 0,
        }
      );
      composer = new EffectComposer(renderer, msaaRT);
      composer.setPixelRatio(pixelRatio);
      composer.setSize(width, height);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        isDarkInit ? 0.22 : 0.14,
        0.45,
        1.45
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    } catch {
      composer = null;
    }

    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    threeRef.current.maxAniso = maxAniso;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = isDarkInit ? 0.36 : 0.4;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.rotateSpeed = 0.82;
    controls.zoomSpeed = 1.35;
    controls.panSpeed = 1.05;
    controls.screenSpacePanning = false;
    controls.target.set(0, 0, 0.4);
    controls.maxPolarAngle = Math.PI * 0.465;
    controls.minPolarAngle = 0.08;
    controls.minDistance = 3.2;
    controls.maxDistance = 68;

    const colliders = [];
    const addCollider = (cx, cz, w, d) => {
      colliders.push({
        minX: cx - w / 2,
        maxX: cx + w / 2,
        minZ: cz - d / 2,
        maxZ: cz + d / 2,
      });
    };

    // Contact AO shadow helper (soft architectural grounding under every furniture piece!)
    const rectAoTex = createContactShadowTexture('rect');
    const radialAoTex = createContactShadowTexture('radial');
    const rectAoMat = new THREE.MeshBasicMaterial({
      map: rectAoTex,
      transparent: true,
      opacity: isDarkInit ? 0.42 : 0.62,
      depthWrite: false,
    });
    const radialAoMat = new THREE.MeshBasicMaterial({
      map: radialAoTex,
      transparent: true,
      opacity: isDarkInit ? 0.4 : 0.56,
      depthWrite: false,
    });
    const unitPlaneGeo = new THREE.PlaneGeometry(1, 1);
    unitPlaneGeo.rotateX(-Math.PI / 2);

    const addRectAO = (cx, cz, w, d, rotY = 0) => {
      const ao = new THREE.Mesh(unitPlaneGeo, rectAoMat);
      ao.position.set(cx, 0.016, cz);
      ao.scale.set(w + 0.52, 1, d + 0.52);
      ao.rotation.y = rotY;
      ao.renderOrder = 1;
      ao.frustumCulled = false;
      scene.add(ao);
    };

    // 1. 360° ATMOSPHERIC SKY DOME
    const skyMat = new THREE.MeshBasicMaterial({
      map: createSkyDomeTexture(isDarkInit),
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(180, 40, 26), skyMat);
    skyDome.frustumCulled = false;
    scene.add(skyDome);

    // 2. ARCHITECTURAL WARM LIGHTING RIG (balanced cozy evening illumination — zero blown-out highlights!)
    const hemiLight = new THREE.HemisphereLight(
      isDarkInit ? 0x7690bd : 0xfff5e6,
      isDarkInit ? 0x2a241d : 0x9c8469,
      isDarkInit ? 0.54 : 0.54
    );
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(isDarkInit ? 0x8fb0e0 : 0xffe2bc, isDarkInit ? 0.44 : 1.02);
    sunLight.position.set(16, 28, 34);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 115;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 24;
    sunLight.shadow.camera.bottom = -24;
    sunLight.shadow.bias = -0.00025;
    sunLight.shadow.normalBias = 0.025;
    sunLight.shadow.radius = 2.5;
    scene.add(sunLight);

    // Cool/warm bounce fill light for three-point cinematic depth
    const fillLight = new THREE.DirectionalLight(isDarkInit ? 0x556a92 : 0xcce3ff, isDarkInit ? 0.22 : 0.24);
    fillLight.position.set(-22, 18, -24);
    scene.add(fillLight);

    // 9 balanced warm tungsten ceiling pendant pool lights (realistic falloff, no overlapping glare!)
    const warmLamps = [
      [-14, 3.55, -8.5],
      [0, 3.55, -9.5],
      [14, 3.55, -8.0],
      [-12, 3.55, 2.5],
      [0, 3.55, 2.5],
      [13, 3.55, 2.5],
      [-11, 3.55, 10.5],
      [1, 3.55, 10.5],
      [12.5, 3.55, 10.5],
    ].map(([lx, ly, lz]) => {
      const pl = new THREE.PointLight(0xffd29a, isDarkInit ? 1.25 : 0.26, 22, 1.85);
      pl.position.set(lx, ly, lz);
      scene.add(pl);
      return pl;
    });

    // 3. MULTI-LAYERED REALISTIC PTIT CAMPUS WORLD & 360° CITY SKYLINE HORIZON
    // 3A. Seamless infinite horizon ground (eliminates floating-box illusion completely!)
    const campusLawnMat = new THREE.MeshStandardMaterial({
      map: createCampusLawnTexture(isDarkInit, maxAniso),
      roughness: 0.94,
    });
    const infiniteGround = new THREE.Mesh(new THREE.CircleGeometry(185, 64), campusLawnMat);
    infiniteGround.rotation.x = -Math.PI / 2;
    infiniteGround.position.y = -0.14;
    infiniteGround.receiveShadow = true;
    infiniteGround.frustumCulled = false;
    scene.add(infiniteGround);

    // Granite architectural plaza paving surrounding the library & front promenade
    const plazaTexSet = createPlazaPavingTextures(isDarkInit, maxAniso);
    const terraceMat = new THREE.MeshStandardMaterial({
      map: plazaTexSet.map,
      bumpMap: plazaTexSet.bumpMap,
      bumpScale: 0.012,
      roughness: 0.84,
    });
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(50, 0.14, 42), terraceMat);
    terrace.position.set(0, -0.075, 4.5);
    terrace.receiveShadow = true;
    terrace.frustumCulled = false;
    scene.add(terrace);

    const borderMat = new THREE.MeshStandardMaterial({
      color: isDarkInit ? 0x334155 : 0xb8b0a2,
      roughness: 0.84,
    });

    // Paved pedestrian walkway connecting CỬA RA VÀO (+Z) straight to the avenue crosswalk
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 12), terraceMat);
    walkway.position.set(16.2, -0.035, 22.0);
    walkway.receiveShadow = true;
    scene.add(walkway);

    // 3B. Realistic Campus Avenue (Asphalt Road + Curbs + Zebra Crosswalk + Sidewalk)
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: createAsphaltRoadTexture(isDarkInit, maxAniso),
      roughness: 0.88,
      metalness: 0.04,
    });
    const avenueRoad = new THREE.Mesh(new THREE.BoxGeometry(62, 0.06, 8.2), asphaltMat);
    avenueRoad.position.set(0, -0.09, 30.2);
    avenueRoad.receiveShadow = true;
    avenueRoad.frustumCulled = false;
    scene.add(avenueRoad);

    // Opposite sidewalk & raised granite curbs along both sides of avenue
    const farSidewalk = new THREE.Mesh(new THREE.BoxGeometry(62, 0.14, 4.2), terraceMat);
    farSidewalk.position.set(0, -0.07, 36.4);
    farSidewalk.receiveShadow = true;
    scene.add(farSidewalk);
    [25.9, 34.4].forEach((cz) => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(62, 0.18, 0.28), borderMat);
      curb.position.set(0, -0.02, cz);
      scene.add(curb);
    });

    // Crisp white zebra crosswalk right outside CỬA RA VÀO (x = 16.2)
    const stripeMat = new THREE.MeshStandardMaterial({
      color: isDarkInit ? 0xb8c4d4 : 0xf8fafc,
      roughness: 0.78,
    });
    for (let zi = -3; zi <= 3; zi += 1) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.015, 6.6), stripeMat);
      bar.position.set(16.2 + zi * 0.92, -0.052, 30.2);
      scene.add(bar);
    }

    // 3C. Foreground Courtyard Micro-Details visible directly through panoramic CỬA SỔ!
    const outdoorWoodMat = new THREE.MeshStandardMaterial({ color: 0x9c6b43, roughness: 0.72 });
    const outdoorSteelMat = new THREE.MeshStandardMaterial({ color: 0x28303c, metalness: 0.68, roughness: 0.34 });
    const outdoorChromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.22 });
    const barkTex = createBarkTextures(maxAniso);
    const trunkMat = new THREE.MeshStandardMaterial({
      map: barkTex.map,
      bumpMap: barkTex.bumpMap,
      bumpScale: 0.03,
      roughness: 0.94,
    });
    const leafMat1 = new THREE.MeshStandardMaterial({
      color: 0x2b6247,
      roughness: 0.82,
      side: THREE.DoubleSide,
    });
    const leafMat2 = new THREE.MeshStandardMaterial({
      color: 0x41825e,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });

    // Real alpha-tested painted leafy branch & hedge textures (goodbye smooth balloon spheres!)
    const leafCardGreen = new THREE.MeshStandardMaterial({
      map: createFoliageClusterTexture('green'),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.78,
    });
    const leafCardSunlit = new THREE.MeshStandardMaterial({
      map: createFoliageClusterTexture('sunlit'),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.76,
    });
    const leafCardBlossom = new THREE.MeshStandardMaterial({
      map: createFoliageClusterTexture('blossom'),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.76,
    });
    const hedgeCardMat = new THREE.MeshStandardMaterial({
      map: createFoliageClusterTexture('hedge'),
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.82,
    });

    // Sculpted stone-planter leafy boxwood hedges right outside panoramic CỬA SỔ
    [-14.2, -5.9, 2.4].forEach((hx) => {
      const hp = buildHedgePlanter({
        stoneMat: borderMat,
        hedgeCardMat,
        length: 5.8,
      });
      hp.position.set(hx, 0, 16.0);
      scene.add(hp);
    });

    // Concrete utility poles + yellow-black safety wrap + crossarms + sagging overhead power cables!
    const utilityRig = buildUtilityPolesAndWires({
      poles: [
        { x: -21.5, z: 35.1 },
        { x: -5.5, z: 35.1 },
        { x: 10.5, z: 35.1 },
        { x: 23.5, z: 35.1 },
      ],
      concreteMat: borderMat,
      steelMat: outdoorSteelMat,
    });
    scene.add(utilityRig);

    // Authentic Vietnamese campus traffic & directional street signboards (P.130 Cấm dừng xe và đỗ xe!)
    const signNoStopLeft = buildStreetSign({ kind: 'no_stopping', poleMat: outdoorChromeMat });
    signNoStopLeft.position.set(-11.6, 0, 24.9);
    signNoStopLeft.rotation.y = Math.PI - 0.12;
    const signNoStopRight = buildStreetSign({ kind: 'no_stopping', poleMat: outdoorChromeMat });
    signNoStopRight.position.set(3.2, 0, 24.9);
    signNoStopRight.rotation.y = Math.PI + 0.14;
    const signDir = buildStreetSign({ kind: 'direction', poleMat: outdoorChromeMat });
    signDir.position.set(-4.2, 0, 25.0);
    signDir.rotation.y = Math.PI + 0.15;
    const signPark = buildStreetSign({ kind: 'parking', poleMat: outdoorChromeMat });
    signPark.position.set(8.3, 0, 19.2);
    signPark.rotation.y = Math.PI - 0.18;
    scene.add(signNoStopLeft, signNoStopRight, signDir, signPark);

    // Illuminated campus drink vending machine + twin stainless recycling bin on plaza sidewalk
    const vendingRig = buildCampusVendingAndBin({
      steelMat: outdoorSteelMat,
      chromeMat: outdoorChromeMat,
      isDark: isDarkInit,
    });
    vendingRig.group.position.set(-20.6, 0, 19.2);
    vendingRig.group.rotation.y = Math.PI * 0.45;
    scene.add(vendingRig.group);
    const vendingDispMat = vendingRig.dispMat;

    // Architectural wooden & steel campus courtyard benches
    [
      { x: -11.5, z: 18.8, rotY: 0 },
      { x: -2.2, z: 18.8, rotY: 0 },
      { x: 6.2, z: 18.8, rotY: 0 },
      { x: -12.0, z: 36.2, rotY: Math.PI },
      { x: 4.5, z: 36.2, rotY: Math.PI },
    ].forEach((b) => {
      const bench = buildCampusBench({ woodMat: outdoorWoodMat, steelMat: outdoorSteelMat });
      bench.position.set(b.x, 0, b.z);
      bench.rotation.y = b.rotY;
      scene.add(bench);
    });

    // Student bicycle parking rack with 3 parked bicycles outside CỬA SỔ / Receptionist plaza
    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.05, 0.45), outdoorSteelMat);
    rackBase.position.set(10.8, 0.025, 19.2);
    scene.add(rackBase);
    [
      { x: 9.8, col: 0xdc2626, rot: 1.52 },
      { x: 10.75, col: 0x2563eb, rot: 1.62 },
      { x: 11.7, col: 0x059669, rot: 1.48 },
    ].forEach((bk) => {
      const bike = buildParkedBike({ frameColor: bk.col, steelMat: outdoorSteelMat });
      bike.position.set(bk.x, 0, 19.2);
      bike.rotation.y = bk.rot;
      scene.add(bike);
    });

    // Sleek parked sedans with mirrors, grilles & Vietnamese license plates along campus avenue!
    const carGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.1, metalness: 0.2 });
    const carHeadLightMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffe4a0,
      emissiveIntensity: isDarkInit ? 1.8 : 0.1,
    });
    const carTailLightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: isDarkInit ? 1.5 : 0.15,
    });
    [
      { x: -14.5, z: 32.5, rotY: 0, col: 0xe2e8f0, plate: '29A-686.88' },
      { x: -3.2, z: 32.5, rotY: 0, col: 0x1e3a5f, plate: '30G-204.59' },
      { x: 10.5, z: 28.0, rotY: Math.PI, col: 0x94a3b8, plate: '29H-512.09' },
    ].forEach((car) => {
      const c = buildParkedCar({
        bodyColor: car.col,
        glassMat: carGlassMat,
        headLightMat: carHeadLightMat,
        tailLightMat: carTailLightMat,
        plateText: car.plate,
      });
      c.position.set(car.x, -0.055, car.z);
      c.rotation.y = car.rotY;
      scene.add(c);
    });

    // Architectural garden bollard lamps + tall 4.4m modern street lamps lining the avenue
    const bollardGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffefd0,
      emissive: 0xffcf80,
      emissiveIntensity: isDarkInit ? 1.8 : 0.12,
      roughness: 0.2,
    });
    const bollardPoleMat = outdoorSteelMat;
    [
      [13.4, 17.6], [19.0, 17.6], [13.4, 22.8], [19.0, 22.8],
    ].forEach(([bx, bz]) => {
      const bg = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.72, 12), bollardPoleMat);
      post.position.y = 0.36;
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.14, 12), bollardGlowMat);
      lens.position.y = 0.78;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.04, 12), bollardPoleMat);
      cap.position.y = 0.87;
      bg.add(post, lens, cap);
      bg.position.set(bx, 0, bz);
      scene.add(bg);
    });

    // Tall modern campus street lamps along both sides of the avenue
    [
      { x: -18, z: 24.8, rotY: -Math.PI / 2 },
      { x: -6, z: 24.8, rotY: -Math.PI / 2 },
      { x: 6, z: 24.8, rotY: -Math.PI / 2 },
      { x: 22, z: 24.8, rotY: -Math.PI / 2 },
      { x: -12, z: 35.6, rotY: Math.PI / 2 },
      { x: 2, z: 35.6, rotY: Math.PI / 2 },
      { x: 18, z: 35.6, rotY: Math.PI / 2 },
    ].forEach((sl) => {
      const lamp = buildStreetLamp({ poleMat: bollardPoleMat, glowMat: bollardGlowMat });
      lamp.position.set(sl.x, 0, sl.z);
      lamp.rotation.y = sl.rotY;
      scene.add(lamp);
    });

    // Real alpha-tested leafy branch trees (rich silhouetted foliage + 3 Phượng vĩ blossom trees!)
    [
      { x: -22.5, z: 21.5, kind: 'green' },
      { x: -15.5, z: 22.8, kind: 'blossom' },
      { x: -8.2, z: 22.0, kind: 'sunlit' },
      { x: 0.5, z: 22.6, kind: 'green' },
      { x: 8.2, z: 23.0, kind: 'blossom' },
      { x: 22.5, z: 22.5, kind: 'sunlit' },
      { x: -21.5, z: 37.5, kind: 'green' },
      { x: -9.5, z: 37.8, kind: 'sunlit' },
      { x: 9.5, z: 37.8, kind: 'blossom' },
      { x: 21.5, z: 37.5, kind: 'green' },
      { x: -16, z: -23, kind: 'sunlit' },
      { x: 12, z: -23, kind: 'green' },
    ].forEach((tSpec, idx) => {
      const leafCardMat =
        tSpec.kind === 'blossom'
          ? leafCardBlossom
          : tSpec.kind === 'sunlit'
          ? leafCardSunlit
          : leafCardGreen;
      const tg = buildOrganicTree({
        trunkMat,
        leafCardMat,
        seed: idx,
      });
      tg.position.set(tSpec.x, 0, tSpec.z);
      scene.add(tg);
    });

    // 3D. Compact Enclosed U-Shaped PTIT Campus Courtyard with 3D Balcony Railings, AC Units & Entrance Canopy!
    const facadeCreamTex = createBuildingFacadeTextures(isDarkInit, 'cream', maxAniso, {
      repeatX: 3,
      repeatY: 2,
    });
    const facadeTerraTex = createBuildingFacadeTextures(isDarkInit, 'terracotta', maxAniso, {
      repeatX: 3,
      repeatY: 1.5,
    });
    const facadeModernTex = createBuildingFacadeTextures(isDarkInit, 'modern', maxAniso, {
      repeatX: 3,
      repeatY: 1.5,
    });

    const makeFacadeMat = (texSet) =>
      new THREE.MeshStandardMaterial({
        map: texSet.map,
        emissive: 0xffffff,
        emissiveMap: texSet.emissiveMap,
        emissiveIntensity: isDarkInit ? 1.05 : 0.0,
        roughness: 0.62,
        metalness: 0.14,
      });

    const facadeMats = {
      cream: makeFacadeMat(facadeCreamTex),
      terracotta: makeFacadeMat(facadeTerraTex),
      modern: makeFacadeMat(facadeModernTex),
    };
    const buildingTrimMat = new THREE.MeshStandardMaterial({
      color: isDarkInit ? 0x334155 : 0xe5dfd4,
      roughness: 0.82,
    });
    const buildingRoofMat = new THREE.MeshStandardMaterial({
      color: isDarkInit ? 0x1e293b : 0x64748b,
      roughness: 0.86,
    });

    [
      // Center flagship Tòa A2 (taller 24m tower + entrance glass canopy + balcony railings + AC units + telecom mast!)
      { x: 0, z: 45, w: 50, h: 24.0, d: 11.5, style: 'cream', rotY: 0, banner: 'PTIT • TÒA NHÀ A2', bannerY: 16.0, canopy: true },
      // 1 large continuous enclosing wing on the Left (-X)
      { x: -31.5, z: 26, w: 13.5, h: 18.0, d: 49, style: 'terracotta', rotY: 0, banner: null, canopy: false },
      // 1 large continuous enclosing wing on the Right (+X)
      { x: 31.5, z: 26, w: 13.5, h: 18.0, d: 49, style: 'modern', rotY: 0, banner: null, canopy: false },
      // Neat rear campus wing behind the library (-Z)
      { x: 0, z: -34, w: 46, h: 15.0, d: 10.5, style: 'cream', rotY: Math.PI, banner: null, canopy: false },
    ].forEach((b) => {
      const bldg = buildCampusBuilding({
        w: b.w,
        h: b.h,
        d: b.d,
        facadeMat: facadeMats[b.style],
        trimMat: buildingTrimMat,
        roofMat: buildingRoofMat,
        metalMat: outdoorSteelMat,
        bannerText: b.banner,
        bannerY: b.bannerY,
        hasEntranceCanopy: b.canopy,
      });
      bldg.position.set(b.x, 0, b.z);
      bldg.rotation.y = b.rotY;
      scene.add(bldg);
    });

    // 4. INTERIOR HONED LIMESTONE / TERRAZZO TILED FLOOR (Physical clearcoat sheen + bump + roughness!)
    const floorTexSet = createTiledFloorTextures(isDarkInit, maxAniso);
    const floorMat = new THREE.MeshPhysicalMaterial({
      map: floorTexSet.map,
      bumpMap: floorTexSet.bumpMap,
      bumpScale: 0.008,
      roughnessMap: floorTexSet.roughnessMap,
      roughness: 0.78,
      metalness: 0.04,
      clearcoat: 0.26,
      clearcoatRoughness: 0.34,
    });
    const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(40.2, 28.2), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = true;
    floorMesh.frustumCulled = false;
    scene.add(floorMesh);

    // Real woven ribbed architectural zone carpets (bump-mapped loop-pile carpet tiles!)
    const carpetTexSet = createCarpetTextures('#ffffff', maxAniso);
    const zonePads = {};
    const zoneSpecs = [
      { key: 'PTIT_PC', x: -14.8, z: -8.4, w: 6.9, d: 9.8, light: 0xcbe0f0, dark: 0x1b2d4d },
      { key: 'PC_12', x: 0.7, z: -11.3, w: 20.8, d: 3.1, light: 0xd2d7f0, dark: 0x222650 },
      { key: 'GHE_DON', x: -5.9, z: 4.4, w: 23.6, d: 11.1, light: 0xcfe4d3, dark: 0x153324 },
      { key: 'CUA_SO', x: -5.9, z: 12.6, w: 24.6, d: 2.4, light: 0xe3d6ee, dark: 0x2e1a48 },
    ];
    zoneSpecs.forEach((zs) => {
      const mat = new THREE.MeshStandardMaterial({
        map: carpetTexSet.map,
        bumpMap: carpetTexSet.bumpMap,
        bumpScale: 0.015,
        color: isDarkInit ? zs.dark : zs.light,
        roughness: 0.96,
        transparent: true,
        opacity: isDarkInit ? 0.54 : 0.48,
      });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(zs.w, 0.014, zs.d), mat);
      pad.position.set(zs.x, 0.007, zs.z);
      pad.receiveShadow = true;
      pad.frustumCulled = false;
      scene.add(pad);
      zonePads[zs.key] = { mat, light: zs.light, dark: zs.dark };
    });

    // Warm golden sunlight shafts cast through panoramic CỬA SỔ onto floor + angled Volumetric God-Rays + floating dust motes!
    const sunbeamMat = new THREE.MeshBasicMaterial({
      map: createSunbeamFloorTexture(),
      transparent: true,
      opacity: isDarkInit ? 0 : 0.76,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sunbeamFloor = new THREE.Mesh(new THREE.PlaneGeometry(24.6, 7.6), sunbeamMat);
    sunbeamFloor.rotation.x = -Math.PI / 2;
    sunbeamFloor.position.set(-5.9, 0.022, 10.1);
    sunbeamFloor.renderOrder = 2;
    sunbeamFloor.frustumCulled = false;
    scene.add(sunbeamFloor);

    // Subtle angled volumetric sunbeams streaming diagonally from panoramic window (interior atmosphere!)
    const godRayGroup = new THREE.Group();
    const godRayMat = new THREE.MeshBasicMaterial({
      map: createVolumetricGodRayTexture(),
      transparent: true,
      opacity: isDarkInit ? 0 : 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    [-15.2, -9.0, -2.8, 3.4].forEach((gx) => {
      const ray = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 6.2), godRayMat);
      ray.position.set(gx, 2.05, 11.45);
      ray.rotation.x = 0.62;
      ray.rotation.y = 0.08;
      ray.renderOrder = 4;
      ray.frustumCulled = false;
      godRayGroup.add(ray);
    });
    godRayGroup.visible = false; // Visible when inside room (Seat POV / FPS) so overview stays crisp!
    scene.add(godRayGroup);

    // Floating sunlit dust motes drifting softly inside the room (subtle cinematic GTA6/UE5 feel!)
    const moteCount = 140;
    const motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i += 1) {
      motePositions[i * 3] = -18 + ((i * 73.13) % 36);
      motePositions[i * 3 + 1] = 0.7 + ((i * 19.37) % 3.1);
      motePositions[i * 3 + 2] = -12 + ((i * 41.79) % 25);
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
    const moteMat = new THREE.PointsMaterial({
      map: createDustMoteTexture(),
      size: 0.075,
      transparent: true,
      opacity: isDarkInit ? 0.22 : 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const dustMotes = new THREE.Points(moteGeo, moteMat);
    dustMotes.visible = false;
    dustMotes.frustumCulled = false;
    scene.add(dustMotes);

    // 5. SHARED ARCHITECTURAL PBR MATERIALS (Physical satin clearcoat on wood -> zero plastic look!)
    const wallMat = new THREE.MeshStandardMaterial({
      map: createPlasterWallTexture(isDarkInit, maxAniso),
      roughness: 0.88,
      metalness: 0.02,
    });
    const wallCapMat = new THREE.MeshStandardMaterial({
      color: isDarkInit ? 0x1e293b : 0x3b3834,
      roughness: 0.6,
    });
    const woodTexSet = createWoodTextures(false, maxAniso);
    const darkWoodTexSet = createWoodTextures(true, maxAniso);
    const woodMat = new THREE.MeshPhysicalMaterial({
      map: woodTexSet.map,
      bumpMap: woodTexSet.bumpMap,
      bumpScale: 0.008,
      roughnessMap: woodTexSet.roughnessMap,
      roughness: 0.68,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.44,
    });
    const darkWoodMat = new THREE.MeshPhysicalMaterial({
      map: darkWoodTexSet.map,
      bumpMap: darkWoodTexSet.bumpMap,
      bumpScale: 0.009,
      roughnessMap: darkWoodTexSet.roughnessMap,
      roughness: 0.7,
      metalness: 0.03,
      clearcoat: 0.12,
      clearcoatRoughness: 0.46,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x252b34, metalness: 0.7, roughness: 0.34 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd0d7e0, metalness: 0.88, roughness: 0.2 });
    const shellMat = new THREE.MeshStandardMaterial({ color: 0x2a303a, roughness: 0.56, metalness: 0.22 });
    const quartzMat = new THREE.MeshStandardMaterial({ color: 0xefe9df, roughness: 0.36, metalness: 0.04 });
    const outletMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.48, metalness: 0.28 });
    const outletLedMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb99156, metalness: 0.78, roughness: 0.28 });

    // Màn chắn KÍN ĐẶC 100% KHÔNG NHÌN XUYÊN với họa tiết nỉ tiêu âm kiến trúc!
    const opaqueDividerMat = new THREE.MeshStandardMaterial({
      map: createAcousticPanelTexture(maxAniso),
      roughness: 0.9,
      metalness: 0.04,
      transparent: false,
      opacity: 1.0,
    });

    // 6. PERIMETER WALLS (40m x 28m) + ARCHITECTURAL DETAILS
    const wallH = 4.2;
    const addWall = (w, h, d, x, y, z, mat = wallMat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };

    addWall(40.4, wallH, 0.38, 0, wallH / 2, -14.0);
    addWall(40.44, 0.12, 0.42, 0, wallH + 0.06, -14.0, wallCapMat);
    addWall(0.38, wallH, 28.38, -20.0, wallH / 2, 0);
    addWall(0.42, 0.12, 28.42, -20.0, wallH + 0.06, 0, wallCapMat);
    addWall(0.38, wallH, 28.38, 20.0, wallH / 2, 0);
    addWall(0.42, 0.12, 28.42, 20.0, wallH + 0.06, 0, wallCapMat);

    // Rich walnut architectural wainscot + subtle brass top trim along interior walls
    addWall(39.6, 0.95, 0.05, 0, 0.475, -13.78, darkWoodMat);
    addWall(39.6, 0.03, 0.07, 0, 0.96, -13.77, brassMat);
    addWall(0.05, 0.95, 27.6, -19.78, 0.475, 0, darkWoodMat);
    addWall(0.07, 0.03, 27.6, -19.77, 0.96, 0, brassMat);
    addWall(0.05, 0.95, 27.6, 19.78, 0.475, 0, darkWoodMat);
    addWall(0.07, 0.03, 27.6, 19.77, 0.96, 0, brassMat);

    // Structural pilasters along back wall
    [-14, -5, 4, 13].forEach((px) => {
      addWall(0.36, wallH, 0.22, px, wallH / 2, -13.76, wallMat);
    });

    // Architectural framed wall signage / library posters
    const addFramedArt = (x, y, z, rotY, title, subtitle, accent) => {
      const g = new THREE.Group();
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.32, 0.045), darkWoodMat);
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(1.96, 1.18),
        new THREE.MeshStandardMaterial({ map: createWallArtTexture(title, subtitle, accent), roughness: 0.48 })
      );
      art.position.z = 0.025;
      g.add(frame, art);
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      scene.add(g);
    };
    addFramedArt(-9.5, 2.55, -13.76, 0, 'PTIT STUDY HUB', 'Không gian học tập yên tĩnh 24/7', '#c8102e');
    addFramedArt(8.5, 2.55, -13.76, 0, 'QUIET ZONE', '100% vị trí trang bị ổ cắm điện', '#0284c7');
    addFramedArt(-19.75, 2.55, 4.4, Math.PI / 2, 'KHU TỰ HỌC', 'Giữ gìn không gian chung văn minh', '#059669');

    // Modern round library wall clock on center back wall
    const wallClock = buildWallClock({ frameMat: steelMat, chromeMat });
    wallClock.position.set(0, 2.95, -13.78);
    scene.add(wallClock);

    // Sleek Receptionist backlit architectural feature signboard (mounted on wall behind Receptionist facing -Z!)
    const recSignTex = createSignboardTexture('SEATPTIT LIBRARY', 'HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG', {
      bg: '#141a26',
      accent: '#c8102e',
    });
    const recSignMat = new THREE.MeshStandardMaterial({
      map: recSignTex,
      emissive: 0x334155,
      emissiveIntensity: 0.22,
      roughness: 0.32,
    });
    const recSignBoard = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.96, 0.06), recSignMat);
    recSignBoard.position.set(10.2, 2.68, 13.76);
    recSignBoard.rotation.y = Math.PI;
    scene.add(recSignBoard);

    // Front (+Z = +14.0) Wall + Panoramic CỬA SỔ + Top Architectural Roller-Blind Valance
    addWall(1.7, wallH, 0.38, -19.15, wallH / 2, 14.0);
    addWall(24.8, 0.78, 0.38, -5.9, 0.39, 14.0);
    addWall(24.8, 0.06, 0.46, -5.9, 0.8, 14.0, quartzMat); // Polished stone window sill
    addWall(24.8, 0.42, 0.38, -5.9, wallH - 0.21, 14.0);
    addWall(24.8, 0.12, 0.42, -5.9, wallH + 0.06, 14.0, wallCapMat);
    // Sleek dark roller-blind valance box tucked along top interior edge of panoramic window
    addWall(24.6, 0.14, 0.16, -5.9, 3.74, 13.78, steelMat);

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.16,
      roughness: 0.04,
      metalness: 0.1,
      reflectivity: 0.7,
    });
    const glassPane = new THREE.Mesh(new THREE.BoxGeometry(24.6, 2.98, 0.04), glassMat);
    glassPane.position.set(-5.9, 2.3, 14.0);
    glassPane.frustumCulled = false;
    scene.add(glassPane);

    // Architectural dark aluminum mullions + horizontal transom + sleek partially-pulled Venetian blind slats!
    const blindSlatMat = new THREE.MeshStandardMaterial({ color: 0xc8c2b8, roughness: 0.55, metalness: 0.2 });
    for (let mx = -18.25; mx <= 6.55; mx += 3.1) {
      addWall(0.09, 3.0, 0.22, mx, 2.3, 14.0, steelMat);
      // Chrome locking window latch handle on every alternate mullion
      const latch = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.04), chromeMat);
      latch.position.set(mx + 0.05, 1.48, 13.86);
      scene.add(latch);
    }
    addWall(24.6, 0.06, 0.18, -5.9, 3.25, 14.0, steelMat);
    // 4 sleek thin horizontal venetian blind slats tucked naturally beneath the top roller valance
    for (let bi = 0; bi < 4; bi += 1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.012, 0.045), blindSlatMat);
      slat.position.set(-5.9, 3.63 - bi * 0.055, 13.82);
      slat.rotation.x = 0.25;
      scene.add(slat);
    }

    // Wall behind Receptionist + CỬA RA VÀO (X: +14.2..+18.2)
    addWall(7.7, wallH, 0.38, 10.35, wallH / 2, 14.0);
    addWall(7.74, 0.12, 0.42, 10.35, wallH + 0.06, 14.0, wallCapMat);
    addWall(4.0, 0.95, 0.38, 16.2, wallH - 0.475, 14.0);
    addWall(4.04, 0.12, 0.42, 16.2, wallH + 0.06, 14.0, wallCapMat);
    addWall(1.8, wallH, 0.38, 19.1, wallH / 2, 14.0);
    addWall(1.84, 0.12, 0.42, 19.1, wallH + 0.06, 14.0, wallCapMat);

    // Aluminum doorway frame + Glowing green EXIT sign + Corner red steel Fire Extinguisher!
    addWall(0.1, 3.25, 0.42, 14.22, 1.625, 14.0, steelMat);
    addWall(0.1, 3.25, 0.42, 18.18, 1.625, 14.0, steelMat);
    addWall(4.04, 0.1, 0.42, 16.2, 3.25, 14.0, steelMat);

    const exitSign = buildExitSign();
    exitSign.position.set(16.2, 3.48, 13.78);
    exitSign.rotation.y = Math.PI;
    scene.add(exitSign);

    const extinguisher = buildFireExtinguisher({ chromeMat });
    extinguisher.position.set(18.65, 0, 13.52);
    extinguisher.rotation.y = -0.6;
    scene.add(extinguisher);

    // Detailed woven ribbed crimson "SEAT PTIT • WELCOME" entrance mat with beveled rubber rim!
    const welcomeMatTex = createWelcomeMatTexture(maxAniso);
    const welcomeMat = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.022, 1.35),
      [
        steelMat, steelMat,
        new THREE.MeshStandardMaterial({
          map: welcomeMatTex,
          bumpMap: carpetTexSet.bumpMap,
          bumpScale: 0.015,
          roughness: 0.95,
        }),
        steelMat, steelMat, steelMat,
      ]
    );
    welcomeMat.position.set(16.2, 0.012, 13.22);
    welcomeMat.receiveShadow = true;
    scene.add(welcomeMat);

    // True hinge-pivoted architectural double glass entrance doors (ZERO floating/broken look!)
    const entranceDoors = buildArchitecturalEntranceDoors({
      centerX: 16.2,
      wallZ: 14.0,
      openingW: 3.88,
      doorH: 3.16,
      openAngle: 0.48,
      glassMat,
      frameMat: steelMat,
      chromeMat,
    });
    scene.add(entranceDoors);

    // 100% SEALED CEILING SLAB (flush at y = 4.22m on top of 4.2m walls -> ZERO corner gaps!) + Cove Molding + Pendant Lights
    const ceilingGroup = new THREE.Group();
    ceilingGroup.visible = false;
    const ceilingSlabMat = new THREE.MeshStandardMaterial({
      color: isDarkInit ? 0x263144 : 0xe4ddd1,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    // Oversized 41.8m x 29.8m slab seals ALL 4 perimeter walls & corners 100% airtight!
    const ceilingSlab = new THREE.Mesh(new THREE.PlaneGeometry(41.8, 29.8), ceilingSlabMat);
    ceilingSlab.rotation.x = Math.PI / 2;
    ceilingSlab.position.set(0, 4.22, 0);
    ceilingSlab.frustumCulled = false;
    ceilingGroup.add(ceilingSlab);

    // Emissive warm LED material (only true LED emitters exceed bloom threshold 1.45!)
    const warmLedMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d6,
      emissive: 0xffd599,
      emissiveIntensity: isDarkInit ? 1.85 : 1.15,
      roughness: 0.2,
    });
    const coveLedMat = new THREE.MeshStandardMaterial({
      color: 0xffefd2,
      emissive: 0xffcc88,
      emissiveIntensity: isDarkInit ? 1.55 : 0.65,
      roughness: 0.3,
    });

    // Interior perimeter recessed architectural ceiling cove/soffit sealing all 4 wall-ceiling junctions!
    const coveSpecs = [
      [40.4, 0.22, 0.62, 0, 4.11, -13.72],
      [40.4, 0.22, 0.62, 0, 4.11, 13.72],
      [0.62, 0.22, 28.4, -19.72, 4.11, 0],
      [0.62, 0.22, 28.4, 19.72, 4.11, 0],
    ];
    coveSpecs.forEach(([w, h, d, x, y, z]) => {
      const soffit = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ceilingSlabMat);
      soffit.position.set(x, y, z);
      soffit.frustumCulled = false;
      ceilingGroup.add(soffit);
    });
    // Soft warm indirect LED cove glow strips along all 4 perimeter soffits
    [
      [38.8, 0.04, 0.04, 0, 4.03, -13.4],
      [38.8, 0.04, 0.04, 0, 4.03, 13.4],
      [0.04, 0.04, 26.8, -19.4, 4.03, 0],
      [0.04, 0.04, 26.8, 19.4, 4.03, 0],
    ].forEach(([w, h, d, x, y, z]) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), coveLedMat);
      strip.position.set(x, y, z);
      strip.frustumCulled = false;
      ceilingGroup.add(strip);
    });

    // Warm walnut acoustic ceiling beams sitting flush beneath the 4.22m slab
    for (let cx = -15; cx <= 15; cx += 5.0) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 27.6), darkWoodMat);
      beam.position.set(cx, 4.13, 0);
      beam.frustumCulled = false;
      ceilingGroup.add(beam);
    }

    // Sleek rounded linear architectural suspension pendant lights
    const rodGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.52, 8);
    const pendantBodyGeo = createRoundedRectExtrude(3.2, 0.16, 0.06, 0.075, 0.01);
    for (let lx = -14; lx <= 14; lx += 7) {
      [-7.2, 2.2, 10.2].forEach((lz) => {
        const housing = new THREE.Mesh(pendantBodyGeo, steelMat);
        housing.position.set(lx, 3.72, lz);
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.02, 0.11), warmLedMat);
        strip.rotation.x = Math.PI / 2;
        strip.position.set(lx, 3.68, lz);
        const rod1 = new THREE.Mesh(rodGeo, chromeMat);
        rod1.position.set(lx - 1.25, 3.98, lz);
        const rod2 = new THREE.Mesh(rodGeo, chromeMat);
        rod2.position.set(lx + 1.25, 3.98, lz);
        ceilingGroup.add(housing, strip, rod1, rod2);
      });
    }
    // Realistic ceiling HVAC square air-diffuser grilles + sleek white Wi-Fi AP discs with cyan status LED!
    [
      [-10, -2.5], [2.5, -2.5], [12, -2.5],
      [-10, 6.5], [2.5, 6.5], [12, 6.5],
    ].forEach(([dx, dz]) => {
      const diff = buildCeilingDiffuserAndWifi();
      diff.position.set(dx, 4.2, dz);
      ceilingGroup.add(diff);
    });
    const wifiMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const wifiLedMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    [[-7, 4.4], [10, 4.4]].forEach(([wx, wz]) => {
      const ap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.032, 18), wifiMat);
      ap.position.set(wx, 4.19, wz);
      const led = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.036, 10), wifiLedMat);
      led.position.set(wx + 0.04, 4.188, wz);
      ceilingGroup.add(ap, led);
    });
    scene.add(ceilingGroup);

    // 7. FURNITURE + CONTACT AO + COLLIDERS
    const screenMats = [0, 1, 2].map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: createMonitorScreenTexture(v),
          emissive: v === 1 ? 0x38bdf8 : 0x0ea5e9,
          emissiveIntensity: 0.22,
          roughness: 0.18,
        })
    );
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.32, metalness: 0.35 });
    const deskMatPad = new THREE.MeshStandardMaterial({ color: 0x1f2530, roughness: 0.88 });

    let monitorCounter = 0;
    const addMonitor = (x, y, z, rotY = 0, parent = scene) => {
      const g = new THREE.Group();
      const matPad = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.004, 0.28), deskMatPad);
      matPad.position.set(0.03, 0.002, 0.14);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.14), steelMat);
      foot.position.y = 0.008;
      const neck = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.19, 0.03), steelMat);
      neck.position.set(0, 0.105, -0.02);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.51, 0.305, 0.02), bezelMat);
      bezel.position.y = 0.285;
      bezel.castShadow = true;
      const display = new THREE.Mesh(
        new THREE.PlaneGeometry(0.485, 0.28),
        screenMats[monitorCounter % screenMats.length]
      );
      monitorCounter += 1;
      display.position.set(0, 0.285, 0.012);
      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.014, 0.12), bezelMat);
      kb.position.set(-0.02, 0.01, 0.17);
      const mouse = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.018, 0.09), bezelMat);
      mouse.position.set(0.22, 0.012, 0.17);
      g.add(matPad, foot, neck, bezel, display, kb, mouse);
      g.position.set(x, y, z);
      g.rotation.y = rotY;
      parent.add(g);
    };

    const addWarmLamp = (x, y, z) => {
      const lg = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.02, 14), brassMat);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.39, 8), steelMat);
      stem.position.y = 0.195;
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.098, 0.125, 16), steelMat);
      shade.position.y = 0.39;
      const brassCap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.03, 10), brassMat);
      brassCap.position.y = 0.45;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), warmLedMat);
      bulb.position.y = 0.34;
      lg.add(base, stem, shade, brassCap, bulb);
      lg.position.set(x, y, z);
      scene.add(lg);
    };

    // Realistic desktop power hub with crisp printed 3-prong sockets, USB-A/USB-C & red rocker switch!
    const outletGeo = new THREE.BoxGeometry(0.165, 0.022, 0.068);
    const outletTopTex = createPowerOutletTopTexture();
    const outletMultiMat = [
      outletMat,
      outletMat,
      new THREE.MeshStandardMaterial({ map: outletTopTex, roughness: 0.42, metalness: 0.2 }),
      outletMat,
      outletMat,
      outletMat,
    ];
    const addOutlet = (x, y, z, rotY = 0) => {
      const m = new THREE.Mesh(outletGeo, outletMultiMat);
      m.position.set(x, y, z);
      m.rotation.y = rotY;
      scene.add(m);
    };

    // 7A. PTIT PC (24 ghế — 3 bàn dài + 24 PC + ổ điện + Contact AO)
    const ptitTableGeo = createRoundedRectExtrude(5.9, 0.96, 0.18, 0.06, 0.012);
    const ptitTableZs = [-11.6, -8.4, -5.2];
    const ptitColXs = [-16.9, -15.5, -14.1, -12.7];
    ptitTableZs.forEach((tz) => {
      const top = new THREE.Mesh(ptitTableGeo, woodMat);
      top.position.set(-14.8, 0.74, tz);
      top.castShadow = true;
      top.receiveShadow = true;
      top.frustumCulled = false;
      scene.add(top);
      addRectAO(-14.8, tz, 5.9, 0.96);
      addCollider(-14.8, tz, 5.9, 0.96);

      [-2.65, 0, 2.65].forEach((ox) => {
        const leg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, 0.72, 12), steelMat);
        leg1.position.set(-14.8 + ox, 0.36, tz - 0.38);
        const leg2 = leg1.clone();
        leg2.position.z = tz + 0.38;
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.78, 10), steelMat);
        bar.rotation.x = Math.PI / 2;
        bar.position.set(-14.8 + ox, 0.16, tz);
        scene.add(leg1, leg2, bar);
      });

      const spine = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.28, 0.045), darkWoodMat);
      spine.position.set(-14.8, 0.91, tz);
      scene.add(spine);

      ptitColXs.forEach((mx) => {
        addMonitor(mx, 0.77, tz - 0.18, Math.PI);
        addMonitor(mx, 0.77, tz + 0.18, 0);
        addOutlet(mx + 0.34, 0.78, tz - 0.06, 0);
        addOutlet(mx - 0.34, 0.78, tz + 0.06, 0);
      });
    });

    // 7B. KHU BÀN ĐÔI 12 CHỖ (6 cặp đối nhau) — VÁCH NGĂN TIÊU ÂM KÍN ĐẶC 100%!
    const podDeskGeo = createRoundedRectExtrude(1.12, 1.56, 0.18, 0.06, 0.012);
    [-7.8, -4.4, -1.0, 2.4, 5.8, 9.2].forEach((px) => {
      const desk = new THREE.Mesh(podDeskGeo, woodMat);
      desk.position.set(px, 0.74, -11.3);
      desk.castShadow = true;
      desk.receiveShadow = true;
      desk.frustumCulled = false;
      scene.add(desk);
      addRectAO(px, -11.3, 1.12, 1.56);
      addCollider(px, -11.3, 1.12, 1.56);

      [-0.64, 0.64].forEach((oz) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.72, 0.05), steelMat);
        leg.position.set(px, 0.36, -11.3 + oz);
        scene.add(leg);
      });

      // Vách ngăn ĐỤC 100% bo tròn mềm mại phía trên (không vuông vức!)
      const roundedDividerGeo = createRoundedRectExtrude(1.48, 0.62, 0.11, 0.054, 0.012);
      roundedDividerGeo.rotateX(Math.PI / 2);
      roundedDividerGeo.rotateY(Math.PI / 2);
      const solidPanel = new THREE.Mesh(roundedDividerGeo, opaqueDividerMat);
      solidPanel.position.set(px, 1.07, -11.3);
      solidPanel.castShadow = true;
      solidPanel.receiveShadow = true;
      const topTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.32, 10), darkWoodMat);
      topTrim.rotation.x = Math.PI / 2;
      topTrim.position.set(px, 1.385, -11.3);
      scene.add(solidPanel, topTrim);

      addWarmLamp(px - 0.28, 0.77, -11.75);
      addWarmLamp(px + 0.28, 0.77, -10.85);
      addOutlet(px - 0.16, 0.78, -11.3, Math.PI / 2);
      addOutlet(px + 0.16, 0.78, -11.3, Math.PI / 2);
    });

    // 7C. 6 KỆ SÁCH RỘNG XOAY NGANG 90° — ĐẦY ĐỦ 5 TẦNG SÁCH 3D (1 MERGED MESH/KỆ = SIÊU MƯỢT & 100% HIỂN THỊ MỌI GPU!)
    BOOKSHELF_POSITIONS.forEach(({ x, z }, idx) => {
      const shelf = buildDetailedBookshelf(idx, {
        darkWoodMat,
        woodMat,
        brassMat,
        length: BOOKSHELF_LENGTH,
      });
      shelf.position.set(x, 0, z);
      shelf.rotation.y = Math.PI / 2;
      scene.add(shelf);
      addRectAO(x, z, BOOKSHELF_LENGTH, 0.8);
      addCollider(x, z, BOOKSHELF_LENGTH + 0.12, 0.78);
    });

    // 7D. KHU GHẾ ĐƠN (96 GHẾ) -> 3 DÃY BÀN ĐÔI TÁCH TRÁI - PHẢI (chân ống thép tròn thanh thoát!)
    const splitRoundedTableGeo = createRoundedRectExtrude(10.2, 1.04, 0.34, 0.062, 0.014);
    const longLegGeo = new THREE.CylinderGeometry(0.028, 0.022, 0.72, 12);
    const longCrossGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.78, 10);
    longCrossGeo.rotateX(Math.PI / 2);
    const halfLegOffsets = [-4.4, -1.47, 1.47, 4.4];

    SINGLE_BANK_ZS.forEach((tz) => {
      SINGLE_HALF_TABLES.forEach((half) => {
        const top = new THREE.Mesh(splitRoundedTableGeo, woodMat);
        top.position.set(half.x, 0.74, tz);
        top.castShadow = true;
        top.receiveShadow = true;
        top.frustumCulled = false;
        scene.add(top);
        addRectAO(half.x, tz, half.width, 1.04);
        addCollider(half.x, tz, half.width, 1.04);

        halfLegOffsets.forEach((ox) => {
          const lx = half.x + ox;
          const l1 = new THREE.Mesh(longLegGeo, steelMat);
          l1.position.set(lx, 0.36, tz - 0.38);
          const l2 = l1.clone();
          l2.position.z = tz + 0.38;
          const bar = new THREE.Mesh(longCrossGeo, steelMat);
          bar.position.set(lx, 0.16, tz);
          scene.add(l1, l2, bar);
        });

        half.cols.forEach((sx) => {
          addOutlet(sx, 0.78, tz, 0);
        });
      });
    });

    // 7E. KHU ĐỐI DIỆN CỬA SỔ — Bàn dài liền bo góc + 16 ổ điện + Contact AO
    const winDeskGeo = createRoundedRectExtrude(23.2, 0.72, 0.22, 0.06, 0.012);
    const winDesk = new THREE.Mesh(winDeskGeo, woodMat);
    winDesk.position.set(-5.9, 0.74, 13.18);
    winDesk.castShadow = true;
    winDesk.receiveShadow = true;
    winDesk.frustumCulled = false;
    scene.add(winDesk);
    addRectAO(-5.9, 13.18, 23.2, 0.76);
    addCollider(-5.9, 13.18, 23.2, 0.76);

    for (let wx = -16.8; wx <= 5.2; wx += 3.65) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.5), steelMat);
      leg.position.set(wx, 0.36, 13.18);
      scene.add(leg);
    }
    for (let i = 0; i < 16; i += 1) {
      addOutlet(-16.5 + i * 1.41, 0.78, 13.42, 0);
    }

    // 7E-bis. ĐỒ DÙNG HỌC TẬP RẢI RÁC TỰ NHIÊN TẠI MỌI KHU (Cặp sách, Bút, Vở lò xo, Giấy A4, Sách, Tẩy, Thước kẻ, Compa, Cốc nước, Chậu cây mini)
    const deskY = 0.772;
    const placeDeskItem = (obj, x, z, rotY = 0, y = deskY) => {
      obj.position.set(x, y, z);
      obj.rotation.y = rotY;
      scene.add(obj);
    };
    const placeFloorItem = (obj, x, z, rotY = 0) => {
      obj.position.set(x, 0, z);
      obj.rotation.y = rotY;
      scene.add(obj);
    };

    // --- KHU 1: PTIT PC (24 ghế, 3 bàn dài tại z = -11.6, -8.4, -5.2) ---
    // Bàn 1 (z = -11.6)
    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), -17.46, -11.84, 0);
    placeDeskItem(buildSpiralNotebook({ coverColor: 0x0f766e }), -14.8, -11.32, 0.14);
    placeDeskItem(buildDeskPen({ color: 0x2563eb, chromeMat }), -14.66, -11.3, 0.52);
    placeDeskItem(buildMiniDeskPlant({ potColor: 0xe7dfd3, leafMat1, leafMat2 }), -12.16, -11.86, 0.5);
    // Bàn 2 (z = -8.4)
    placeDeskItem(buildLoosePapers(), -16.2, -8.12, -0.1);
    placeDeskItem(buildDeskRuler({ variant: 'clear' }), -16.16, -8.06, 0.25);
    placeDeskItem(buildDeskCompass({ chromeMat }), -16.33, -8.17, 0.9);
    placeDeskItem(buildDeskBook({ coverColor: 0x1e3a8a, open: false }), -13.4, -8.68, 0.16);
    placeDeskItem(buildDeskEraser(), -13.24, -8.66, -0.3);
    placeDeskItem(buildDeskWaterCup({ style: 'mug' }), -12.14, -8.14, 0.6);
    // Bàn 3 (z = -5.2)
    placeDeskItem(buildDeskBook({ coverColor: 0x991b1b, open: false }), -17.46, -4.94, -0.12);
    placeDeskItem(buildDeskPen({ color: 0x111827, chromeMat }), -17.34, -4.92, 0.4);
    placeDeskItem(buildDeskRuler({ variant: 'wood' }), -14.8, -5.48, -0.18);
    placeDeskItem(buildDeskEraser(), -14.66, -5.45, 0.22);
    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), -13.4, -4.94, 0);
    // Balo sinh viên đặt gọn cạnh chân bàn khu PTIT PC
    placeFloorItem(buildStudentBackpack({ color: 0x1e3a5f, accentColor: 0x0f172a }), -17.52, -8.4, -Math.PI / 2 + 0.15);
    placeFloorItem(buildStudentBackpack({ color: 0x7f1d1d, accentColor: 0x1e293b }), -12.02, -5.2, Math.PI / 2 - 0.18);

    // --- KHU 2: BÀN ĐÔI 12 CHỖ (6 cụm tại z = -11.3, x = -7.8, -4.4, -1.0, 2.4, 5.8, 9.2) ---
    placeDeskItem(buildSpiralNotebook({ coverColor: 0x1d4ed8 }), -8.12, -11.02, 1.42);
    placeDeskItem(buildDeskPen({ color: 0x1d4ed8, chromeMat }), -8.02, -10.9, 1.9);
    placeDeskItem(buildDeskWaterCup({ style: 'mug' }), -7.48, -11.58, -0.6);
    placeDeskItem(buildDeskRuler({ variant: 'clear' }), -7.46, -11.36, 1.62);

    placeDeskItem(buildDeskBook({ coverColor: 0x7f1d1d, open: false }), -4.72, -11.12, 1.48);
    placeDeskItem(buildDeskPen({ color: 0x2563eb, chromeMat }), -4.7, -11.34, 1.82);
    placeDeskItem(buildDeskEraser(), -4.58, -11.32, 0.25);
    placeDeskItem(buildLoosePapers(), -4.08, -11.58, 1.52);
    placeDeskItem(buildDeskCompass({ chromeMat }), -4.04, -11.42, 0.4);

    placeDeskItem(buildLoosePapers(), -1.32, -11.04, 1.64);
    placeDeskItem(buildDeskRuler({ variant: 'wood' }), -1.3, -10.94, 1.38);
    placeDeskItem(buildDeskEraser(), -1.2, -11.16, 0.15);
    placeDeskItem(buildMiniDeskPlant({ potColor: 0xdbeafe, leafMat1, leafMat2 }), -0.68, -11.58, 0.9);

    placeDeskItem(buildDeskBook({ coverColor: 0x14532d, open: true }), 2.08, -11.04, 1.54);
    placeDeskItem(buildDeskPen({ color: 0x0f766e, chromeMat }), 2.06, -10.82, 1.25);
    placeDeskItem(buildMiniDeskPlant({ potColor: 0xe7dfd3, leafMat1, leafMat2 }), 2.74, -11.55, 0.3);
    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), 2.74, -11.12, 0);

    placeDeskItem(buildSpiralNotebook({ coverColor: 0x7e22ce }), 6.12, -11.56, 1.48);
    placeDeskItem(buildDeskCompass({ chromeMat }), 6.12, -11.32, -0.65);

    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), 8.88, -11.02, 0);
    placeDeskItem(buildDeskBook({ coverColor: 0xb45309, open: false }), 8.88, -11.36, 1.66);

    placeFloorItem(buildStudentBackpack({ color: 0x14532d, accentColor: 0x111827 }), -7.46, -12.02, 0.25);
    placeFloorItem(buildStudentBackpack({ color: 0x334155, accentColor: 0x0f172a }), 5.48, -12.02, -0.2);

    // --- KHU 3: GHẾ ĐƠN (96 ghế — 3 dãy bàn đôi tại z = 0.4, 4.4, 8.4) ---
    // Dãy 1 (z = 0.4)
    placeDeskItem(buildDeskBook({ coverColor: 0x1e3a8a, open: true }), -15.9, 0.14, 0.08);
    placeDeskItem(buildDeskPen({ color: 0x2563eb, chromeMat }), -15.68, 0.17, 0.45);
    placeDeskItem(buildDeskEraser(), -15.66, 0.05, -0.25);

    placeDeskItem(buildLoosePapers(), -13.6, 0.66, -0.08);
    placeDeskItem(buildDeskRuler({ variant: 'clear' }), -13.55, 0.62, 0.32);
    placeDeskItem(buildDeskCompass({ chromeMat }), -13.78, 0.68, 1.15);

    placeDeskItem(buildMiniDeskPlant({ potColor: 0xe7dfd3, leafMat1, leafMat2 }), -10.8, 0.68, 0.4);
    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), -8.25, 0.15, 0);
    placeDeskItem(buildSpiralNotebook({ coverColor: 0x0369a1 }), -8.52, 0.14, 0.12);

    placeDeskItem(buildDeskBook({ coverColor: 0x991b1b, open: false }), -2.15, 0.64, -0.14);
    placeDeskItem(buildDeskPen({ color: 0xdc2626, chromeMat }), -1.96, 0.62, -0.35);
    placeDeskItem(buildSpiralNotebook({ coverColor: 0x0f766e }), 0.45, 0.15, -0.09);
    placeDeskItem(buildDeskRuler({ variant: 'wood' }), 0.68, 0.16, 0.42);
    placeDeskItem(buildDeskWaterCup({ style: 'mug' }), 3.45, 0.16, 0.7);
    placeDeskItem(buildDeskEraser(), 3.24, 0.18, 0.3);
    placeDeskItem(buildDeskCompass({ chromeMat }), 3.16, 0.08, -0.4);

    // Dãy 2 (z = 4.4)
    placeDeskItem(buildSpiralNotebook({ coverColor: 0x6d28d9 }), -16.1, 4.66, 0.1);
    placeDeskItem(buildDeskPen({ color: 0x1d4ed8, chromeMat }), -15.92, 4.65, -0.5);
    placeDeskItem(buildDeskCompass({ chromeMat }), -15.84, 4.74, 0.75);
    placeDeskItem(buildDeskBook({ coverColor: 0x14532d, open: false }), -13.45, 4.16, 0.12);
    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), -13.18, 4.14, 0);
    placeDeskItem(buildMiniDeskPlant({ potColor: 0xc27a52, leafMat1, leafMat2 }), -8.9, 4.66, 1.1);
    placeDeskItem(buildLoosePapers(), -9.24, 4.66, 0.14);

    placeDeskItem(buildLoosePapers(), -3.2, 4.16, -0.11);
    placeDeskItem(buildDeskRuler({ variant: 'clear' }), -3.08, 4.21, -0.36);
    placeDeskItem(buildDeskPen({ color: 0x111827, chromeMat }), -3.38, 4.18, 0.62);
    placeDeskItem(buildDeskBook({ coverColor: 0x6d28d9, open: true }), 1.55, 4.16, -0.06);
    placeDeskItem(buildDeskPen({ color: 0x0f766e, chromeMat }), 1.78, 4.18, 0.55);
    placeDeskItem(buildDeskEraser(), 1.79, 4.06, -0.2);
    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), 4.35, 4.66, 0);

    // Dãy 3 (z = 8.4)
    placeDeskItem(buildMiniDeskPlant({ potColor: 0xdbeafe, leafMat1, leafMat2 }), -14.7, 8.66, 2.0);
    placeDeskItem(buildDeskPen({ color: 0x1d4ed8, chromeMat }), -14.5, 8.62, -0.4);
    placeDeskItem(buildLoosePapers(), -11.4, 8.15, 0.08);
    placeDeskItem(buildDeskRuler({ variant: 'wood' }), -11.35, 8.21, -0.22);
    placeDeskItem(buildDeskCompass({ chromeMat }), -11.58, 8.12, 0.45);
    placeDeskItem(buildDeskEraser(), -11.18, 8.1, 0.18);
    placeDeskItem(buildSpiralNotebook({ coverColor: 0x991b1b }), -8.1, 8.65, -0.14);
    placeDeskItem(buildDeskWaterCup({ style: 'mug' }), -7.82, 8.66, 0.5);

    placeDeskItem(buildSpiralNotebook({ coverColor: 0x1e3a8a }), -2.6, 8.66, 0.06);
    placeDeskItem(buildDeskRuler({ variant: 'clear' }), -2.38, 8.66, -0.5);
    placeDeskItem(buildDeskBook({ coverColor: 0xb45309, open: false }), 2.85, 8.16, 0.18);
    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), 3.12, 8.15, 0);
    placeDeskItem(buildDeskPen({ color: 0xdc2626, chromeMat }), 4.25, 8.64, 0.35);
    placeDeskItem(buildDeskEraser(), 4.38, 8.62, -0.2);

    // Balo sinh viên đặt gọn gàng cạnh đầu bàn khu Ghế Đơn
    placeFloorItem(buildStudentBackpack({ color: 0x0f766e, accentColor: 0x0f172a }), -17.0, 0.4, -1.4);
    placeFloorItem(buildStudentBackpack({ color: 0x2563eb, accentColor: 0x1e293b }), -7.18, 4.4, 1.55);
    placeFloorItem(buildStudentBackpack({ color: 0xb45309, accentColor: 0x292524 }), 5.22, 8.4, 1.4);

    // --- KHU 4: ĐỐI DIỆN CỬA SỔ (16 ghế, bàn dài z = 13.18) ---
    placeDeskItem(buildSpiralNotebook({ coverColor: 0x1d4ed8 }), -16.3, 13.12, 0.09);
    placeDeskItem(buildDeskPen({ color: 0x1d4ed8, chromeMat }), -16.1, 13.1, 0.44);
    placeDeskItem(buildDeskRuler({ variant: 'clear' }), -16.26, 13.26, -0.14);

    placeDeskItem(buildMiniDeskPlant({ potColor: 0xf5efe6, leafMat1, leafMat2 }), -14.35, 13.14, 0.8);

    placeDeskItem(buildLoosePapers(), -11.3, 13.12, -0.07);
    placeDeskItem(buildDeskCompass({ chromeMat }), -11.1, 13.1, 0.65);
    placeDeskItem(buildDeskEraser(), -11.12, 13.23, 0.2);
    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), -10.88, 13.14, 0);

    placeDeskItem(buildDeskRuler({ variant: 'wood' }), -7.64, 13.06, 0.24);
    placeDeskItem(buildDeskBook({ coverColor: 0x0e7490, open: true }), -7.35, 13.12, 0.05);
    placeDeskItem(buildDeskPen({ color: 0x111827, chromeMat }), -7.12, 13.1, 0.38);
    placeDeskItem(buildDeskEraser(), -7.08, 13.22, 0.15);
    placeDeskItem(buildDeskWaterCup({ style: 'glass' }), -6.86, 13.14, 0);

    placeDeskItem(buildSpiralNotebook({ coverColor: 0x991b1b }), -3.6, 13.12, -0.11);
    placeDeskItem(buildDeskPen({ color: 0xdc2626, chromeMat }), -3.4, 13.12, 0.42);

    placeDeskItem(buildDeskWaterCup({ style: 'mug' }), -0.18, 13.14, -0.5);
    placeDeskItem(buildLoosePapers(), 0.14, 13.12, 0.12);
    placeDeskItem(buildDeskCompass({ chromeMat }), 0.34, 13.08, -0.55);

    placeDeskItem(buildDeskBook({ coverColor: 0x14532d, open: false }), 3.65, 13.12, 0.14);
    placeDeskItem(buildMiniDeskPlant({ potColor: 0xc27a52, leafMat1, leafMat2 }), 3.98, 13.15, 1.2);

    // Balo sinh viên đặt gọn dưới gầm bàn cửa sổ (hoàn toàn thoáng lối đi!)
    placeFloorItem(buildStudentBackpack({ color: 0x1e293b, accentColor: 0x475569 }), -12.6, 13.24, 2.9);
    placeFloorItem(buildStudentBackpack({ color: 0x991b1b, accentColor: 0x1f2937 }), -5.2, 13.24, -2.85);
    placeFloorItem(buildStudentBackpack({ color: 0x1d4ed8, accentColor: 0x0f172a }), 2.1, 13.24, 3.05);

    // 7F. TRUNG TÂM THÔNG TIN (Top-Right, rộng 7.6m, xoay Math.PI hướng về Receptionist)
    const infoCenterGroup = new THREE.Group();
    infoCenterGroup.position.set(15.3, 0, -8.5);
    infoCenterGroup.rotation.y = Math.PI;

    const infoFront = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.04, 0.66), quartzMat);
    infoFront.position.set(0, 0.52, -1.2);
    infoFront.castShadow = true;
    infoFront.receiveShadow = true;
    infoFront.frustumCulled = false;

    const infoSide = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.04, 2.8), quartzMat);
    infoSide.position.set(-3.47, 0.52, 0.0);
    infoSide.castShadow = true;
    infoSide.frustumCulled = false;

    const infoTop1 = new THREE.Mesh(createRoundedRectExtrude(7.75, 0.8, 0.14, 0.06, 0.01), woodMat);
    infoTop1.position.set(0, 1.07, -1.2);
    infoTop1.frustumCulled = false;

    const infoTop2 = new THREE.Mesh(createRoundedRectExtrude(0.8, 2.9, 0.14, 0.06, 0.01), woodMat);
    infoTop2.position.set(-3.47, 1.07, 0.0);
    infoTop2.frustumCulled = false;

    infoCenterGroup.add(infoFront, infoSide, infoTop1, infoTop2);

    for (let ix = -3.55; ix <= 3.55; ix += 0.2) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.035), darkWoodMat);
      slat.position.set(ix, 0.5, -1.54);
      infoCenterGroup.add(slat);
    }
    const infoGlow = new THREE.Mesh(new THREE.BoxGeometry(7.3, 0.05, 0.03), warmLedMat);
    infoGlow.position.set(0, 0.99, -1.55);
    infoCenterGroup.add(infoGlow);

    addMonitor(-1.45, 1.1, -1.12, 0, infoCenterGroup);
    addMonitor(1.45, 1.1, -1.12, 0, infoCenterGroup);
    scene.add(infoCenterGroup);

    addRectAO(15.3, -7.3, 7.75, 0.84);
    addRectAO(18.77, -8.5, 0.84, 2.9);
    addCollider(15.3, -7.3, 7.75, 0.84);
    addCollider(18.77, -8.5, 0.84, 2.9);

    // 7G. KHU RECEPTIONIST + 2 GHẾ NHÂN VIÊN
    const recFront = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.04, 0.66), quartzMat);
    recFront.position.set(9.8, 0.52, 11.3);
    recFront.castShadow = true;
    recFront.receiveShadow = true;
    recFront.frustumCulled = false;
    const recSide = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.04, 2.65), quartzMat);
    recSide.position.set(7.63, 0.52, 12.45);
    recSide.frustumCulled = false;
    const recTop1 = new THREE.Mesh(createRoundedRectExtrude(5.15, 0.8, 0.14, 0.06, 0.01), woodMat);
    recTop1.position.set(9.8, 1.07, 11.3);
    recTop1.frustumCulled = false;
    const recTop2 = new THREE.Mesh(createRoundedRectExtrude(0.8, 2.75, 0.14, 0.06, 0.01), woodMat);
    recTop2.position.set(7.63, 1.07, 12.45);
    recTop2.frustumCulled = false;
    scene.add(recFront, recSide, recTop1, recTop2);

    for (let fx = 7.45; fx <= 12.15; fx += 0.2) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 0.035), darkWoodMat);
      slat.position.set(fx, 0.5, 10.96);
      scene.add(slat);
    }
    const recGlow = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.05, 0.03), warmLedMat);
    recGlow.position.set(9.8, 0.99, 10.95);
    scene.add(recGlow);
    addMonitor(9.0, 1.1, 11.38, 0);
    addMonitor(10.7, 1.1, 11.38, 0);
    addRectAO(9.8, 11.3, 5.15, 0.84);
    addRectAO(7.63, 12.45, 0.84, 2.75);
    addCollider(9.8, 11.3, 5.15, 0.84);
    addCollider(7.63, 12.45, 0.84, 2.75);

    // 2 + 2 Ghế nhân viên (Không đặt chỗ)
    const chairGeos = createChairSharedGeometries();
    threeRef.current.sharedChairGeos = chairGeos;

    const leatherMat = new THREE.MeshStandardMaterial({
      color: 0x26201d,
      roughness: 0.42,
      metalness: 0.1,
    });

    const addStaffChair = (x, z, rotY, staffLabel) => {
      const chair = buildSculptedChair(chairGeos, {
        fabricMat: leatherMat,
        frameMat: steelMat,
        chromeMat,
        shellMat,
        contactAoMat: radialAoMat,
        isExecutive: true,
      });
      chair.position.set(x, 0, z);
      chair.rotation.y = rotY;
      chair.traverse((obj) => {
        obj.userData = { isStaffChair: true, staffLabel };
      });
      scene.add(chair);
      threeRef.current.staffChairs.push(chair);
      addCollider(x, z, 0.54, 0.54);
    };

    addStaffChair(9.0, 12.65, Math.PI, 'Ghế nhân viên Receptionist (Không đặt chỗ)');
    addStaffChair(10.7, 12.65, Math.PI, 'Ghế nhân viên Receptionist (Không đặt chỗ)');
    addStaffChair(13.85, -8.75, 0, 'Ghế nhân viên Trung tâm thông tin (Không đặt chỗ)');
    addStaffChair(16.75, -8.75, 0, 'Ghế nhân viên Trung tâm thông tin (Không đặt chỗ)');

    // 7H. 1 DÃY TỦ ĐỒ LIỀN MẠCH (16 NGĂN #01-#16)
    const lockerBodyMat = new THREE.MeshStandardMaterial({ color: 0x5c6b7e, metalness: 0.5, roughness: 0.44 });
    const lockerDoorMat = new THREE.MeshStandardMaterial({ color: 0x90a1b5, metalness: 0.45, roughness: 0.38 });
    const lockerIntMat = new THREE.MeshStandardMaterial({ color: 0x2d3848, roughness: 0.72 });
    const itemAccents = [0x991b1b, 0x1d4ed8, 0x047857, 0xb45309];

    for (let li = 0; li < LOCKER_BANK.count; li += 1) {
      const lz = Number((LOCKER_BANK.zStart + li * LOCKER_BANK.stepZ).toFixed(2));
      const locker = buildOpenableLocker({
        index: li,
        bodyMat: lockerBodyMat,
        doorMat: lockerDoorMat,
        interiorMat: lockerIntMat,
        chromeMat,
        accentColor: itemAccents[li % itemAccents.length],
        width: LOCKER_BANK.width,
        height: LOCKER_BANK.height,
        depth: LOCKER_BANK.depth,
      });
      locker.group.position.set(LOCKER_BANK.x, 0, lz);
      scene.add(locker.group);
      threeRef.current.lockers.push(locker);
    }
    const lockerTotalZ = LOCKER_BANK.count * LOCKER_BANK.stepZ + 0.1;
    const lockerCenterZ = LOCKER_BANK.zStart + ((LOCKER_BANK.count - 1) * LOCKER_BANK.stepZ) / 2;
    addRectAO(LOCKER_BANK.x - 0.1, lockerCenterZ, LOCKER_BANK.depth + 0.2, lockerTotalZ);
    addCollider(LOCKER_BANK.x, lockerCenterZ, LOCKER_BANK.depth + 0.14, lockerTotalZ);

    // 7I. Chậu cây xanh lá cong kiến trúc + Contact AO
    const potMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.52 });
    const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b281a, roughness: 0.95 });
    [
      { x: -18.8, z: -12.8, s: 1.15 },
      { x: -18.8, z: 12.8, s: 1.15 },
      { x: 16.4, z: -12.8, s: 1.0 },
      { x: 18.95, z: 12.85, s: 0.95 },
      { x: 11.95, z: 11.3, s: 0.4, y: 1.1, noCollide: true },
    ].forEach((p) => {
      const pl = buildBotanicalPlant({
        potMat,
        soilMat,
        stemMat: trunkMat,
        leafMat1,
        leafMat2,
        woodMat: p.noCollide ? null : darkWoodMat,
      });
      pl.scale.setScalar(p.s);
      pl.position.set(p.x, p.y || 0, p.z);
      scene.add(pl);
      if (!p.noCollide) {
        const ao = new THREE.Mesh(unitPlaneGeo, radialAoMat);
        ao.position.set(p.x, 0.015, p.z);
        ao.scale.setScalar(0.95 * p.s);
        scene.add(ao);
        addCollider(p.x, p.z, 0.62, 0.62);
      }
    });

    threeRef.current.staticColliders = colliders;
    threeRef.current.allColliders = colliders.slice();

    // 8. FLOATING ZONE LABELS
    const labelGroup = new THREE.Group();
    const labelSpecs = [
      { text: 'PTIT PC (24 GHẾ • CÓ PC)', x: -14.8, y: 2.65, z: -8.4, bg: 'rgba(12,74,110,0.88)', w: 460 },
      { text: 'KHU BÀN ĐÔI (12 CHỖ • VÁCH KÍN)', x: 0.7, y: 2.65, z: -11.3, bg: 'rgba(49,46,129,0.88)', w: 540 },
      { text: 'KỆ SÁCH (6 KỆ RỘNG • 2 CỘT × 3 HÀNG)', x: -0.3, y: 2.85, z: -5.6, bg: 'rgba(120,53,15,0.88)', w: 500 },
      { text: 'KHU GHẾ ĐƠN (96 GHẾ • 3 DÃY BÀN ĐÔI)', x: -5.9, y: 2.45, z: 4.4, bg: 'rgba(20,83,45,0.88)', w: 620 },
      { text: 'KHU ĐỐI DIỆN CỬA SỔ (16 GHẾ)', x: -5.9, y: 2.45, z: 12.6, bg: 'rgba(88,28,135,0.88)', w: 500 },
      { text: 'CỬA SỔ', x: -5.9, y: 3.65, z: 14.15, bg: 'rgba(14,116,144,0.86)', w: 230 },
      { text: 'TRUNG TÂM THÔNG TIN', x: 15.3, y: 2.75, z: -7.5, bg: 'rgba(30,41,59,0.9)', w: 410 },
      { text: 'TỦ ĐỒ (16 NGĂN • NHẤN ĐỂ MỞ)', x: 18.5, y: 2.75, z: 1.8, bg: 'rgba(51,65,85,0.9)', w: 460 },
      { text: 'KHU RECEPTIONIST', x: 9.8, y: 2.65, z: 11.6, bg: 'rgba(159,18,57,0.9)', w: 380 },
      { text: 'CỬA RA VÀO', x: 16.2, y: 3.5, z: 14.1, bg: 'rgba(15,23,42,0.9)', w: 260 },
    ];
    labelSpecs.forEach((ls) => {
      const sp = createTextSprite(ls.text, { bg: ls.bg, width: ls.w || 430 });
      sp.position.set(ls.x, ls.y, ls.z);
      labelGroup.add(sp);
    });
    scene.add(labelGroup);

    threeRef.current.scene = scene;
    threeRef.current.camera = camera;
    threeRef.current.renderer = renderer;
    threeRef.current.controls = controls;
    threeRef.current.labelGroup = labelGroup;
    threeRef.current.ceilingGroup = ceilingGroup;
    threeRef.current.envObjects = {
      skyMat,
      floorMat,
      wallMat,
      wallCapMat,
      ceilingSlabMat,
      campusLawnMat,
      terraceMat,
      asphaltMat,
      borderMat,
      facadeMats,
      buildingTrimMat,
      buildingRoofMat,
      carHeadLightMat,
      carTailLightMat,
      sunbeamMat,
      godRayMat,
      moteMat,
      warmLedMat,
      coveLedMat,
      bollardGlowMat,
      vendingDispMat,
      bloomPass,
      rectAoMat,
      radialAoMat,
      hemiLight,
      sunLight,
      fillLight,
      warmLamps,
      zonePads,
      steelMat,
      chromeMat,
      shellMat,
      darkWoodMat,
      screenMats,
      hitboxMat: new THREE.MeshBasicMaterial({ visible: false }),
    };

    setSceneReadySeq((n) => n + 1);

    // ---------------- POINTER & THROTTLED HITBOX RAYCASTING ----------------
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    let pendingHover = null;

    const getPointerNDC = (clientX, clientY) => {
      const rect = renderer.domElement.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * 2 - 1,
        y: -((clientY - rect.top) / rect.height) * 2 + 1,
        localX: clientX - rect.left,
        localY: clientY - rect.top,
      };
    };

    const pickUnderCursor = (clientX, clientY) => {
      const ndc = getPointerNDC(clientX, clientY);
      pointer.set(ndc.x, ndc.y);
      raycaster.setFromCamera(pointer, camera);

      const t = threeRef.current;
      const targets = [];
      for (let i = 0; i < t.seatHitboxes.length; i += 1) targets.push(t.seatHitboxes[i]);
      for (let i = 0; i < t.lockers.length; i += 1) targets.push(t.lockers[i].group);
      for (let i = 0; i < t.staffChairs.length; i += 1) targets.push(t.staffChairs[i]);

      const hits = raycaster.intersectObjects(targets, true);
      for (const hit of hits) {
        let obj = hit.object;
        while (obj) {
          if (obj.userData?.isSeat) return { type: 'seat', seatCode: obj.userData.seatCode, ndc };
          if (obj.userData?.isLocker)
            return { type: 'locker', lockerIndex: obj.userData.lockerIndex, number: obj.userData.lockerNumber, ndc };
          if (obj.userData?.isStaffChair) return { type: 'staff', label: obj.userData.staffLabel, ndc };
          obj = obj.parent;
        }
      }
      return { type: 'none', ndc };
    };

    const handlePointerDown = (e) => {
      downPos = { x: e.clientX, y: e.clientY };

      if (cameraModeRef.current === 'fps_walk' && pointerLockedRef.current) {
        const hit = pickFromCenter();
        if (hit?.type === 'locker') {
          toggleLocker(hit.lockerIndex);
        } else if (hit?.type === 'seat') {
          onSelectRef.current?.(hit.seatCode);
          onNotifyRef.current?.(`Đã chọn ghế ${hit.seatCode} để đặt (Nhấn F để ngồi thử)`, 'success');
        }
        return;
      }

      if (cameraModeRef.current === 'fps_walk' && !pointerLockedRef.current) {
        requestFpsPointerLock();
        threeRef.current.fpsState.dragging = true;
        threeRef.current.fpsState.lastX = e.clientX;
        threeRef.current.fpsState.lastY = e.clientY;
        return;
      }

      if (cameraModeRef.current === 'seat_view') {
        threeRef.current.fpsState.dragging = true;
        threeRef.current.fpsState.lastX = e.clientX;
        threeRef.current.fpsState.lastY = e.clientY;
        renderer.domElement.style.cursor = 'grabbing';
      }
    };

    const handlePointerMove = (e) => {
      const fps = threeRef.current.fpsState;

      if (cameraModeRef.current === 'fps_walk' && pointerLockedRef.current) {
        fps.targetYaw -= (e.movementX || 0) * 0.0022;
        fps.targetPitch = Math.max(-1.15, Math.min(1.15, fps.targetPitch - (e.movementY || 0) * 0.002));
        hoveredSeatCodeRef.current = null;
        setHoveredInfo(null);
        return;
      }

      if ((cameraModeRef.current === 'seat_view' || cameraModeRef.current === 'fps_walk') && fps.dragging) {
        const dx = e.clientX - fps.lastX;
        const dy = e.clientY - fps.lastY;
        fps.lastX = e.clientX;
        fps.lastY = e.clientY;
        fps.targetYaw += dx * 0.0048;
        fps.targetPitch = Math.max(-1.1, Math.min(1.1, fps.targetPitch + dy * 0.0038));
        hoveredSeatCodeRef.current = null;
        setHoveredInfo(null);
        return;
      }

      // Queue hover raycast to run cleanly inside RAF (zero pointermove stutter!)
      pendingHover = { clientX: e.clientX, clientY: e.clientY };
    };

    const handlePointerUp = (e) => {
      const fps = threeRef.current.fpsState;
      fps.dragging = false;
      if (cameraModeRef.current === 'fps_walk' && pointerLockedRef.current) return;

      renderer.domElement.style.cursor = cameraModeRef.current === 'seat_view' ? 'grab' : 'default';

      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      ) {
        return;
      }

      const hit = pickUnderCursor(e.clientX, e.clientY);
      if (hit.type === 'locker') {
        toggleLocker(hit.lockerIndex);
      } else if (hit.type === 'seat' && cameraModeRef.current !== 'fps_walk') {
        const seat = seatsRef.current.find((s) => s.code === hit.seatCode);
        if (seat) {
          onSelectRef.current?.(seat.code);
          sitInSeat(seat, { keepFpsMode: false });
        }
      }
    };

    const handleWheel = (e) => {
      e.preventDefault();
      if (cameraModeRef.current === 'seat_view' || cameraModeRef.current === 'fps_walk') {
        threeRef.current.targetFov = Math.max(34, Math.min(84, threeRef.current.targetFov + e.deltaY * 0.028));
      }
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    dom.addEventListener('wheel', handleWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (composer) {
          composer.setSize(w, h);
          if (bloomPass) bloomPass.resolution.set(w, h);
        }
      }
    });
    ro.observe(container);

    // ---------------- SILKY 60-120FPS ANIMATION LOOP ----------------
    let animId = 0;
    let lastTime = performance.now();
    let crosshairTick = 0;
    const lookTargetTmp = new THREE.Vector3();
    const forwardTmp = new THREE.Vector3();
    const rightTmp = new THREE.Vector3();
    const wishDir = new THREE.Vector3();
    const hideDummy = new THREE.Object3D();

    const animate = (nowMs) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTime) / 1000));
      lastTime = nowMs;

      const t = threeRef.current;
      const keys = t.keys;
      const mode = cameraModeRef.current;

      // 0. Process queued hover pick once per frame (butter-smooth!)
      if (pendingHover) {
        const { clientX, clientY } = pendingHover;
        pendingHover = null;
        const rect = renderer.domElement.getBoundingClientRect();
        const inside =
          clientX >= rect.left &&
          clientX <= rect.right &&
          clientY >= rect.top &&
          clientY <= rect.bottom;
        if (!inside) {
          hoveredSeatCodeRef.current = null;
          setHoveredInfo(null);
        } else {
          const hit = pickUnderCursor(clientX, clientY);
          if (hit.type === 'seat') {
            hoveredSeatCodeRef.current = hit.seatCode;
            const seat = seatsRef.current.find((s) => s.code === hit.seatCode);
            setHoveredInfo(seat ? { type: 'seat', seat } : null);
            setTooltipPos({ x: hit.ndc.localX, y: hit.ndc.localY });
            renderer.domElement.style.cursor = 'pointer';
          } else if (hit.type === 'locker') {
            hoveredSeatCodeRef.current = null;
            const lk = t.lockers[hit.lockerIndex];
            const lockerData = lockersRef.current.find((item) => item.number === Number(hit.number));
            setHoveredInfo({
              type: 'locker',
              number: hit.number,
              isOpen: Boolean(lk?.isOpen),
              lockerData: lockerData || null,
            });
            setTooltipPos({ x: hit.ndc.localX, y: hit.ndc.localY });
            renderer.domElement.style.cursor = 'pointer';
          } else if (hit.type === 'staff') {
            hoveredSeatCodeRef.current = null;
            setHoveredInfo({ type: 'staff', label: hit.label });
            setTooltipPos({ x: hit.ndc.localX, y: hit.ndc.localY });
            renderer.domElement.style.cursor = 'not-allowed';
          } else {
            hoveredSeatCodeRef.current = null;
            setHoveredInfo(null);
            renderer.domElement.style.cursor = mode === 'seat_view' ? 'grab' : 'default';
          }
        }
      }

      // 1. Framerate-independent locker door swing
      const doorAlpha = dampFactor(11, dt);
      for (let i = 0; i < t.lockers.length; i += 1) {
        const lk = t.lockers[i];
        if (Math.abs(lk.angle - lk.targetAngle) > 0.0015) {
          lk.angle += (lk.targetAngle - lk.angle) * doorAlpha;
          lk.doorPivot.rotation.y = lk.angle;
        }
      }

      // 2. Smooth FOV zoom easing
      if (!t.transition && Math.abs(camera.fov - t.targetFov) > 0.05) {
        camera.fov += (t.targetFov - camera.fov) * dampFactor(14, dt);
        camera.updateProjectionMatrix();
      }

      // 3. Camera transitions & FPS physics (smooth acceleration/deceleration + gentle walk head-bob!)
      if (t.transition) {
        const elapsed = nowMs - t.transition.startTime;
        const progress = Math.min(1, elapsed / t.transition.duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        camera.position.lerpVectors(t.transition.fromPos, t.transition.toPos, eased);
        controls.target.lerpVectors(t.transition.fromTarget, t.transition.toTarget, eased);
        if (t.transition.fromFov !== t.transition.toFov) {
          camera.fov = t.transition.fromFov + (t.transition.toFov - t.transition.fromFov) * eased;
          camera.updateProjectionMatrix();
        }
        camera.lookAt(controls.target);

        if (progress >= 1) {
          const cb = t.transition.onComplete;
          t.transition = null;
          cb?.();
        }
      } else if (mode === 'fps_walk' || mode === 'seat_view') {
        const fps = t.fpsState;

        const turnSpeed = 2.1 * dt;
        if (keys.has('ArrowLeft')) fps.targetYaw += turnSpeed;
        if (keys.has('ArrowRight')) fps.targetYaw -= turnSpeed;
        if (keys.has('ArrowUp')) fps.targetPitch = Math.min(1.12, fps.targetPitch + turnSpeed * 0.68);
        if (keys.has('ArrowDown')) fps.targetPitch = Math.max(-1.12, fps.targetPitch - turnSpeed * 0.68);

        const lookAlpha = dampFactor(24, dt);
        fps.yaw += (fps.targetYaw - fps.yaw) * lookAlpha;
        fps.pitch += (fps.targetPitch - fps.pitch) * lookAlpha;

        let bobY = 0;
        let bobSide = 0;

        if (fps.sitLerp) {
          const p = Math.min(1, (nowMs - fps.sitLerp.startTime) / fps.sitLerp.duration);
          const eased = 1 - Math.pow(1 - p, 3);
          fps.pos.lerpVectors(fps.sitLerp.fromPos, fps.sitLerp.toPos, eased);
          if (p >= 1) fps.sitLerp = null;
        } else if (mode === 'fps_walk' && !fps.seatedSeatCode) {
          const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
          const maxSpeed = sprint ? 6.6 : 3.7;
          forwardTmp.set(Math.sin(fps.yaw), 0, Math.cos(fps.yaw)).normalize();
          rightTmp.set(-Math.cos(fps.yaw), 0, Math.sin(fps.yaw)).normalize();

          wishDir.set(0, 0, 0);
          if (keys.has('KeyW')) wishDir.add(forwardTmp);
          if (keys.has('KeyS')) wishDir.sub(forwardTmp);
          if (keys.has('KeyD')) wishDir.add(rightTmp);
          if (keys.has('KeyA')) wishDir.sub(rightTmp);

          const targetVx = wishDir.lengthSq() > 0 ? wishDir.normalize().x * maxSpeed : 0;
          const targetVz = wishDir.lengthSq() > 0 ? wishDir.z * maxSpeed : 0;

          // Smooth inertial acceleration & crisp stopping
          const accelLambda = wishDir.lengthSq() > 0 ? 14 : 18;
          const vAlpha = dampFactor(accelLambda, dt);
          fps.vel.x += (targetVx - fps.vel.x) * vAlpha;
          fps.vel.z += (targetVz - fps.vel.z) * vAlpha;

          const planarSpeed = Math.hypot(fps.vel.x, fps.vel.z);
          if (planarSpeed > 0.015) {
            const resolved = resolvePlayerCollisions(
              fps.pos.x + fps.vel.x * dt,
              fps.pos.z + fps.vel.z * dt,
              0.25,
              t.allColliders,
              ROOM_BOUNDS
            );
            fps.pos.x = resolved.x;
            fps.pos.z = resolved.z;

            // Subtle natural footstep head-bob (scales smoothly with velocity)
            fps.walkPhase += dt * (sprint ? 12.2 : 8.6);
            const bobStrength = Math.min(1, planarSpeed / 3.5);
            bobY = Math.sin(fps.walkPhase * 2) * 0.022 * bobStrength;
            bobSide = Math.cos(fps.walkPhase) * 0.01 * bobStrength;
          } else {
            fps.vel.set(0, 0, 0);
          }

          if (keys.has('KeyC') || keys.has('KeyQ')) fps.targetY = 1.22;
          if (keys.has('Space')) fps.targetY = 1.62;
          fps.pos.y += (fps.targetY - fps.pos.y) * dampFactor(10, dt);
        }

        if (mode === 'fps_walk' && nowMs - crosshairTick > 110) {
          crosshairTick = nowMs;
          if (pointerLockedRef.current) {
            if (fps.seatedSeatCode) {
              setCrosshairPrompt(
                `Đang ngồi thử ghế ${fps.seatedSeatCode} • [E] Chọn để đặt • [F / WASD] Đứng dậy`
              );
            } else {
              const hit = pickFromCenter();
              if (hit?.type === 'locker' && hit.distance < 3.8) {
                const isOpen = t.lockers[hit.lockerIndex]?.isOpen;
                setCrosshairPrompt(`Tủ đồ #${hit.number} • [E / Click] ${isOpen ? 'Đóng tủ' : 'Mở tủ'}`);
              } else if (hit?.type === 'seat' && hit.distance < 4.8) {
                setCrosshairPrompt(`Ghế ${hit.seatCode} • [E] Chọn chỗ đặt • [F] Ngồi thử`);
              } else if (hit?.type === 'staff' && hit.distance < 4.2) {
                setCrosshairPrompt(hit.label);
              } else {
                setCrosshairPrompt('');
              }
            }
          } else {
            setCrosshairPrompt('');
          }
        }

        rightTmp.set(-Math.cos(fps.yaw), 0, Math.sin(fps.yaw));
        camera.position.set(
          fps.pos.x + rightTmp.x * bobSide,
          fps.pos.y + bobY,
          fps.pos.z + rightTmp.z * bobSide
        );
        const cosP = Math.cos(fps.pitch);
        lookTargetTmp.set(
          camera.position.x + Math.sin(fps.yaw) * cosP * 6,
          camera.position.y + Math.sin(fps.pitch) * 6,
          camera.position.z + Math.cos(fps.yaw) * cosP * 6
        );
        camera.lookAt(lookTargetTmp);
      } else {
        controls.update();
      }

      // 4. Seat hover lift, ring/beacon pulse, and single-chair sit hiding (zero matrix churn!)
      const pulse = Math.sin(nowMs * 0.0045);
      const activeSeated = t.fpsState.seatedSeatCode;
      const isInteriorView = mode === 'fps_walk' || mode === 'seat_view';
      const hoveredCode = hoveredSeatCodeRef.current;
      const liftAlpha = dampFactor(16, dt);

      // Update instanced chair hardware ONLY when hidden seated index changes
      const hw = t.seatHardwareInstanced;
      if (hw) {
        const targetHiddenIdx =
          isInteriorView && activeSeated && hw.codeToIndex.has(activeSeated)
            ? hw.codeToIndex.get(activeSeated)
            : -1;
        if (targetHiddenIdx !== hw.hiddenIndex) {
          // Restore previously hidden chair hardware
          if (hw.hiddenIndex >= 0) {
            const origMat = hw.originalMatrices[hw.hiddenIndex];
            if (origMat) {
              hw.frameMesh.setMatrixAt(hw.hiddenIndex, origMat);
              hw.stemMesh.setMatrixAt(hw.hiddenIndex, origMat);
              hw.shellMesh.setMatrixAt(hw.hiddenIndex, origMat);
              hw.aoMesh.setMatrixAt(hw.hiddenIndex, origMat);
            }
          }
          // Hide newly seated chair hardware
          if (targetHiddenIdx >= 0) {
            hideDummy.position.set(0, -100, 0);
            hideDummy.scale.set(0, 0, 0);
            hideDummy.updateMatrix();
            hw.frameMesh.setMatrixAt(targetHiddenIdx, hideDummy.matrix);
            hw.stemMesh.setMatrixAt(targetHiddenIdx, hideDummy.matrix);
            hw.shellMesh.setMatrixAt(targetHiddenIdx, hideDummy.matrix);
            hw.aoMesh.setMatrixAt(targetHiddenIdx, hideDummy.matrix);
          }
          hw.frameMesh.instanceMatrix.needsUpdate = true;
          hw.stemMesh.instanceMatrix.needsUpdate = true;
          hw.shellMesh.instanceMatrix.needsUpdate = true;
          hw.aoMesh.instanceMatrix.needsUpdate = true;
          hw.hiddenIndex = targetHiddenIdx;
        }
      }

      t.seatMeshes.forEach((entry, code) => {
        if (entry.mineBeacon.visible) {
          entry.mineBeacon.position.y = 1.52 + pulse * 0.09;
          entry.mineBeacon.rotation.y = nowMs * 0.0022;
        }
        if (entry.ringMesh.visible) {
          const s = 1 + pulse * 0.055;
          entry.ringMesh.scale.set(s, s, 1);
        }
        const shouldHide = isInteriorView && activeSeated === code;
        entry.fabricMesh.visible = !shouldHide;

        // Subtle hover float lift on seat upholstery for tactile feedback
        const targetLift = !shouldHide && hoveredCode === code ? 0.028 : 0;
        if (Math.abs(entry.fabricMesh.position.y - targetLift) > 0.0008) {
          entry.fabricMesh.position.y += (targetLift - entry.fabricMesh.position.y) * liftAlpha;
        }
      });

      if (t.ceilingGroup) {
        t.ceilingGroup.visible = isInteriorView;
      }
      godRayGroup.visible = isInteriorView && themeRef.current !== 'dark';
      dustMotes.visible = isInteriorView;
      if (isInteriorView) {
        dustMotes.position.y = Math.sin(nowMs * 0.00045) * 0.14;
        dustMotes.position.x = Math.cos(nowMs * 0.0003) * 0.2;
      }

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };

    animId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      dom.removeEventListener('wheel', handleWheel);
      controls.dispose();
      composer?.dispose();
      msaaRT?.dispose();
      envRT.dispose();
      renderer.dispose();
      threeRef.current.seatMeshes.clear();
      threeRef.current.seatHitboxes = [];
      threeRef.current.seatHardwareInstanced = null;
      threeRef.current.studyProps.clear();
      threeRef.current.sharedChairGeos = null;
      threeRef.current.lockers = [];
      threeRef.current.staffChairs = [];
      threeRef.current.scene = null;
    };
  }, [sitInSeat, pickFromCenter, requestFpsPointerLock, toggleLocker]);

  // ---------------- SYNC LIGHT / DARK MODE ----------------
  useEffect(() => {
    const t = threeRef.current;
    const env = t.envObjects;
    if (!t.scene || !env?.skyMat || !t.renderer) return;
    const isDark = theme === 'dark';

    t.renderer.toneMappingExposure = isDark ? 0.92 : 0.9;
    t.scene.environmentIntensity = isDark ? 0.36 : 0.4;
    t.scene.fog = new THREE.FogExp2(isDark ? 0x0f182c : 0xdde7ef, isDark ? 0.004 : 0.0032);

    const oldSky = env.skyMat.map;
    env.skyMat.map = createSkyDomeTexture(isDark);
    env.skyMat.needsUpdate = true;
    oldSky?.dispose();

    const oldFloorMap = env.floorMat.map;
    const oldFloorBump = env.floorMat.bumpMap;
    const oldFloorRough = env.floorMat.roughnessMap;
    const nextFloorSet = createTiledFloorTextures(isDark, t.maxAniso);
    env.floorMat.map = nextFloorSet.map;
    env.floorMat.bumpMap = nextFloorSet.bumpMap;
    env.floorMat.roughnessMap = nextFloorSet.roughnessMap;
    env.floorMat.needsUpdate = true;
    oldFloorMap?.dispose();
    oldFloorBump?.dispose();
    oldFloorRough?.dispose();

    const oldWallMap = env.wallMat.map;
    env.wallMat.map = createPlasterWallTexture(isDark, t.maxAniso);
    env.wallMat.needsUpdate = true;
    oldWallMap?.dispose();

    const oldLawnMap = env.campusLawnMat.map;
    env.campusLawnMat.map = createCampusLawnTexture(isDark, t.maxAniso);
    env.campusLawnMat.needsUpdate = true;
    oldLawnMap?.dispose();

    // Update exterior plaza pavers, asphalt road, multi-story building facades & city skyline for Day/Night!
    if (env.terraceMat) {
      const oldPMap = env.terraceMat.map;
      const oldPBump = env.terraceMat.bumpMap;
      const nextPlaza = createPlazaPavingTextures(isDark, t.maxAniso);
      env.terraceMat.map = nextPlaza.map;
      env.terraceMat.bumpMap = nextPlaza.bumpMap;
      env.terraceMat.needsUpdate = true;
      oldPMap?.dispose();
      oldPBump?.dispose();
    }
    if (env.asphaltMat) {
      const oldAsph = env.asphaltMat.map;
      env.asphaltMat.map = createAsphaltRoadTexture(isDark, t.maxAniso);
      env.asphaltMat.needsUpdate = true;
      oldAsph?.dispose();
    }
    if (env.facadeMats) {
      const repeats = {
        cream: { repeatX: 3, repeatY: 2 },
        terracotta: { repeatX: 3, repeatY: 1.5 },
        modern: { repeatX: 3, repeatY: 1.5 },
      };
      ['cream', 'terracotta', 'modern'].forEach((style) => {
        const mat = env.facadeMats[style];
        if (!mat) return;
        const oldMap = mat.map;
        const oldEm = mat.emissiveMap;
        const nextSet = createBuildingFacadeTextures(isDark, style, t.maxAniso, repeats[style]);
        mat.map = nextSet.map;
        mat.emissiveMap = nextSet.emissiveMap;
        mat.emissiveIntensity = isDark ? 1.05 : 0.0;
        mat.needsUpdate = true;
        oldMap?.dispose();
        oldEm?.dispose();
      });
    }

    env.wallCapMat.color.setHex(isDark ? 0x1e293b : 0x3b3834);
    env.ceilingSlabMat?.color.setHex(isDark ? 0x263144 : 0xe4ddd1);
    env.borderMat.color.setHex(isDark ? 0x334155 : 0xb8b0a2);
    env.buildingTrimMat?.color.setHex(isDark ? 0x334155 : 0xe5dfd4);
    env.buildingRoofMat?.color.setHex(isDark ? 0x1e293b : 0x64748b);
    if (env.carHeadLightMat) env.carHeadLightMat.emissiveIntensity = isDark ? 1.8 : 0.1;
    if (env.carTailLightMat) env.carTailLightMat.emissiveIntensity = isDark ? 1.5 : 0.15;

    if (env.sunbeamMat) env.sunbeamMat.opacity = isDark ? 0 : 0.76;
    if (env.godRayMat) env.godRayMat.opacity = isDark ? 0 : 0.28;
    if (env.moteMat) env.moteMat.opacity = isDark ? 0.22 : 0.42;
    if (env.warmLedMat) env.warmLedMat.emissiveIntensity = isDark ? 1.85 : 1.15;
    if (env.coveLedMat) env.coveLedMat.emissiveIntensity = isDark ? 1.55 : 0.65;
    if (env.bollardGlowMat) env.bollardGlowMat.emissiveIntensity = isDark ? 1.8 : 0.12;
    if (env.vendingDispMat) env.vendingDispMat.emissiveIntensity = isDark ? 0.9 : 0.25;
    if (env.bloomPass) env.bloomPass.strength = isDark ? 0.22 : 0.14;
    if (env.rectAoMat) env.rectAoMat.opacity = isDark ? 0.45 : 0.62;
    if (env.radialAoMat) env.radialAoMat.opacity = isDark ? 0.42 : 0.56;

    env.hemiLight.color.setHex(isDark ? 0x7690bd : 0xfff5e6);
    env.hemiLight.groundColor.setHex(isDark ? 0x2a241d : 0x9c8469);
    env.hemiLight.intensity = isDark ? 0.54 : 0.54;

    env.sunLight.color.setHex(isDark ? 0x8fb0e0 : 0xffe2bc);
    env.sunLight.intensity = isDark ? 0.44 : 1.02;

    if (env.fillLight) {
      env.fillLight.color.setHex(isDark ? 0x556a92 : 0xcce3ff);
      env.fillLight.intensity = isDark ? 0.22 : 0.24;
    }

    (env.warmLamps || []).forEach((pl) => {
      pl.intensity = isDark ? 1.25 : 0.26;
    });

    Object.values(env.zonePads || {}).forEach((zp) => {
      zp.mat.color.setHex(isDark ? zp.dark : zp.light);
      zp.mat.opacity = isDark ? 0.44 : 0.42;
    });
  }, [theme, sceneReadySeq]);

  useEffect(() => {
    if (threeRef.current.labelGroup) {
      threeRef.current.labelGroup.visible = showLabels;
    }
  }, [showLabels, sceneReadySeq]);

  // ---------------- BUILD & UPDATE ALL 148 INSTANCED ERGONOMIC CHAIRS + LIVED-IN PROPS ----------------
  useEffect(() => {
    const t = threeRef.current;
    if (!t.scene || !seats.length || !t.sharedChairGeos) return;

    if (!t.fabricTextures) {
      t.fabricTextures = createFabricTextures(t.maxAniso);
    }

    const geos = t.sharedChairGeos;
    const {
      steelMat,
      chromeMat,
      shellMat,
      radialAoMat,
      hitboxMat,
      darkWoodMat,
      screenMats,
    } = t.envObjects;
    const nextSeatColliders = [];

    const activeCodes = new Set(seats.map((s) => s.code));
    let structureChanged = false;

    t.seatMeshes.forEach((entry, code) => {
      if (!activeCodes.has(code)) {
        t.scene.remove(entry.group);
        entry.fabricMat.dispose();
        entry.ringMat.dispose();
        t.seatMeshes.delete(code);
        structureChanged = true;
      }
    });

    seats.forEach((seat, sIdx) => {
      let entry = t.seatMeshes.get(seat.code);
      if (!entry) {
        structureChanged = true;
        const group = new THREE.Group();
        group.position.set(seat.position.x, 0, seat.position.z);
        group.rotation.y = seat.position.rotationY || 0;
        group.userData = { isSeat: true, seatCode: seat.code };

        const fabricMat = new THREE.MeshPhysicalMaterial({
          map: t.fabricTextures.map,
          bumpMap: t.fabricTextures.bumpMap,
          bumpScale: 0.01,
          color: STATUS_COLORS.available,
          roughness: 0.88,
          metalness: 0.01,
          sheen: 0.55,
          sheenRoughness: 0.72,
          sheenColor: new THREE.Color(0xffffff),
          transparent: true,
          opacity: 1,
        });

        // Merged upholstery (cushion + backrest = 1 draw call per seat!)
        const fabricMesh = new THREE.Mesh(geos.fabricMerged, fabricMat);
        fabricMesh.castShadow = true;
        fabricMesh.receiveShadow = true;
        fabricMesh.frustumCulled = false;
        fabricMesh.userData = { isSeat: true, seatCode: seat.code };

        // Lightweight invisible raycast hitbox (0 draw calls, O(1) fast intersection!)
        const hitBox = new THREE.Mesh(geos.hitBox, hitboxMat);
        hitBox.userData = { isSeat: true, seatCode: seat.code };
        hitBox.frustumCulled = false;

        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x0ea5e9,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.9,
        });
        const ringMesh = new THREE.Mesh(geos.ring, ringMat);
        ringMesh.rotation.x = -Math.PI / 2;
        ringMesh.position.y = 0.026;
        ringMesh.visible = false;

        const mineBeacon = new THREE.Mesh(
          geos.beacon,
          new THREE.MeshStandardMaterial({
            color: 0xc8102e,
            emissive: 0xc8102e,
            emissiveIntensity: 0.72,
            roughness: 0.22,
          })
        );
        mineBeacon.position.y = 1.52;
        mineBeacon.visible = false;

        group.add(fabricMesh, hitBox, ringMesh, mineBeacon);
        t.scene.add(group);

        entry = { group, fabricMesh, hitBox, fabricMat, ringMesh, ringMat, mineBeacon };
        t.seatMeshes.set(seat.code, entry);
      }

      entry.group.position.set(seat.position.x, 0, seat.position.z);
      entry.group.rotation.y = seat.position.rotationY || 0;

      nextSeatColliders.push({
        minX: seat.position.x - 0.2,
        maxX: seat.position.x + 0.2,
        minZ: seat.position.z - 0.2,
        maxZ: seat.position.z + 0.2,
        ignoreKey: seat.code,
      });

      const colorHex = seat.isMaintenance
        ? 0x64748b
        : STATUS_COLORS[seat.status] ?? STATUS_COLORS.available;
      const isSelected = selectedSeatCode === seat.code;
      const isMatched = !matchedSeatCodes || matchedSeatCodes.has(seat.code);

      entry.fabricMat.color.setHex(colorHex);
      entry.fabricMat.opacity = isMatched ? 1.0 : 0.2;

      if (isSelected) {
        entry.fabricMat.emissive.setHex(colorHex);
        entry.fabricMat.emissiveIntensity = 0.36;
      } else if (seat.isMine) {
        entry.fabricMat.emissive.setHex(colorHex);
        entry.fabricMat.emissiveIntensity = 0.24;
      } else {
        entry.fabricMat.emissive.setHex(0x000000);
        entry.fabricMat.emissiveIntensity = 0;
      }

      entry.ringMesh.visible = isSelected || Boolean(seat.isMine);
      entry.ringMat.color.setHex(seat.isMine ? 0xc8102e : 0x0ea5e9);
      entry.mineBeacon.visible = Boolean(seat.isMine);

      // Lived-in realistic laptop/notebook/coffee mug on occupied/away non-PC desks!
      if (!seat.hasPC && (seat.status === 'occupied' || seat.status === 'away') && !seat.isMaintenance) {
        if (!t.studyProps.has(seat.code) && t.studyProps.size < 18) {
          const rotY = seat.position.rotationY || 0;
          const forwardOffset = seat.zone === 'CUA_SO' ? 0.78 : seat.zone === 'PC_12' ? 0.56 : 0.52;
          const px = seat.position.x + Math.sin(rotY) * forwardOffset;
          const pz = seat.position.z + Math.cos(rotY) * forwardOffset;
          const prop = buildStudyPropCluster(sIdx, {
            chromeMat,
            screenMat: screenMats[sIdx % screenMats.length],
            darkWoodMat,
          });
          prop.position.set(px, 0.772, pz);
          prop.rotation.y = rotY + Math.PI;
          t.scene.add(prop);
          t.studyProps.set(seat.code, prop);
        }
      } else if (t.studyProps.has(seat.code)) {
        const oldProp = t.studyProps.get(seat.code);
        t.scene.remove(oldProp);
        t.studyProps.delete(seat.code);
      }
    });

    // Rebuild 4 ultra-fast InstancedMeshes for ALL 148 chair frames, chrome stems, back shells & contact AO!
    if (structureChanged || !t.seatHardwareInstanced) {
      if (t.seatHardwareInstanced) {
        t.scene.remove(
          t.seatHardwareInstanced.frameMesh,
          t.seatHardwareInstanced.stemMesh,
          t.seatHardwareInstanced.shellMesh,
          t.seatHardwareInstanced.aoMesh
        );
      }

      const count = seats.length;
      const frameMesh = new THREE.InstancedMesh(geos.frameMerged, steelMat, count);
      const stemMesh = new THREE.InstancedMesh(geos.chromeStem, chromeMat, count);
      const shellMesh = new THREE.InstancedMesh(geos.backShell, shellMat, count);
      const aoMesh = new THREE.InstancedMesh(geos.contactAO, radialAoMat, count);

      frameMesh.castShadow = true;
      frameMesh.receiveShadow = true;
      shellMesh.castShadow = true;
      aoMesh.renderOrder = 1;
      [frameMesh, stemMesh, shellMesh, aoMesh].forEach((m) => {
        m.frustumCulled = false;
      });

      const dummy = new THREE.Object3D();
      const codeToIndex = new Map();
      const originalMatrices = [];

      seats.forEach((seat, idx) => {
        dummy.position.set(seat.position.x, 0, seat.position.z);
        dummy.rotation.set(0, seat.position.rotationY || 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        const matCopy = dummy.matrix.clone();
        originalMatrices.push(matCopy);
        codeToIndex.set(seat.code, idx);

        frameMesh.setMatrixAt(idx, matCopy);
        stemMesh.setMatrixAt(idx, matCopy);
        shellMesh.setMatrixAt(idx, matCopy);
        aoMesh.setMatrixAt(idx, matCopy);
      });

      frameMesh.instanceMatrix.needsUpdate = true;
      stemMesh.instanceMatrix.needsUpdate = true;
      shellMesh.instanceMatrix.needsUpdate = true;
      aoMesh.instanceMatrix.needsUpdate = true;

      t.scene.add(frameMesh, stemMesh, shellMesh, aoMesh);
      t.seatHardwareInstanced = {
        frameMesh,
        stemMesh,
        shellMesh,
        aoMesh,
        codeToIndex,
        originalMatrices,
        hiddenIndex: -1,
      };

      t.seatHitboxes = Array.from(t.seatMeshes.values()).map((e) => e.hitBox);
    }

    t.seatColliders = nextSeatColliders;
    t.allColliders = t.staticColliders.concat(nextSeatColliders);
  }, [seats, selectedSeatCode, matchedSeatCodes, sceneReadySeq]);

  // Sync 16 lockers LED status (Trống = xanh lá, Đang dùng = đỏ, Của bạn = xanh dương)
  useEffect(() => {
    const t = threeRef.current;
    if (!t.lockers || t.lockers.length === 0) return;
    t.lockers.forEach((lk, idx) => {
      if (!lk.ledMat) return;
      const data = lockers.find((item) => item.number === idx + 1);
      const hex = !data || data.status === 'available'
        ? 0x10b981
        : data.isMine
        ? 0x0ea5e9
        : 0xc8102e;
      lk.ledMat.color.setHex(hex);
      lk.ledMat.emissive.setHex(hex);
    });
  }, [lockers, sceneReadySeq]);

  const currentPovSeat = seats.find((s) => s.code === (seatedCode || selectedSeatCode));

  return (
    <div
      className={`relative w-full h-full min-h-[420px] overflow-hidden bg-zinc-950 select-none ${
        isFullscreen ? 'rounded-none border-0' : 'rounded-xl border border-zinc-200 dark:border-zinc-800'
      }`}
    >
      {/* Three.js Canvas */}
      <div ref={containerRef} className="w-full h-full" />

      {/* FPS Crosshair & E/F Interaction Prompt */}
      {cameraMode === 'fps_walk' && pointerLocked && (
        <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center">
          <div className="w-2 h-2 rounded-full bg-white ring-2 ring-black/60" />
          {crosshairPrompt && (
            <div className="mt-4 px-3 py-1.5 rounded-lg bg-zinc-950/90 backdrop-blur-md text-zinc-100 text-xs font-semibold border border-zinc-800">
              {crosshairPrompt}
            </div>
          )}
        </div>
      )}

      {/* FPS Paused Overlay */}
      {cameraMode === 'fps_walk' && !pointerLocked && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-zinc-950/40 backdrop-blur-[2px] pointer-events-none animate-ui-fade">
          <div className="pointer-events-auto bg-zinc-950/95 text-zinc-100 px-6 py-5 rounded-2xl border border-zinc-800 text-center space-y-3.5 max-w-sm animate-ui-modal">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="text-sm font-bold">Chế độ đi bộ FPS đang tạm dừng</div>
              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                Nhấn tiếp tục để xoay góc nhìn 360° • <strong className="text-zinc-200">WASD</strong> đi lại •{' '}
                <strong className="text-zinc-200">E</strong> đặt ghế / mở tủ • <strong className="text-zinc-200">F</strong> ngồi thử.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={requestFpsPointerLock}
                className="h-9 px-4 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold cursor-pointer transition-colors"
              >
                Tiếp tục FPS
              </button>
              <button
                type="button"
                onClick={goOverview}
                className="h-9 px-4 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 text-xs font-medium cursor-pointer transition-colors"
              >
                Về Toàn cảnh
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Flat Monochrome Bottom HUD when in FPS or Seat View */}
      {cameraMode === 'fps_walk' ? (
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-10 flex flex-wrap items-center gap-3 bg-zinc-950/90 backdrop-blur-md text-zinc-100 px-3.5 py-2 rounded-xl border border-zinc-800">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <div className="text-xs leading-tight">
            <div className="font-semibold">
              {seatedCode ? `Đang ngồi thử tại ghế ${seatedCode}` : 'Chế độ đi bộ FPS'}
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5">
              <strong className="text-zinc-200">WASD</strong> đi •{' '}
              <strong className="text-zinc-200">Shift</strong> chạy •{' '}
              <strong className="text-zinc-200">E</strong> đặt / mở tủ •{' '}
              <strong className="text-zinc-200">F</strong> ngồi / đứng •{' '}
              <strong className="text-zinc-200">G</strong> Sáng/Tối •{' '}
              <strong className="text-zinc-200">ESC</strong> mở chuột
            </div>
          </div>
          <button
            type="button"
            onClick={goOverview}
            className="ml-auto h-7 px-2.5 rounded-lg bg-zinc-100 hover:bg-white text-zinc-950 text-xs font-semibold cursor-pointer transition-colors"
          >
            Thoát FPS
          </button>
        </div>
      ) : cameraMode === 'seat_view' || cameraMode === 'seat_orbit' ? (
        <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-10 flex flex-wrap items-center gap-3 bg-zinc-950/90 backdrop-blur-md text-zinc-100 px-3.5 py-2 rounded-xl border border-zinc-800">
          <span className="w-2 h-2 rounded-full bg-zinc-200 shrink-0" />
          <div className="text-xs leading-tight">
            <div className="font-semibold">
              {cameraMode === 'seat_view'
                ? `Góc nhìn 360° tại ghế ${currentPovSeat?.code || ''}`
                : `Đang xoay quanh ghế ${currentPovSeat?.code || ''}`}
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5">
              Kéo xoay 360° • Lăn zoom • <strong className="text-zinc-200">G</strong> Sáng/Tối • <strong className="text-zinc-200">ESC</strong> Toàn cảnh
            </div>
          </div>
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={() => enterFpsWalkMode(true)}
              className="h-7 px-2.5 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5" />
              Đi bộ FPS
            </button>
            {currentPovSeat &&
              (cameraMode === 'seat_view' ? (
                <button
                  type="button"
                  onClick={() => enterSeatOrbit(currentPovSeat)}
                  className="h-7 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Compass className="w-3.5 h-3.5" />
                  Nhìn ngoài
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => sitInSeat(currentPovSeat, { keepFpsMode: false })}
                  className="h-7 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Ngồi thử
                </button>
              ))}
            <button
              type="button"
              onClick={goOverview}
              className="h-7 px-2.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 text-xs font-medium cursor-pointer transition-colors"
            >
              Toàn cảnh
            </button>
          </div>
        </div>
      ) : null}

      {/* Minimal Flat Monochrome Hover Tooltip */}
      {hoveredInfo && (
        <div
          className="pointer-events-none absolute z-20 px-3 py-2 rounded-lg bg-zinc-950 text-zinc-100 text-xs border border-zinc-800 shadow-lg max-w-[250px]"
          style={{
            left: Math.min(tooltipPos.x + 14, (containerRef.current?.clientWidth || 600) - 255),
            top: Math.max(12, tooltipPos.y - 74),
          }}
        >
          {hoveredInfo.type === 'seat' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-sm">{hoveredInfo.seat.code}</span>
                <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-zinc-300">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      hoveredInfo.seat.isMaintenance
                        ? 'bg-zinc-400'
                        : hoveredInfo.seat.status === 'available'
                        ? 'bg-emerald-500'
                        : hoveredInfo.seat.status === 'pending_payment'
                        ? 'bg-amber-500'
                        : hoveredInfo.seat.status === 'away'
                        ? 'bg-orange-500'
                        : 'bg-ptit'
                    }`}
                  />
                  {hoveredInfo.seat.isMaintenance ? 'Bảo trì' : getStatusLabel(hoveredInfo.seat.status)}
                </span>
              </div>
              <div className="text-[11px] text-zinc-400 mt-0.5">{hoveredInfo.seat.zoneName}</div>
              {hoveredInfo.seat.studyBuddyEnabled && (
                <div className="mt-1 px-1.5 py-0.5 rounded bg-indigo-950/80 border border-indigo-700/60 text-[10px] text-indigo-200">
                  Ngồi ghép: {hoveredInfo.seat.studyBuddyCourse || 'Tìm bạn học cùng'}
                </div>
              )}
              <div className="flex items-center justify-between gap-2 mt-1.5 pt-1.5 border-t border-zinc-800 text-[10.5px] text-zinc-300 tabular-nums">
                <span>
                  {[
                    hoveredInfo.seat.hasPC ? 'PC' : null,
                    'Ổ điện',
                    hoveredInfo.seat.nearWindow ? 'Cửa sổ' : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <span className="font-semibold text-white">
                  {formatVND(hoveredInfo.seat.pricePerHour)}/h
                </span>
              </div>
            </>
          ) : hoveredInfo.type === 'locker' ? (
            <div className="flex items-center gap-2">
              <DoorOpen className="w-4 h-4 text-zinc-300 shrink-0" />
              <div>
                <div className="font-semibold flex items-center gap-1.5">
                  <span>Tủ đồ #{hoveredInfo.number}</span>
                  {hoveredInfo.lockerData && (
                    <span
                      className={`text-[9.5px] px-1.5 py-0.5 rounded font-semibold ${
                        hoveredInfo.lockerData.isMine
                          ? 'bg-sky-500/20 text-sky-300'
                          : hoveredInfo.lockerData.status === 'occupied'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {hoveredInfo.lockerData.isMine
                        ? `Của bạn${hoveredInfo.lockerData.pinCode ? ` • PIN ${hoveredInfo.lockerData.pinCode}` : ''}`
                        : hoveredInfo.lockerData.status === 'occupied'
                        ? `Đang dùng (${hoveredInfo.lockerData.seatCode})`
                        : 'Trống'}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-zinc-400">
                  Nhấn để {hoveredInfo.isOpen ? 'đóng cửa tủ' : 'mở cửa tủ'}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="font-semibold text-zinc-100">Khu vực nhân viên</div>
              <div className="text-[11px] text-zinc-400 mt-0.5">{hoveredInfo.label}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
