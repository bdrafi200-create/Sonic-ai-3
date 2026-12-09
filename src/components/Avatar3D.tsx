import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { AvatarState } from '../lib/types';
import type { PerfMode } from '../lib/perf';
import { Badge } from './ui';

const STATE_STYLE: Record<AvatarState, { a: string; b: string; intensity: number; noise: number; speed: number; label: string }> = {
  idle: { a: '#0e7490', b: '#22d3ee', intensity: 0.55, noise: 0.10, speed: 0.35, label: 'Idle' },
  listening: { a: '#047857', b: '#34d399', intensity: 0.85, noise: 0.16, speed: 0.7, label: 'Listening' },
  processing: { a: '#1d4ed8', b: '#60a5fa', intensity: 0.9, noise: 0.22, speed: 1.1, label: 'Processing' },
  thinking: { a: '#6d28d9', b: '#a78bfa', intensity: 0.9, noise: 0.26, speed: 1.5, label: 'Thinking' },
  speaking: { a: '#0e7490', b: '#67e8f9', intensity: 1.25, noise: 0.2, speed: 1.2, label: 'Speaking' },
  executing: { a: '#0369a1', b: '#38bdf8', intensity: 1.1, noise: 0.3, speed: 1.9, label: 'Executing' },
  error: { a: '#9f1239', b: '#fb7185', intensity: 1.0, noise: 0.34, speed: 1.3, label: 'Error' },
  offline: { a: '#334155', b: '#64748b', intensity: 0.2, noise: 0.05, speed: 0.15, label: 'Offline' },
};

const VERT = `
uniform float uTime;
uniform float uNoise;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoiseVal;
float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  float n000 = hash(i), n100 = hash(i + vec3(1.0,0.0,0.0));
  float n010 = hash(i + vec3(0.0,1.0,0.0)), n110 = hash(i + vec3(1.0,1.0,0.0));
  float n001 = hash(i + vec3(0.0,0.0,1.0)), n101 = hash(i + vec3(1.0,0.0,1.0));
  float n011 = hash(i + vec3(0.0,1.0,1.0)), n111 = hash(i + vec3(1.0,1.0,1.0));
  return mix(mix(mix(n000,n100,f.x), mix(n010,n110,f.x), f.y), mix(mix(n001,n101,f.x), mix(n011,n111,f.x), f.y), f.z);
}
void main(){
  vNormal = normalize(normalMatrix * normal);
  float n = noise(position * 2.4 + vec3(0.0, uTime * 0.4, uTime * 0.15));
  vNoiseVal = n;
  vec3 displaced = position + normal * (n - 0.5) * uNoise;
  vec4 mv = modelViewMatrix * vec4(displaced, 1.0);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uIntensity;
varying vec3 vNormal;
varying vec3 vView;
varying float vNoiseVal;
void main(){
  float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 2.1);
  vec3 col = mix(uColorA, uColorB, clamp(vNoiseVal, 0.0, 1.0));
  float alpha = (fres * 0.95 + 0.10) * (0.55 + uIntensity * 0.6);
  gl_FragColor = vec4(col * (0.75 + uIntensity * 1.1), clamp(alpha, 0.0, 1.0));
}
`;

export default function Avatar3D({ state, perfMode, compact = false }: { state: AvatarState; perfMode: PerfMode; compact?: boolean }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const styleRef = useRef(STATE_STYLE[state]);
  styleRef.current = STATE_STYLE[state];
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: perfMode !== 'low', powerPreference: 'low-power' });
    } catch {
      setFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 4.2);

    const pixelRatio = Math.min(window.devicePixelRatio || 1, perfMode === 'high' ? 2 : perfMode === 'balanced' ? 1.5 : 1);
    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const detail = perfMode === 'high' ? 5 : perfMode === 'balanced' ? 4 : 3;
    const geometry = new THREE.IcosahedronGeometry(1, detail);
    const uniforms = {
      uTime: { value: 0 },
      uNoise: { value: 0.1 },
      uIntensity: { value: 0.55 },
      uColorA: { value: new THREE.Color('#0e7490') },
      uColorB: { value: new THREE.Color('#22d3ee') },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const orb = new THREE.Mesh(geometry, material);
    scene.add(orb);

    const wireMaterial = new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.08 });
    const wire = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 2), wireMaterial);
    scene.add(wire);

    const particleCount = perfMode === 'high' ? 1400 : perfMode === 'balanced' ? 700 : 240;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const radius = 1.5 + Math.random() * 1.1;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.cos(phi);
      positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMaterial = new THREE.PointsMaterial({
      color: 0x67e8f9, size: perfMode === 'low' ? 0.02 : 0.014, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const particles = new THREE.Points(particleGeometry, particleMaterial);
    scene.add(particles);

    let resizeFrame = 0;
    const resize = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        const width = mount.clientWidth || 1;
        const height = mount.clientHeight || 1;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      });
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    let frame = 0;
    let visible = true;
    let last = 0;
    const clock = new THREE.Clock();
    const minDelta = perfMode === 'low' ? 1 / 12 : 0;

    const animate = (now: number) => {
      frame = requestAnimationFrame(animate);
      if (!visible || document.hidden) return;
      if (minDelta && now - last < minDelta * 1000) return;
      last = now;

      const t = clock.getElapsedTime();
      const target = styleRef.current;
      uniforms.uTime.value = t;
      uniforms.uNoise.value += (target.noise - uniforms.uNoise.value) * 0.05;
      uniforms.uIntensity.value += (target.intensity * (stateRef.current === 'speaking' ? 1 + Math.sin(t * 9) * 0.25 : 1) - uniforms.uIntensity.value) * 0.08;
      uniforms.uColorA.value.lerp(new THREE.Color(target.a), 0.04);
      uniforms.uColorB.value.lerp(new THREE.Color(target.b), 0.04);

      orb.rotation.y += 0.0025 * target.speed;
      orb.rotation.x = Math.sin(t * 0.25) * 0.12;
      wire.rotation.y -= 0.0016 * target.speed;
      wire.rotation.z = Math.cos(t * 0.2) * 0.08;
      particles.rotation.y += 0.0009 * target.speed;
      particles.rotation.x = Math.sin(t * 0.15) * 0.06;
      const scale = 1 + Math.sin(t * (stateRef.current === 'speaking' ? 4 : 1.2)) * 0.02;
      orb.scale.setScalar(scale);
      wireMaterial.opacity = 0.06 + uniforms.uIntensity.value * 0.06;

      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(animate);

    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    }, { threshold: 0.05 });
    io.observe(mount);

    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(resizeFrame);
      io.disconnect();
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      wire.geometry.dispose();
      wireMaterial.dispose();
      particleGeometry.dispose();
      particleMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
    };
  }, [perfMode]);

  const style = STATE_STYLE[state];

  if (failed) {
    return (
      <div className="relative flex h-full w-full items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="h-28 w-28 rounded-full bg-gradient-to-br from-cyan-400/40 via-sky-500/20 to-transparent blur-md" />
          <Badge tone="warn">WebGL unavailable</Badge>
          <p className="max-w-[200px] text-center text-[11px] text-slate-500">The 3D avatar needs WebGL. Voice and chat still work.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-x-0 bottom-1 flex justify-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ backgroundColor: style.b }} />
          {compact ? '' : 'Opening the voice channel'} · {style.label}
        </span>
      </div>
    </div>
  );
}
