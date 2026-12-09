import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { AvatarQuality } from '../../store/useSettings';

export type AvatarMode = 'idle' | 'listening' | 'thinking' | 'speaking';

interface Props {
  mode: AvatarMode;
  quality: AvatarQuality;
  reduceMotion: boolean;
  /** 0..1 microphone level while listening */
  level?: number;
  className?: string;
}

const QUALITY: Record<AvatarQuality, { particles: number; dpr: number; core: boolean }> = {
  low: { particles: 900, dpr: 1, core: false },
  medium: { particles: 2200, dpr: 1.5, core: true },
  high: { particles: 4200, dpr: 2, core: true },
};

const MODE_COLOR: Record<AvatarMode, number> = {
  idle: 0x36ddf2,
  listening: 0x35db9a,
  thinking: 0x9375ff,
  speaking: 0x36ddf2,
};

export function HolographicAvatar({ mode, quality, reduceMotion, level = 0, className = '' }: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const modeRef = useRef(mode);
  const levelRef = useRef(level);
  const reduceRef = useRef(reduceMotion);
  modeRef.current = mode;
  levelRef.current = level;
  reduceRef.current = reduceMotion;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: quality !== 'low', powerPreference: 'high-performance' });
    } catch {
      setWebglFailed(true);
      return;
    }

    const settings = QUALITY[quality];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.dpr));
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 100);
    camera.position.set(0, 0, 6.2);

    const group = new THREE.Group();
    scene.add(group);

    // --- Particle shell -----------------------------------------------------
    const positions = new Float32Array(settings.particles * 3);
    const colors = new Float32Array(settings.particles * 3);
    const cyan = new THREE.Color(0x36ddf2);
    const violet = new THREE.Color(0x9375ff);
    const mint = new THREE.Color(0x35db9a);
    for (let i = 0; i < settings.particles; i += 1) {
      const radius = 1.45 + Math.random() * 0.55;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi) * 0.92;
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
      const mixed = cyan.clone().lerp(Math.random() > 0.72 ? violet : mint, Math.random() * 0.55);
      colors[i * 3] = mixed.r;
      colors[i * 3 + 1] = mixed.g;
      colors[i * 3 + 2] = mixed.b;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particleGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const particleMaterial = new THREE.PointsMaterial({
      size: quality === 'low' ? 0.045 : 0.035,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const particles = new THREE.Points(particleGeometry, particleMaterial);
    group.add(particles);

    // --- Core ---------------------------------------------------------------
    let core: THREE.Mesh | null = null;
    if (settings.core) {
      const coreGeometry = new THREE.IcosahedronGeometry(0.86, 1);
      const coreMaterial = new THREE.MeshBasicMaterial({
        color: 0x36ddf2,
        wireframe: true,
        transparent: true,
        opacity: 0.22,
      });
      core = new THREE.Mesh(coreGeometry, coreMaterial);
      group.add(core);

      const glowGeometry = new THREE.SphereGeometry(0.62, 24, 24);
      const glowMaterial = new THREE.MeshBasicMaterial({ color: 0x36ddf2, transparent: true, opacity: 0.1 });
      group.add(new THREE.Mesh(glowGeometry, glowMaterial));
    }

    // --- Rings --------------------------------------------------------------
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0x36ddf2,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
    });
    const ringA = new THREE.Mesh(new THREE.RingGeometry(1.86, 1.9, 128), ringMaterial);
    ringA.rotation.x = Math.PI / 2.35;
    const ringB = new THREE.Mesh(new THREE.RingGeometry(2.14, 2.16, 128), ringMaterial.clone());
    ringB.rotation.x = Math.PI / 1.7;
    ringB.rotation.y = 0.5;
    group.add(ringA, ringB);

    // --- Halo sprite --------------------------------------------------------
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 256;
    haloCanvas.height = 256;
    const haloContext = haloCanvas.getContext('2d');
    if (haloContext) {
      const gradient = haloContext.createRadialGradient(128, 128, 0, 128, 128, 128);
      gradient.addColorStop(0, 'rgba(54,221,242,0.42)');
      gradient.addColorStop(0.45, 'rgba(147,117,255,0.14)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      haloContext.fillStyle = gradient;
      haloContext.fillRect(0, 0, 256, 256);
    }
    const haloTexture = new THREE.CanvasTexture(haloCanvas);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(5.4);
    group.add(halo);

    // --- Interaction --------------------------------------------------------
    const pointer = { x: 0, y: 0 };
    const onPointerMove = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    host.addEventListener('pointermove', onPointerMove);

    let raf = 0;
    let running = true;
    const clock = new THREE.Clock();
    const currentColor = new THREE.Color(MODE_COLOR.idle);
    let frames = 0;
    let fpsWindowStart = performance.now();
    let degraded = false;

    const animate = () => {
      if (!running) return;
      raf = requestAnimationFrame(animate);
      const delta = Math.min(clock.getDelta(), 0.05);
      const time = clock.elapsedTime;
      const currentMode = modeRef.current;
      const targetColor = new THREE.Color(MODE_COLOR[currentMode]);
      currentColor.lerp(targetColor, 0.06);

      const motion = reduceRef.current ? 0.25 : 1;
      const audio = Math.max(levelRef.current, currentMode === 'speaking' ? 0.32 + Math.abs(Math.sin(time * 7.4)) * 0.4 : 0);

      let targetScale = 1;
      if (currentMode === 'listening') targetScale = 1 + audio * 0.14;
      if (currentMode === 'speaking') targetScale = 1 + audio * 0.1;
      if (currentMode === 'thinking') targetScale = 1 + Math.sin(time * 2.2) * 0.03;
      const breathing = Math.sin(time * 1.1) * 0.015;
      group.scale.lerp(new THREE.Vector3(targetScale + breathing, targetScale + breathing, targetScale + breathing), 0.08);

      const speed = currentMode === 'thinking' ? 0.42 : currentMode === 'listening' ? 0.16 : 0.1;
      particles.rotation.y += delta * speed * motion;
      particles.rotation.x = Math.sin(time * 0.24) * 0.12 * motion;
      ringA.rotation.z += delta * (currentMode === 'thinking' ? 1.4 : 0.25) * motion;
      ringB.rotation.z -= delta * (currentMode === 'thinking' ? 0.9 : 0.16) * motion;
      ringA.rotation.y = Math.sin(time * 0.5) * 0.25;
      if (core) {
        core.rotation.y -= delta * 0.24 * motion;
        core.rotation.x += delta * 0.1 * motion;
        const material = core.material as THREE.MeshBasicMaterial;
        material.color.copy(currentColor);
        material.opacity = currentMode === 'thinking' ? 0.42 : 0.2;
        core.scale.setScalar(1 + audio * 0.12);
      }

      (particleMaterial as THREE.PointsMaterial).color.copy(currentColor).lerp(new THREE.Color(0xffffff), 0.45);
      (ringMaterial.color as THREE.Color).copy(currentColor);
      (ringB.material as THREE.MeshBasicMaterial).color.copy(currentColor);
      (halo.material as THREE.SpriteMaterial).color.copy(currentColor);

      group.rotation.y += (pointer.x * 0.28 - group.rotation.y) * 0.04;
      group.rotation.x += (pointer.y * 0.16 - group.rotation.x) * 0.04;

      renderer.render(scene, camera);

      // Adaptive quality: if the device is clearly struggling, drop resolution once.
      frames += 1;
      const now = performance.now();
      if (!degraded && now - fpsWindowStart > 2400) {
        const fps = (frames * 1000) / (now - fpsWindowStart);
        if (fps < 32 && renderer.getPixelRatio() > 1) {
          renderer.setPixelRatio(1);
          degraded = true;
        }
        frames = 0;
        fpsWindowStart = now;
      }
    };
    animate();

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const onVisibility = () => {
      running = !document.hidden;
      if (running) {
        clock.getDelta();
        animate();
      } else {
        cancelAnimationFrame(raf);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      host.removeEventListener('pointermove', onPointerMove);
      particleGeometry.dispose();
      particleMaterial.dispose();
      ringMaterial.dispose();
      haloTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, [quality]);

  return (
    <div className={className || 'relative h-full w-full'}>
      <div ref={hostRef} className="absolute inset-0" />
      {webglFailed ? (
        <div className="absolute inset-0 grid place-items-center">
          <div className="h-40 w-40 animate-pulse-soft rounded-full bg-[radial-gradient(circle_at_35%_30%,rgba(54,221,242,0.55),rgba(147,117,255,0.18)_55%,transparent_72%)] blur-[2px]" />
        </div>
      ) : null}
    </div>
  );
}
