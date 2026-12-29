import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RotateCcw } from 'lucide-react';
import { PIECE_DEFS, TRAY_H, TRAY_W, WOOD_META } from '../data/kits';
import { PlacedPiece, WoodKey } from '../types/moduwood';
import { getPieceHeightU, getPolyBounds, getTransformedPoly } from '../utils/geometry';

interface Wood3DViewportProps {
  pieces: PlacedPiece[];
  cameraPreset?: { theta: number; phi: number; radius: number } | null;
  targetPoly?: [number, number][];
  hintLines?: [[number, number], [number, number]][];
  showHint?: boolean;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createWoodTexture(woodKey: WoodKey, maxAnisotropy: number): THREE.CanvasTexture {
  const meta = WOOD_META[woodKey];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = meta.fill;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = meta.grain;
    ctx.globalAlpha = 0.26;
    for (let i = 0; i < 36; i++) {
      ctx.lineWidth = (i % 3) * 0.7 + 0.8;
      ctx.beginPath();
      const yBase = (i / 36) * 256;
      ctx.moveTo(0, yBase);
      ctx.bezierCurveTo(
        85,
        yBase + Math.sin(i * 0.8) * 6,
        170,
        yBase - Math.cos(i * 0.7) * 6,
        256,
        yBase + (i % 2 === 0 ? 3 : -3),
      );
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(0.32, 0.32);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export const Wood3DViewport: React.FC<Wood3DViewportProps> = ({
  pieces,
  cameraPreset,
  targetPoly,
  hintLines,
  showHint = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    targetGroup: THREE.Group;
    piecesGroup: THREE.Group;
    materials: Record<WoodKey, THREE.MeshStandardMaterial>;
    textures: THREE.CanvasTexture[];
    envRT: THREE.WebGLRenderTarget;
    orbit: { theta: number; phi: number; radius: number; dragging: boolean; lastX: number; lastY: number };
    requestRender: () => void;
    updateCamera: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let frameId = 0;
    let disposed = false;

    try {
      const width = Math.max(260, container.clientWidth || 520);
      const height = Math.max(195, container.clientHeight || 390);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf2ece2);

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      // Studio environment reflections
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmrem.dispose();

      // Warm key + cool hemisphere fill
      const hemi = new THREE.HemisphereLight(0xf6f9fc, 0xceb89c, 0.72);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.05);
      keyLight.position.set(6.5, 12, 7.5);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xd9e6ec, 0.35);
      rimLight.position.set(-7, 6, -6);
      scene.add(rimLight);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const textures: THREE.CanvasTexture[] = [];
      const materials = {} as Record<WoodKey, THREE.MeshStandardMaterial>;
      (Object.keys(WOOD_META) as WoodKey[]).forEach((wk) => {
        const tex = createWoodTexture(wk, maxAniso);
        textures.push(tex);
        materials[wk] = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.62,
          metalness: 0.03,
        });
      });

      // Wooden 8x6 tray base + 4 rim walls
      const trayMat = new THREE.MeshStandardMaterial({ color: 0xe3d1b7, roughness: 0.84 });
      const wallMat = new THREE.MeshStandardMaterial({ color: 0xba956d, roughness: 0.74 });
      const staticGeoms: THREE.BufferGeometry[] = [];

      const baseGeom = new THREE.BoxGeometry(TRAY_W + 0.14, 0.32, TRAY_H + 0.14);
      staticGeoms.push(baseGeom);
      const baseMesh = new THREE.Mesh(baseGeom, trayMat);
      baseMesh.position.y = -0.16;
      baseMesh.receiveShadow = true;
      scene.add(baseMesh);

      const wallH = 0.46;
      const wallT = 0.24;
      const wallSpecs: [number, number, number, number, number, number][] = [
        [TRAY_W + wallT * 2, wallH, wallT, 0, wallH / 2 - 0.1, -(TRAY_H / 2 + wallT / 2)],
        [TRAY_W + wallT * 2, wallH, wallT, 0, wallH / 2 - 0.1, TRAY_H / 2 + wallT / 2],
        [wallT, wallH, TRAY_H, -(TRAY_W / 2 + wallT / 2), wallH / 2 - 0.1, 0],
        [wallT, wallH, TRAY_H, TRAY_W / 2 + wallT / 2, wallH / 2 - 0.1, 0],
      ];
      wallSpecs.forEach(([gw, gh, gd, px, py, pz]) => {
        const g = new THREE.BoxGeometry(gw, gh, gd);
        staticGeoms.push(g);
        const mesh = new THREE.Mesh(g, wallMat);
        mesh.position.set(px, py, pz);
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = true;
        scene.add(mesh);
      });

