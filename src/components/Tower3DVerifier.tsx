import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCcw, X } from 'lucide-react';
import { TowerViewKind } from '../utils/gameGenerators';

type VerifierPreset = 'iso' | 'topview' | 'frontview' | 'leftview' | 'rightview';

interface Tower3DVerifierProps {
  heights: number[][];
  targetView?: TowerViewKind;
  onClose?: () => void;
}

const PRESET_BUTTONS: Array<{ id: VerifierPreset; label: string }> = [
  { id: 'iso', label: '等轴立体' },
  { id: 'topview', label: '🐦 小鸟俯视' },
  { id: 'frontview', label: '🐑 正面平视' },
  { id: 'leftview', label: '🐑 左侧平视' },
  { id: 'rightview', label: '🐑 右侧平视' },
];

function createBeechTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ECD2A4';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#D8B682';
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 28; i++) {
      ctx.lineWidth = (i % 3) * 0.6 + 0.8;
      const y = (i / 28) * 256;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + Math.sin(i) * 5, 170, y - Math.cos(i) * 5, 256, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getPresetCameraState(
  preset: VerifierPreset,
  dist: number,
  centerY: number,
): { pos: THREE.Vector3; up: THREE.Vector3 } {
  switch (preset) {
    case 'topview':
      // Bird looking straight down: Back (-z) is screen UP, Coral-Red Front (+z) is screen DOWN
      return {
        pos: new THREE.Vector3(0, centerY + dist * 1.15, 0.001),
        up: new THREE.Vector3(0, 0, -1),
      };
    case 'frontview':
      // Sheep standing in front of Coral-Red edge (+z) looking toward Back (-z)
      return {
        pos: new THREE.Vector3(0, centerY, dist * 1.12),
        up: new THREE.Vector3(0, 1, 0),
      };
    case 'leftview':
      // Sheep standing on LEFT (-x) looking +x: Back (-z) is screen LEFT, Coral-Red Front (+z) is screen RIGHT
      return {
        pos: new THREE.Vector3(-dist * 1.12, centerY, 0),
        up: new THREE.Vector3(0, 1, 0),
      };
    case 'rightview':
      // Sheep standing on RIGHT (+x) looking -x: Coral-Red Front (+z) is screen LEFT, Back (-z) is screen RIGHT
      return {
        pos: new THREE.Vector3(dist * 1.12, centerY, 0),
        up: new THREE.Vector3(0, 1, 0),
      };
    case 'iso':
    default:
      // Matches IsometricTowerSvg: Front-Right closest, Coral-Red Front edge on lower-left
      return {
        pos: new THREE.Vector3(dist * 0.66, centerY + dist * 0.64, dist * 0.66),
        up: new THREE.Vector3(0, 1, 0),
      };
  }
}

export const Tower3DVerifier: React.FC<Tower3DVerifierProps> = ({ heights, targetView, onClose }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const initialPreset: VerifierPreset =
    targetView && targetView !== 'count' ? targetView : 'iso';
  const [activePreset, setActivePreset] = useState<VerifierPreset>('iso');

  const controllerRef = useRef<{
    goToPreset: (preset: VerifierPreset, instant?: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let rafId = 0;
    let disposed = false;

    const rows = heights.length;
    const cols = heights[0]?.length || 2;
    const maxH = Math.max(1, ...heights.flat());
    const centerY = maxH * 0.45;
    const dist = Math.max(rows, cols, maxH) * 2.85 + 3.8;
    const lookTarget = new THREE.Vector3(0, centerY, 0);

    try {
      const width = Math.max(240, container.clientWidth || 420);
      const height = Math.max(180, container.clientHeight || 240);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf6f1e8);

      // Narrower FOV (24 deg) minimizes perspective skew so straight-on views closely match 2D orthographic silhouettes
      const camera = new THREE.PerspectiveCamera(24, width / height, 0.1, 100);
      const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Studio lighting
      const hemi = new THREE.HemisphereLight(0xffffff, 0xd8c3a5, 0.92);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff5e6, 0.95);
      key.position.set(6, 11, 7);
      scene.add(key);

      const fill = new THREE.DirectionalLight(0xe2edf4, 0.45);
      fill.position.set(-7, 5, -6);
      scene.add(fill);

      const disposables: Array<{ dispose: () => void }> = [];

      // Wooden baseplate
      const baseGeom = new THREE.BoxGeometry(cols + 0.3, 0.18, rows + 0.3);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0xebdcca, roughness: 0.85 });
      const baseMesh = new THREE.Mesh(baseGeom, baseMat);
      baseMesh.position.set(0, -0.09, 0);
      scene.add(baseMesh);
      disposables.push(baseGeom, baseMat);

      // Subtle floor grid lines
      const gridPts: THREE.Vector3[] = [];
      for (let c = 0; c <= cols; c++) {
        const gx = c - cols / 2;
        gridPts.push(new THREE.Vector3(gx, 0.008, -rows / 2), new THREE.Vector3(gx, 0.008, rows / 2));
      }
      for (let r = 0; r <= rows; r++) {
        const gz = r - rows / 2;
        gridPts.push(new THREE.Vector3(-cols / 2, 0.008, gz), new THREE.Vector3(cols / 2, 0.008, gz));
      }
      const gridGeom = new THREE.BufferGeometry().setFromPoints(gridPts);
      const gridMat = new THREE.LineBasicMaterial({ color: 0xbba386, transparent: true, opacity: 0.55 });
      scene.add(new THREE.LineSegments(gridGeom, gridMat));
      disposables.push(gridGeom, gridMat);

      // Coral-Red FRONT edge bar (+z) — exact directional anchor matching 2D cards!
      const frontGeom = new THREE.BoxGeometry(cols + 0.3, 0.22, 0.16);
      const frontMat = new THREE.MeshStandardMaterial({ color: 0xe85334, roughness: 0.45 });
      const frontBar = new THREE.Mesh(frontGeom, frontMat);
      frontBar.position.set(0, -0.05, rows / 2 + 0.17);
      scene.add(frontBar);
      disposables.push(frontGeom, frontMat);

      // 3cm Beechwood 1u Cubes with subtle crisp outlines
      const woodTex = createBeechTexture();
      const cubeMat = new THREE.MeshStandardMaterial({
        map: woodTex,
        roughness: 0.58,
        metalness: 0.02,
      });
      const cubeGeom = new THREE.BoxGeometry(0.96, 0.96, 0.96);
      const edgeGeom = new THREE.EdgesGeometry(cubeGeom);
      const edgeMat = new THREE.LineBasicMaterial({ color: 0x8c6239, transparent: true, opacity: 0.72 });
      disposables.push(woodTex, cubeMat, cubeGeom, edgeGeom, edgeMat);

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const h = heights[r][c];
          const wx = c - (cols - 1) / 2;
          const wz = r - (rows - 1) / 2;
          for (let z = 0; z < h; z++) {
            const mesh = new THREE.Mesh(cubeGeom, cubeMat);
            mesh.position.set(wx, z + 0.49, wz);
            const edges = new THREE.LineSegments(edgeGeom, edgeMat);
            mesh.add(edges);
            scene.add(mesh);
          }
        }
      }

      // Smooth time-based spherical orbit transition (1.6s ease-in-out) & free drag orbit
      const ORBIT_DURATION_MS = 1600;
      const AUTO_GLIDE_DELAY_MS = 850;
      const isoStart = getPresetCameraState('iso', dist, centerY);
      const curPos = isoStart.pos.clone();
      const curUp = isoStart.up.clone();
      const targetPos = isoStart.pos.clone();
      const targetUp = isoStart.up.clone();
      const startUp = isoStart.up.clone();
      const startSph = new THREE.Spherical();
      const endSph = new THREE.Spherical();
      const curSph = new THREE.Spherical();
      const tmpOffset = new THREE.Vector3();
      let deltaTheta = 0;
      let animStartTime = 0;
      let animActive = false;

      // Drag spherical orbit state
      let dragging = false;
      let lastX = 0;
      let lastY = 0;

      const applyCam = () => {
        camera.position.copy(curPos);
        camera.up.copy(curUp).normalize();
        camera.lookAt(lookTarget);
        renderer.render(scene, camera);
      };

      const easeInOutCubic = (t: number) =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      const tick = (now: number) => {
        if (disposed || !animActive) return;
        const rawT = Math.min(1, (now - animStartTime) / ORBIT_DURATION_MS);
        if (rawT >= 1) {
          curPos.copy(targetPos);
          curUp.copy(targetUp);
          applyCam();
          animActive = false;
          return;
        }
        const eased = easeInOutCubic(rawT);
        curSph.radius = startSph.radius + (endSph.radius - startSph.radius) * eased;
        curSph.phi = startSph.phi + (endSph.phi - startSph.phi) * eased;
        curSph.theta = startSph.theta + deltaTheta * eased;
        tmpOffset.setFromSpherical(curSph);
        curPos.copy(lookTarget).add(tmpOffset);

        curUp.copy(startUp).lerp(targetUp, eased);
        if (curUp.lengthSq() < 1e-6) {
          curUp.set(0, 1, 0);
        } else {
          curUp.normalize();
        }
        applyCam();
        rafId = requestAnimationFrame(tick);
      };

      const goToPreset = (preset: VerifierPreset, instant = false) => {
        const st = getPresetCameraState(preset, dist, centerY);
        targetPos.copy(st.pos);
        targetUp.copy(st.up);
        cancelAnimationFrame(rafId);
        if (instant) {
          animActive = false;
          curPos.copy(st.pos);
          curUp.copy(st.up);
          applyCam();
          return;
        }

        startSph.setFromVector3(tmpOffset.copy(curPos).sub(lookTarget));
        endSph.setFromVector3(tmpOffset.copy(targetPos).sub(lookTarget));
        startUp.copy(curUp);

        // Avoid awkward spin at the top pole when entering/leaving topview
        if (endSph.phi < 0.02) {
          deltaTheta = 0;
        } else if (startSph.phi < 0.02) {
          startSph.theta = endSph.theta;
          deltaTheta = 0;
        } else {
          deltaTheta = endSph.theta - startSph.theta;
          while (deltaTheta > Math.PI) deltaTheta -= Math.PI * 2;
          while (deltaTheta < -Math.PI) deltaTheta += Math.PI * 2;
        }

        animStartTime = performance.now();
        animActive = true;
        rafId = requestAnimationFrame(tick);
      };

      controllerRef.current = { goToPreset };
      applyCam();

      // Pointer drag orbit
      const dom = renderer.domElement;
      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        animActive = false;
        cancelAnimationFrame(rafId);
        lastX = e.clientX;
        lastY = e.clientY;
        try {
          dom.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;

        const offset = curPos.clone().sub(lookTarget);
        const sph = new THREE.Spherical().setFromVector3(offset);
        sph.theta -= dx * 0.011;
        sph.phi = Math.max(0.08, Math.min(Math.PI * 0.49, sph.phi - dy * 0.011));
        offset.setFromSpherical(sph);
        curPos.copy(lookTarget).add(offset);
        curUp.set(0, 1, 0);
        targetPos.copy(curPos);
        targetUp.copy(curUp);
        applyCam();
      };
      const onPointerUp = (e: PointerEvent) => {
        dragging = false;
        try {
          dom.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };

      dom.addEventListener('pointerdown', onPointerDown);
      dom.addEventListener('pointermove', onPointerMove);
      dom.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('pointercancel', onPointerUp);

      const resizeObserver = new ResizeObserver(() => {
        if (disposed || !container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          applyCam();
        }
      });
      resizeObserver.observe(container);

      // Pause briefly on the isometric tower, then slowly orbit to the asked view so kids watch 3D project to 2D
      const autoTimer =
        initialPreset !== 'iso'
          ? window.setTimeout(() => {
              if (!disposed) {
                setActivePreset(initialPreset);
                goToPreset(initialPreset, false);
              }
            }, AUTO_GLIDE_DELAY_MS)
          : 0;

      return () => {
        disposed = true;
        if (autoTimer) window.clearTimeout(autoTimer);
        cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointercancel', onPointerUp);
        disposables.forEach((d) => d.dispose());
        renderer.dispose();
        controllerRef.current = null;
      };
    } catch {
      setWebglFailed(true);
      return undefined;
    }
  }, [heights, initialPreset]);

  const handleSelectPreset = (preset: VerifierPreset) => {
    setActivePreset(preset);
    controllerRef.current?.goToPreset(preset, false);
  };

  return (
    <div className="max-w-xl mx-auto rounded-2xl border border-[#DFD5C5] bg-[#FAF8F5] p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold text-[#2D2118]">3D 立体旋转验证器</span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C43C20]">
            <span className="w-3 h-1.5 rounded-full bg-[#E85334] inline-block" />
            珊瑚红条 = 正前方前缘
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleSelectPreset('iso')}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#5E4E41] hover:text-[#2D2118]"
          >
            <RotateCcw className="w-3 h-3" />
            复位立体
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#DFD5C5] hover:border-[#2D2118] text-[11px] font-bold text-[#2D2118] transition-colors"
            >
              <X className="w-3 h-3" />
              返回题目图
            </button>
          )}
        </div>
      </div>

      {/* Interactive WebGL Viewport */}
      <div className="relative w-full h-[215px] sm:h-[245px] rounded-xl overflow-hidden bg-[#F6F1E8] border border-[#E4D9C8] touch-none select-none cursor-grab active:cursor-grabbing">
        <div ref={mountRef} className="w-full h-full" />
        {webglFailed && (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-[#6B5B4E]">
            当前浏览器暂不支持 3D 预览，请直接对照题图珊瑚红前缘核对视图。
          </div>
        )}
        <div className="pointer-events-none absolute bottom-2 right-2.5 px-2 py-0.5 rounded-md bg-white/80 text-[10px] font-medium text-[#6B5B4E]">
          单指拖拽可 360° 自由观察
        </div>
      </div>

      {/* 1-Click Orthographic View Preset Switcher */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {PRESET_BUTTONS.map((btn) => {
          const isCurrent = activePreset === btn.id;
          const isAsked = targetView === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => handleSelectPreset(btn.id)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors border ${
                isCurrent
                  ? 'bg-[#2D2118] text-white border-[#2D2118]'
                  : isAsked
                  ? 'bg-[#FEF3F0] text-[#C43C20] border-[#F2C6BA] hover:bg-[#FDE7E1]'
                  : 'bg-white text-[#5E4E41] border-[#E4D9C8] hover:border-[#C9B8A3]'
              }`}
            >
              {btn.label}
              {isAsked && !isCurrent ? '（本题）' : ''}
            </button>
          );
        })}
      </div>
    </div>
  );
};
