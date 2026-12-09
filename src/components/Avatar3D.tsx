import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { AvatarState, Mood, Settings } from '../lib/types';
import type { PerfMode } from '../lib/perf';
import { Badge } from './ui';

const STATE_STYLE: Record<AvatarState, { a: string; b: string; intensity: number; noise: number; speed: number; label: string }> = {
  idle: { a: '#0e7490', b: '#22d3ee', intensity: 0.55, noise: 0.10, speed: 0.35, label: 'Idle' },
  listening: { a: '#047857', b: '#34d399', intensity: 0.85, noise: 0.16, speed: 0.7, label: 'Listening' },
  processing: { a: '#1d4ed8', b: '#60a5fa', intensity: 0.9, noise: 0.22, speed: 1.1, label: 'Processing' },
  thinking: { a: '#6d28d9', b: '#a78bfa', intensity: 0.9, noise: 0.26, speed: 1.5, label: 'Thinking' },
  speaking: { a: '#0e7490', b: '#67e8f9', intensity: 1.25, noise: 0.2, speed: 1.2, label: 'Speaking' },
  executing: { a: '#0369a1', b: '#38bdf8', intensity: 1.1, noise: 0.3, speed: 1.9, label: 'Executing' },
  success: { a: '#047857', b: '#6ee7b7', intensity: 1.2, noise: 0.14, speed: 1.4, label: 'Done' },
  error: { a: '#9f1239', b: '#fb7185', intensity: 1.0, noise: 0.34, speed: 1.3, label: 'Error' },
  offline: { a: '#334155', b: '#64748b', intensity: 0.2, noise: 0.05, speed: 0.15, label: 'Offline' },
  resting: { a: '#1e293b', b: '#38bdf8', intensity: 0.3, noise: 0.06, speed: 0.18, label: 'Resting' },
};

interface Expression {
  /** -1 = inner brow down (focused), +1 = inner brow up (worried / sad) */
  brow: number;
  /** -1 = frown, +1 = smile */
  mouth: number;
  /** eye height multiplier, 0.05 ≈ closed */
  eyeOpen: number;
  blush: number;
  /** resting mouth opening (0 = closed line, 1 = wide open) */
  mouthOpen: number;
}