      // Subtle 1u (3cm) floor grid with slight offset to prevent Z-fighting
      const gridMat = new THREE.LineBasicMaterial({
        color: 0xbba282,
        transparent: true,
        opacity: 0.42,
      });
      const pts: THREE.Vector3[] = [];
      for (let x = 0; x <= TRAY_W; x++) {
        const wx = x - TRAY_W / 2;
        pts.push(new THREE.Vector3(wx, 0.02, -TRAY_H / 2), new THREE.Vector3(wx, 0.02, TRAY_H / 2));
      }
      for (let y = 0; y <= TRAY_H; y++) {
        const wz = y - TRAY_H / 2;
        pts.push(new THREE.Vector3(-TRAY_W / 2, 0.02, wz), new THREE.Vector3(TRAY_W / 2, 0.02, wz));
      }
      const gridGeom = new THREE.BufferGeometry().setFromPoints(pts);
      staticGeoms.push(gridGeom);
      const gridLine = new THREE.LineSegments(gridGeom, gridMat);
      scene.add(gridLine);

      const targetGroup = new THREE.Group();
      scene.add(targetGroup);

      const piecesGroup = new THREE.Group();
      scene.add(piecesGroup);

      const orbit = {
        theta: 0.56,
        phi: 0.9,
        radius: 11.2,
        dragging: false,
        lastX: 0,
        lastY: 0,
      };

      const updateCamera = () => {
        const sinPhi = Math.sin(orbit.phi);
        camera.position.set(
          orbit.radius * sinPhi * Math.sin(orbit.theta),
          orbit.radius * Math.cos(orbit.phi),
          orbit.radius * sinPhi * Math.cos(orbit.theta),
        );
        camera.lookAt(0, 0.35, 0);
      };