const EXPRESSION: Record<Mood, Expression> = {
  happy: { brow: 0.15, mouth: 0.60, eyeOpen: 0.90, blush: 0.55, mouthOpen: 0.10 },
  sad: { brow: 0.90, mouth: -0.45, eyeOpen: 0.70, blush: 0.15, mouthOpen: 0.02 },
  curious: { brow: -0.30, mouth: 0.15, eyeOpen: 1.00, blush: 0.05, mouthOpen: 0.12 },
  surprised: { brow: -0.70, mouth: 0.05, eyeOpen: 1.12, blush: 0.20, mouthOpen: 0.50 },
  thoughtful: { brow: 0.35, mouth: -0.10, eyeOpen: 0.92, blush: 0.00, mouthOpen: 0.00 },
  excited: { brow: -0.15, mouth: 0.75, eyeOpen: 1.00, blush: 0.70, mouthOpen: 0.22 },
  focused: { brow: -0.55, mouth: -0.15, eyeOpen: 0.92, blush: 0.00, mouthOpen: 0.00 },
  calm: { brow: 0.00, mouth: 0.30, eyeOpen: 0.82, blush: 0.10, mouthOpen: 0.00 },
  resting: { brow: 0.00, mouth: 0.05, eyeOpen: 0.05, blush: 0.00, mouthOpen: 0.00 },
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

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

const TAU = Math.PI * 2;

export default function Avatar3D({
  state,
  mood = 'calm',
  perfMode,
  expressiveness = 'balanced',
  compact = false,
}: {
  state: AvatarState;
  mood?: Mood;
  perfMode: PerfMode;
  expressiveness?: Settings['expressiveness'];
  compact?: boolean;
}) {
  const mountRef = useRef<HTMLDivElement>(null);
  const faceRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);
  const styleRef = useRef(STATE_STYLE[state]);
  styleRef.current = STATE_STYLE[state];
  const stateRef = useRef(state);
  stateRef.current = state;
  const moodRef = useRef<Mood>(mood);
  moodRef.current = mood;
  const amountRef = useRef(1);
  amountRef.current = expressiveness === 'subtle' ? 0.55 : expressiveness === 'expressive' ? 1.35 : 1;

  // ---- holographic core -------------------------------------------------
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

  // ---- expressive face layer -------------------------------------------
  useEffect(() => {
    const canvas = faceRef.current;
    const mount = mountRef.current;
    if (!canvas || !mount) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    let width = 1;
    let height = 1;

    const resize = () => {
      width = mount.clientWidth || 1;
      height = mount.clientHeight || 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    // Gaze follows the pointer so the eyes feel alive.
    let gazeX = 0;
    let gazeY = 0;
    let targetGazeX = 0;
    let targetGazeY = 0;
    const onPointer = (event: PointerEvent) => {
      const rect = mount.getBoundingClientRect();
      targetGazeX = Math.max(-1, Math.min(1, (event.clientX - (rect.left + rect.width / 2)) / Math.max(rect.width / 2, 1)));
      targetGazeY = Math.max(-1, Math.min(1, (event.clientY - (rect.top + rect.height / 2)) / Math.max(rect.height / 2, 1)));
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    let nextBlinkAt = performance.now() + 2200 + Math.random() * 2400;
    let blinkStart = 0;
    const current: Expression = { ...EXPRESSION[moodRef.current] };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (document.hidden) return;

      const t = now / 1000;
      if (now >= nextBlinkAt && blinkStart === 0) {
        blinkStart = now;
        nextBlinkAt = now + 2400 + Math.random() * 3800;
      }
      let blink = 0;
      if (blinkStart) {
        const phase = (now - blinkStart) / 150;
        if (phase >= 1) blinkStart = 0;
        else blink = Math.sin(Math.max(0, Math.min(1, phase)) * Math.PI);
      }

      const want = EXPRESSION[moodRef.current];
      current.brow += (want.brow - current.brow) * 0.10;
      current.mouth += (want.mouth - current.mouth) * 0.10;
      current.eyeOpen += (want.eyeOpen - current.eyeOpen) * 0.10;
      current.blush += (want.blush - current.blush) * 0.07;
      current.mouthOpen += (want.mouthOpen - current.mouthOpen) * 0.10;
      gazeX += (targetGazeX - gazeX) * 0.07;
      gazeY += (targetGazeY - gazeY) * 0.07;

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2 + Math.sin(t * 1.1) * Math.min(4, height * 0.008);
      const R = Math.min(width, height) * 0.30;
      const [ar, ag, ab] = hexToRgb(styleRef.current.b);
      const amount = amountRef.current;

      const glow = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.55);
      glow.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.18)`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - R * 1.6, cy - R * 1.6, R * 3.2, R * 3.2);

      const eyeY = cy - R * 0.10;
      const eyeW = R * 0.20;
      const eyeH = Math.max(R * 0.012, R * 0.15 * Math.max(0.05, current.eyeOpen * (1 - blink * 0.95)));

      for (const side of [-1, 1] as const) {
        const ex = cx + side * R * 0.40;

        ctx.save();
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, eyeW, eyeH, 0, 0, TAU);
        ctx.clip();
        ctx.fillStyle = 'rgba(214, 249, 255, 0.92)';
        ctx.fillRect(ex - eyeW, eyeY - eyeH * 1.2, eyeW * 2, eyeH * 2.4);

        const irisX = ex + gazeX * eyeW * 0.32;
        const irisY = eyeY + gazeY * eyeH * 0.30;
        const irisR = Math.min(eyeW * 0.60, Math.max(eyeH * 0.95, 2));
        const irisGrad = ctx.createRadialGradient(irisX, irisY, irisR * 0.15, irisX, irisY, irisR);
        irisGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 1)`);
        irisGrad.addColorStop(1, 'rgba(8, 60, 78, 0.95)');
        ctx.beginPath();
        ctx.arc(irisX, irisY, irisR, 0, TAU);
        ctx.fillStyle = irisGrad;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(irisX, irisY, irisR * 0.42, 0, TAU);
        ctx.fillStyle = 'rgba(2, 12, 24, 0.92)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(irisX - irisR * 0.3, irisY - irisR * 0.32, Math.max(0.7, irisR * 0.20), 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.fill();
        ctx.restore();

        // upper lid line
        ctx.beginPath();
        ctx.moveTo(ex - eyeW, eyeY - eyeH * 0.05);
        ctx.quadraticCurveTo(ex, eyeY - eyeH * 1.55, ex + eyeW, eyeY - eyeH * 0.05);
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.55)`;
        ctx.lineWidth = Math.max(1.4, R * 0.02);
        ctx.stroke();

        // brow: inner end lifts for worry, drops for focus
        const innerDir = side; // left eye (-1) inner end is to its right (+), and vice versa
        const innerX = ex + innerDir * R * 0.17;
        const outerX = ex - innerDir * R * 0.17;
        const innerY = eyeY - R * 0.30 - current.brow * R * 0.09;
        const outerY = eyeY - R * 0.32 + current.brow * R * 0.02;
        ctx.beginPath();
        ctx.moveTo(outerX, outerY);
        ctx.quadraticCurveTo(ex, Math.min(innerY, outerY) - R * 0.05, innerX, innerY);
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.85)`;
        ctx.lineWidth = Math.max(1.8, R * 0.028);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      if (current.blush > 0.05) {
        for (const side of [-1, 1]) {
          const bx = cx + side * R * 0.48;
          const by = cy + R * 0.22;
          const blush = ctx.createRadialGradient(bx, by, 0, bx, by, R * 0.24);
          blush.addColorStop(0, `rgba(251, 113, 133, ${0.28 * current.blush})`);
          blush.addColorStop(1, 'rgba(251, 113, 133, 0)');
          ctx.fillStyle = blush;
          ctx.beginPath();
          ctx.arc(bx, by, R * 0.24, 0, TAU);
          ctx.fill();
        }
      }

      // mouth
      const mouthY = cy + R * 0.44;
      const speaking = stateRef.current === 'speaking';
      const envelope = speaking
        ? 0.25 + Math.abs(Math.sin(t * 10.5)) * (0.30 + 0.35 * Math.abs(Math.sin(t * 3.7)))
        : 0;
      const openAmount = Math.max(current.mouthOpen, speaking ? envelope : 0) * amount;

      if (openAmount > 0.06) {
        const w = R * 0.22;
        const h = R * (0.05 + openAmount * 0.20);
        ctx.beginPath();
        ctx.ellipse(cx, mouthY, w, h, 0, 0, TAU);
        ctx.fillStyle = 'rgba(2, 16, 28, 0.92)';
        ctx.fill();
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.9)`;
        ctx.lineWidth = Math.max(1.6, R * 0.026);
        ctx.stroke();
        // tongue hint
        ctx.beginPath();
        ctx.ellipse(cx, mouthY + h * 0.45, w * 0.45, h * 0.35, 0, 0, TAU);
        ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
        ctx.fill();
      } else {
        const smile = current.mouth * R * 0.16 * amount;
        ctx.beginPath();
        ctx.moveTo(cx - R * 0.22, mouthY);
        ctx.quadraticCurveTo(cx, mouthY + smile, cx + R * 0.22, mouthY);
        ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.9)`;
        ctx.lineWidth = Math.max(2, R * 0.035);
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      if (current.blush > 0.45) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        for (let i = 0; i < 3; i += 1) {
          const angle = t * 0.6 + i * 2.1;
          const rr = R * (1.05 + Math.sin(t + i) * 0.04);
          ctx.beginPath();
          ctx.arc(cx + Math.cos(angle) * rr, cy + Math.sin(angle) * rr * 0.75, Math.max(1, R * 0.012), 0, TAU);
          ctx.fill();
        }
      }
    };

    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', onPointer);
    };
  }, []);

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
      <canvas
        ref={faceRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-1 flex justify-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-2.5 py-1 text-[10px] uppercase tracking-[0.2em] text-slate-300">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ backgroundColor: style.b }} />
          {compact ? '' : 'Opening the voice channel'} · {style.label}
        </span>
      </div>
    </div>
  );
}