      let renderBusy = false;
      let renderDirty = false;

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame(() => {
          if (disposed) return;
          renderDirty = false;
          renderer.render(scene, camera);
          const done = () => {
            renderBusy = false;
            if (renderDirty && !disposed) requestRender();
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };

      updateCamera();
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const dom = renderer.domElement;
      const onPointerDown = (e: PointerEvent) => {
        orbit.dragging = true;
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;
        try {
          dom.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!orbit.dragging) return;
        const dx = e.clientX - orbit.lastX;
        const dy = e.clientY - orbit.lastY;
        orbit.lastX = e.clientX;
        orbit.lastY = e.clientY;
        orbit.theta -= dx * 0.009;
        orbit.phi = Math.max(0.28, Math.min(1.42, orbit.phi - dy * 0.009));
        updateCamera();
        requestRender();
      };
      const onPointerUp = (e: PointerEvent) => {
        orbit.dragging = false;
        try {
          dom.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };
      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        orbit.radius = Math.max(5.5, Math.min(19, orbit.radius + e.deltaY * 0.01));
        updateCamera();
        requestRender();
      };

      dom.addEventListener('pointerdown', onPointerDown);
      dom.addEventListener('pointermove', onPointerMove);
      dom.addEventListener('pointerup', onPointerUp);
      dom.addEventListener('pointercancel', onPointerUp);
      dom.addEventListener('wheel', onWheel, { passive: false });

      const resizeObserver = new ResizeObserver(() => {
        if (disposed || !container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          requestRender();
        }
      });
      resizeObserver.observe(container);

      sceneRefs.current = {
        scene,
        camera,
        renderer,
        targetGroup,
        piecesGroup,
        materials,
        textures,
        envRT,
        orbit,
        requestRender,
        updateCamera,
      };

      requestRender();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        dom.removeEventListener('pointerdown', onPointerDown);
        dom.removeEventListener('pointermove', onPointerMove);
        dom.removeEventListener('pointerup', onPointerUp);
        dom.removeEventListener('pointercancel', onPointerUp);
        dom.removeEventListener('wheel', onWheel);

        while (targetGroup.children.length > 0) {
          const child = targetGroup.children.pop() as THREE.Mesh;
          if (child.geometry) child.geometry.dispose();
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else if (child.material) child.material.dispose();
        }
        while (piecesGroup.children.length > 0) {
          const child = piecesGroup.children.pop() as THREE.Mesh;
          if (child.geometry) child.geometry.dispose();
        }
        staticGeoms.forEach((g) => g.dispose());
        Object.values(materials).forEach((m) => m.dispose());
        textures.forEach((t) => t.dispose());
        trayMat.dispose();
        wallMat.dispose();
        gridMat.dispose();
        envRT.dispose();
        renderer.dispose();
        sceneRefs.current = null;
      };
    } catch {
      setWebglFailed(true);
      return undefined;
    }
  }, []);

  // Sync camera preset changes
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs || !cameraPreset) return;
    refs.orbit.theta = cameraPreset.theta;
    refs.orbit.phi = cameraPreset.phi;
    refs.orbit.radius = cameraPreset.radius;
    refs.updateCamera();
    refs.requestRender();
  }, [cameraPreset]);

  // Rebuild 3D target polygon outline & optional hint lines on the wooden tray floor
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const { targetGroup, requestRender } = refs;

    while (targetGroup.children.length > 0) {
      const child = targetGroup.children.pop() as THREE.Mesh;
      if (child.geometry) child.geometry.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else if (child.material) child.material.dispose();
    }

    if (targetPoly && targetPoly.length >= 3) {
      let pts = targetPoly.map(([vx, vy]) => [vx - TRAY_W / 2, -(vy - TRAY_H / 2)]);
      let signedArea = 0;
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        signedArea += x1 * y2 - x2 * y1;
      }
      if (signedArea < 0) pts = pts.reverse();

      const shape = new THREE.Shape();
      pts.forEach(([px, py], idx) => {
        if (idx === 0) shape.moveTo(px, py);
        else shape.lineTo(px, py);
      });
      shape.closePath();

      const fillGeom = new THREE.ShapeGeometry(shape);
      const fillMat = new THREE.MeshBasicMaterial({
        color: 0xe85334,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const fillMesh = new THREE.Mesh(fillGeom, fillMat);
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.position.y = 0.025;
      targetGroup.add(fillMesh);

      // Bold coral border strips along every polygon edge
      const borderMat = new THREE.MeshStandardMaterial({
        color: 0xe85334,
        roughness: 0.45,
        metalness: 0.02,
      });
      for (let i = 0; i < targetPoly.length; i++) {
        const [x1, y1] = targetPoly[i];
        const [x2, y2] = targetPoly[(i + 1) % targetPoly.length];
        const wx1 = x1 - TRAY_W / 2;
        const wz1 = y1 - TRAY_H / 2;
        const wx2 = x2 - TRAY_W / 2;
        const wz2 = y2 - TRAY_H / 2;
        const dx = wx2 - wx1;
        const dz = wz2 - wz1;
        const len = Math.hypot(dx, dz);
        if (len < 0.001) continue;
        const edgeGeom = new THREE.BoxGeometry(len + 0.055, 0.018, 0.065);
        const edgeMesh = new THREE.Mesh(edgeGeom, borderMat);
        edgeMesh.position.set((wx1 + wx2) / 2, 0.032, (wz1 + wz2) / 2);
        edgeMesh.rotation.y = -Math.atan2(dz, dx);
        targetGroup.add(edgeMesh);
      }

      // Optional dashed hint divider lines when showHint is enabled
      if (showHint && hintLines && hintLines.length > 0) {
        const hintMat = new THREE.MeshBasicMaterial({
          color: 0xd9482b,
          transparent: true,
          opacity: 0.78,
        });
        hintLines.forEach(([p1, p2]) => {
          const wx1 = p1[0] - TRAY_W / 2;
          const wz1 = p1[1] - TRAY_H / 2;
          const wx2 = p2[0] - TRAY_W / 2;
          const wz2 = p2[1] - TRAY_H / 2;
          const dx = wx2 - wx1;
          const dz = wz2 - wz1;
          const len = Math.hypot(dx, dz);
          if (len < 0.05) return;
          const dashLen = 0.16;
          const gapLen = 0.12;
          const step = dashLen + gapLen;
          const angle = -Math.atan2(dz, dx);
          for (let d = 0.08; d < len - 0.04; d += step) {
            const segLen = Math.min(dashLen, len - d);
            const tMid = (d + segLen / 2) / len;
            const dashGeom = new THREE.BoxGeometry(segLen, 0.012, 0.038);
            const dashMesh = new THREE.Mesh(dashGeom, hintMat);
            dashMesh.position.set(wx1 + dx * tMid, 0.035, wz1 + dz * tMid);
            dashMesh.rotation.y = angle;
            targetGroup.add(dashMesh);
          }
        });
      }
    }

    requestRender();
  }, [targetPoly, hintLines, showHint]);

  // Rebuild 3D wooden blocks whenever pieces mutate
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const { piecesGroup, materials, requestRender } = refs;

    while (piecesGroup.children.length > 0) {
      const child = piecesGroup.children.pop() as THREE.Mesh;
      if (child.geometry) child.geometry.dispose();
    }

    const bevel = 0.04;
    for (const p of pieces) {
      const def = PIECE_DEFS[p.type];
      if (!def) continue;
      const poly = getTransformedPoly(p.type, p.x, p.y, p.rot, p.flip);
      if (poly.length < 3) continue;

      const heightU = getPieceHeightU(p.type);
      const b = getPolyBounds(poly);
      const worldCx = (b.minX + b.maxX) / 2 - TRAY_W / 2;
      const worldCz = (b.minY + b.maxY) / 2 - TRAY_H / 2;

      if (def.shapeKind === 'circle') {
        // 1u upright wooden cylinder (Ø3×3cm)
        const geom = new THREE.CylinderGeometry(0.47, 0.47, Math.max(0.2, heightU - 0.03), 28);
        const mesh = new THREE.Mesh(geom, materials[def.wood]);
        mesh.position.set(worldCx, (p.z || 0) + heightU / 2 + 0.015, worldCz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        piecesGroup.add(mesh);
        continue;
      }

      if (def.shapeKind === 'cylinder_bar') {
        // 2u horizontal wooden cylinder (Ø3×6cm) lying along X or Z according to rotation
        const spanLen = Math.max(1.5, Math.max(b.w, b.h) - 0.04);
        const geom = new THREE.CylinderGeometry(0.47, 0.47, spanLen, 28);
        const mesh = new THREE.Mesh(geom, materials[def.wood]);
        if (b.w >= b.h) {
          mesh.rotation.z = Math.PI / 2;
        } else {
          mesh.rotation.x = Math.PI / 2;
        }
        mesh.position.set(worldCx, (p.z || 0) + 0.48 + 0.015, worldCz);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        piecesGroup.add(mesh);
        continue;
      }

      let pts = poly.map(([vx, vy]) => [vx - TRAY_W / 2, -(vy - TRAY_H / 2)]);
      let signedArea = 0;
      for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        signedArea += x1 * y2 - x2 * y1;
      }
      if (signedArea < 0) pts = pts.reverse();

      const cx = pts.reduce((s, v) => s + v[0], 0) / pts.length;
      const cy = pts.reduce((s, v) => s + v[1], 0) / pts.length;
      const shape = new THREE.Shape();
      pts.forEach(([px, py], idx) => {
        const sx = cx + (px - cx) * 0.962;
        const sy = cy + (py - cy) * 0.962;
        if (idx === 0) shape.moveTo(sx, sy);
        else shape.lineTo(sx, sy);
      });
      shape.closePath();

      const geom = new THREE.ExtrudeGeometry(shape, {
        depth: Math.max(0.08, heightU - bevel * 2),
        bevelEnabled: true,
        bevelThickness: bevel,
        bevelSize: bevel * 0.65,
        bevelSegments: 2,
      });

      const mesh = new THREE.Mesh(geom, materials[def.wood]);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = (p.z || 0) + bevel + 0.02;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      piecesGroup.add(mesh);
    }

    requestRender();
  }, [pieces]);

  const handleResetCam = () => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.orbit.theta = 0.56;
    refs.orbit.phi = 0.9;
    refs.orbit.radius = 11.2;
    refs.updateCamera();
    refs.requestRender();
  };

  return (
    <div className="wood-frame-surface w-full max-w-[600px] p-2.5 sm:p-3.5 rounded-2xl">
      <div className="flex items-center justify-between px-1 mb-1.5 text-[11px] text-[#5B4531]">
        <span className="font-medium">3D 原木立体预览（8×6 格）</span>
        <button
          type="button"
          onClick={handleResetCam}
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5B4531] hover:text-[#2D2118] transition-colors whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" />
          重置视角
        </button>
      </div>
      <div className="relative w-full aspect-[8/6] rounded-xl overflow-hidden bg-[#F2ECE2] border border-[#D8C7B0] touch-none select-none">
        <div ref={mountRef} className="w-full h-full" />
        {webglFailed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#F2ECE2] text-[#6B5B4E]">
            <p className="text-sm font-semibold text-[#2D2118]">当前浏览器未启用 3D 渲染</p>
            <p className="text-xs mt-1 max-w-xs">
              请切回「2D 托盘」继续搭建、玩数感游戏或打印 1:1 实寸任务卡，所有核心功能均正常可用。
            </p>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between px-1 mt-1.5 text-[11px] text-[#6B5B4E]">
        <span>单指拖拽旋转 · 滚轮缩放</span>
        <span className="font-mono tabular-nums">1 单位 = 3cm · 24×18cm</span>
      </div>
    </div>
  );
};
