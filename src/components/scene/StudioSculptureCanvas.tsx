"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  borderStrong: string;
  accent: string;
  accentGlow: string;
  text: string;
}

const FALLBACK_PALETTE: Palette = {
  bg: "rgb(13, 13, 18)",
  surface: "rgb(27, 27, 35)",
  surface2: "rgb(36, 36, 46)",
  border: "rgb(48, 48, 58)",
  borderStrong: "rgb(107, 107, 122)",
  accent: "rgb(233, 166, 107)",
  accentGlow: "rgb(244, 185, 130)",
  text: "rgb(244, 240, 234)",
};

function readCssPalette(): Palette {
  if (typeof window === "undefined") return FALLBACK_PALETTE;
  const s = getComputedStyle(document.documentElement);
  const pick = (name: string, fb: string) => s.getPropertyValue(name).trim() || fb;
  return {
    bg: pick("--bg", FALLBACK_PALETTE.bg),
    surface: pick("--surface", FALLBACK_PALETTE.surface),
    surface2: pick("--surface-2", FALLBACK_PALETTE.surface2),
    border: pick("--border", FALLBACK_PALETTE.border),
    borderStrong: pick("--border-strong", FALLBACK_PALETTE.borderStrong),
    accent: pick("--accent-color", FALLBACK_PALETTE.accent),
    accentGlow: pick("--accent-glow", FALLBACK_PALETTE.accentGlow),
    text: pick("--text", FALLBACK_PALETTE.text),
  };
}

/** Deterministic PRNG so particles are identical across renders. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createDustTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.28, "rgba(255,255,255,0.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Beveled cinema iris blade geometry. */
function createApertureBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.08, -0.06);
  shape.lineTo(0.88, -0.22);
  shape.quadraticCurveTo(1.06, -0.02, 0.92, 0.24);
  shape.lineTo(0.02, 0.16);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.center();
  return geo;
}

/** Continuous acoustic harmonic ribbon threading through the sculpture. */
function createWaveRibbonGeometry(): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  const count = 96;
  for (let i = 0; i <= count; i++) {
    const t = (i / count) * Math.PI * 2;
    const r = 1.48 + Math.sin(t * 3) * 0.14;
    const y = Math.sin(t * 6) * 0.16;
    const x = Math.cos(t) * r;
    const z = Math.sin(t) * r;
    points.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(points, true);
  return new THREE.TubeGeometry(curve, 144, 0.014, 10, true);
}

const BLADE_COUNT = 10;
const PARTICLE_COUNT = 220;

interface SceneRigProps {
  palette: Palette;
  isCreateRoute: boolean;
  expanded: boolean;
  reducedMotion: boolean;
  onToggle: () => void;
}

function KineticStudioSculpture({
  palette,
  isCreateRoute,
  expanded,
  reducedMotion,
  onToggle,
}: SceneRigProps) {
  const { size, invalidate } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const ringCRef = useRef<THREE.Mesh>(null);
  const waveRef = useRef<THREE.Mesh>(null);
  const irisRef = useRef<THREE.Group>(null);
  const lensRef = useRef<THREE.Mesh>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const cursorLightRef = useRef<THREE.PointLight>(null);

  const bladeRefs = useRef<(THREE.Mesh | null)[]>([]);
  const pointerRef = useRef({ x: 0, y: 0 });
  const hoverRef = useRef(false);
  const hoverGlowRef = useRef(0);
  const scrollRef = useRef(0);
  const spinImpulseRef = useRef(0);
  const morphRef = useRef(0);
  const elapsedRef = useRef(0);
  const prevExpandedRef = useRef(expanded);
  const ndcRef = useRef(new THREE.Vector2());
  const raycasterRef = useRef(new THREE.Raycaster());
  const hitSphereRef = useRef(new THREE.Sphere(new THREE.Vector3(), 2.2));
  const worldPosRef = useRef(new THREE.Vector3());
  const cameraRef = useRef<THREE.Camera | null>(null);

  const colors = useMemo(
    () => ({
      bg: new THREE.Color(palette.bg),
      surface: new THREE.Color(palette.surface),
      surface2: new THREE.Color(palette.surface2),
      border: new THREE.Color(palette.border),
      borderStrong: new THREE.Color(palette.borderStrong),
      accent: new THREE.Color(palette.accent),
      accentGlow: new THREE.Color(palette.accentGlow),
      text: new THREE.Color(palette.text),
    }),
    [palette],
  );

  const bladeGeo = useMemo(() => createApertureBladeGeometry(), []);
  const waveGeo = useMemo(() => createWaveRibbonGeometry(), []);
  const dustTex = useMemo(() => createDustTexture(), []);

  const dustGeo = useMemo(() => {
    const rand = mulberry32(4219);
    const pos = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const radius = 2.6 + rand() * 5.8;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      pos[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
      pos[i * 3 + 1] = (rand() - 0.5) * 6.5;
      pos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius - 0.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return geo;
  }, []);

  useEffect(() => {
    return () => {
      bladeGeo.dispose();
      waveGeo.dispose();
      dustGeo.dispose();
      dustTex?.dispose();
    };
  }, [bladeGeo, waveGeo, dustGeo, dustTex]);

  useEffect(() => {
    if (prevExpandedRef.current !== expanded) {
      prevExpandedRef.current = expanded;
      spinImpulseRef.current += 0.9;
      if (reducedMotion) invalidate();
    }
  }, [expanded, reducedMotion, invalidate]);

  useEffect(() => {
    const isInteractive = (target: EventTarget | null) =>
      target instanceof Element &&
      Boolean(target.closest("button, a, input, textarea, select, label, form, aside, nav, [role='button']"));

    const hitsSculpture = (clientX: number, clientY: number): boolean => {
      const cam = cameraRef.current;
      const root = rootRef.current;
      if (!isCreateRoute || !cam || !root) return false;
      ndcRef.current.set(
        (clientX / Math.max(window.innerWidth, 1)) * 2 - 1,
        -((clientY / Math.max(window.innerHeight, 1)) * 2 - 1),
      );
      raycasterRef.current.setFromCamera(ndcRef.current, cam);
      root.getWorldPosition(worldPosRef.current);
      hitSphereRef.current.center.copy(worldPosRef.current);
      hitSphereRef.current.radius = 2.35 * root.scale.x;
      return raycasterRef.current.ray.intersectsSphere(hitSphereRef.current);
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerRef.current.y = -((e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1);
      const hit = !isInteractive(e.target) && hitsSculpture(e.clientX, e.clientY);
      if (hit !== hoverRef.current) {
        hoverRef.current = hit;
        document.body.style.cursor = hit ? "pointer" : "";
      }
    };
    const onClick = (e: MouseEvent) => {
      if (isInteractive(e.target)) return;
      if (hitsSculpture(e.clientX, e.clientY)) {
        onToggle();
      }
    };
    const onScroll = () => {
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      scrollRef.current = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
      if (reducedMotion) invalidate();
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("click", onClick);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("click", onClick);
      window.removeEventListener("scroll", onScroll);
      hoverRef.current = false;
      document.body.style.cursor = "";
    };
  }, [isCreateRoute, onToggle, reducedMotion, invalidate]);

  useFrame((state, rawDelta) => {
    const { camera } = state;
    cameraRef.current = camera;
    const dt = Math.min(rawDelta, 0.05);
    if (!reducedMotion) {
      elapsedRef.current += dt;
    }
    const t = elapsedRef.current;
    const wide = size.width >= 1100;

    // Smooth morph target for open/tight aperture pose.
    const targetMorph = expanded ? 1 : 0;
    morphRef.current = THREE.MathUtils.lerp(morphRef.current, targetMorph, reducedMotion ? 1 : 0.08);
    const m = morphRef.current;

    // Decay impulse spin after click.
    spinImpulseRef.current = THREE.MathUtils.lerp(spinImpulseRef.current, 0, reducedMotion ? 1 : 0.06);

    // Route-aware sculpture choreography (framed cleanly in open right space on /).
    const targetX = isCreateRoute ? (wide ? 2.25 : 0.1) : wide ? 0.95 : 0;
    const targetY = isCreateRoute ? (wide ? 0.15 : -0.1) : 0.25;
    const targetZ = isCreateRoute ? (wide ? 0 : -1.4) : -2.0;
    const targetScale = isCreateRoute ? (wide ? 0.82 : 0.72) : 1.05;

    // Gentle hover glow/lift so desktop users immediately feel the aperture is clickable.
    hoverGlowRef.current = THREE.MathUtils.lerp(
      hoverGlowRef.current,
      hoverRef.current && isCreateRoute ? 1 : 0,
      reducedMotion ? 1 : 0.08,
    );
    const hg = hoverGlowRef.current;

    if (rootRef.current) {
      const lerpF = reducedMotion ? 1 : 0.045;
      rootRef.current.position.x = THREE.MathUtils.lerp(rootRef.current.position.x, targetX, lerpF);
      rootRef.current.position.y = THREE.MathUtils.lerp(
        rootRef.current.position.y,
        targetY + (reducedMotion ? 0 : Math.sin(t * 0.45) * 0.08),
        lerpF,
      );
      rootRef.current.position.z = THREE.MathUtils.lerp(rootRef.current.position.z, targetZ, lerpF);
      const s = THREE.MathUtils.lerp(
        rootRef.current.scale.x,
        targetScale + m * 0.08 + hg * 0.03,
        lerpF,
      );
      rootRef.current.scale.setScalar(s);

      // Cursor parallax tilt on the whole kinetic assembly.
      const tiltX = pointerRef.current.y * 0.18 + (scrollRef.current - 0.5) * 0.22;
      const tiltY = pointerRef.current.x * 0.28 + spinImpulseRef.current * 0.6;
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, tiltX, reducedMotion ? 1 : 0.05);
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, tiltY, reducedMotion ? 1 : 0.05);
    }

    // Route-aware camera elevation & zoom.
    const camZ = isCreateRoute ? 7.4 - m * 0.28 : 8.6;
    const camY = (isCreateRoute ? 0.1 : 0.5) - scrollRef.current * 0.55;
    const camX = pointerRef.current.x * (isCreateRoute ? 0.32 : 0.18);
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, camX, reducedMotion ? 1 : 0.04);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, camY, reducedMotion ? 1 : 0.04);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, camZ, reducedMotion ? 1 : 0.04);
    camera.lookAt(isCreateRoute && wide ? 0.55 : 0, 0, -0.4);

    // Individual kinetic rings.
    if (ringARef.current) {
      ringARef.current.rotation.z = t * 0.11 + spinImpulseRef.current;
      ringARef.current.rotation.x = 0.62 + Math.sin(t * 0.22) * 0.06;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.z = -t * 0.16 - spinImpulseRef.current * 0.8;
      ringBRef.current.rotation.y = -0.48 + Math.cos(t * 0.28) * 0.08;
    }
    if (ringCRef.current) {
      ringCRef.current.rotation.z = t * 0.06;
      ringCRef.current.rotation.x = 1.2 + Math.sin(t * 0.18) * 0.04;
    }
    if (waveRef.current) {
      waveRef.current.rotation.y = -t * 0.14 + spinImpulseRef.current * 0.5;
      waveRef.current.rotation.x = 0.52 + Math.sin(t * 0.35) * 0.07;
    }
    if (lensRef.current) {
      lensRef.current.rotation.z = -t * 0.09;
    }

    // Breathing / expanding iris blades.
    if (irisRef.current) {
      irisRef.current.rotation.z = t * 0.05 + m * 0.55;
    }
    for (let i = 0; i < BLADE_COUNT; i++) {
      const blade = bladeRefs.current[i];
      if (!blade) continue;
      const angle = (i / BLADE_COUNT) * Math.PI * 2;
      const r = 1.06 + m * 0.42 + (reducedMotion ? 0 : Math.sin(t * 0.7 + i * 0.2) * 0.025);
      blade.position.set(Math.cos(angle) * r, Math.sin(angle) * r, 0);
      blade.rotation.set(0.18 + m * 0.22, 0.12, angle + 0.68 + m * 0.42);
    }

    // Subtle slow-drifting dust field.
    if (particlesRef.current && !reducedMotion) {
      particlesRef.current.rotation.y = t * 0.022;
      particlesRef.current.rotation.x = Math.sin(t * 0.05) * 0.03;
    }

    // Cursor-reactive warm key light.
    if (cursorLightRef.current) {
      const lx = (isCreateRoute && wide ? 2.2 : 0.4) + pointerRef.current.x * 2.4;
      const ly = pointerRef.current.y * 2.0 + 0.6;
      cursorLightRef.current.position.set(lx, ly, 2.8);
      cursorLightRef.current.intensity = THREE.MathUtils.lerp(
        cursorLightRef.current.intensity,
        isCreateRoute ? 18 + m * 8 + hg * 10 : 11,
        0.06,
      );
    }
  });

  return (
    <>
      <fog attach="fog" args={[colors.bg, 5.5, 16.5]} />

      <Environment resolution={256} frames={1}>
        <Lightformer
          form="ring"
          intensity={2.6}
          color={colors.accentGlow}
          position={[4, 2.5, 3]}
          scale={5.5}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          color={colors.accent}
          position={[-5, 1, 2]}
          scale={[6, 2.5, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color={colors.text}
          position={[0, 6, -2]}
          scale={[8, 3, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="circle"
          intensity={0.9}
          color={colors.borderStrong}
          position={[0, -5, 1]}
          scale={6}
          target={[0, 0, 0]}
        />
      </Environment>

      <ambientLight intensity={0.28} color={colors.text} />
      <directionalLight position={[5, 4, 4]} intensity={2.4} color={colors.accentGlow} />
      <directionalLight position={[-5, -2, -3]} intensity={0.95} color={colors.borderStrong} />
      <pointLight
        ref={cursorLightRef}
        position={[2.2, 0.6, 2.8]}
        intensity={18}
        distance={10}
        decay={2}
        color={colors.accentGlow}
      />

      {/* Open kinetic dark-glass & brushed-bronze aperture sculpture */}
      <group
        ref={rootRef}
        position={[2.15, 0.12, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
      >
        {/* Inner smooth smoked-obsidian optical lens core */}
        <mesh ref={lensRef}>
          <sphereGeometry args={[0.56, 64, 64]} />
          <meshPhysicalMaterial
            color={colors.bg}
            metalness={0.22}
            roughness={0.07}
            transmission={0.62}
            thickness={1.2}
            ior={1.52}
            clearcoat={1}
            clearcoatRoughness={0.04}
            reflectivity={1}
            attenuationColor={colors.borderStrong}
            attenuationDistance={3.2}
          />
        </mesh>

        {/* Fine amber optical reticle ring suspended inside the lens */}
        <mesh rotation={[0.55, 0.3, 0]}>
          <torusGeometry args={[0.28, 0.011, 16, 64]} />
          <meshStandardMaterial
            color={colors.accentGlow}
            emissive={colors.accent}
            emissiveIntensity={1.25}
            metalness={0.9}
            roughness={0.18}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.06, 24, 24]} />
          <meshStandardMaterial
            color={colors.accentGlow}
            emissive={colors.accent}
            emissiveIntensity={1.6}
            metalness={0.5}
            roughness={0.15}
          />
        </mesh>

        {/* Beveled brushed-bronze iris aperture blades */}
        <group ref={irisRef}>
          {Array.from({ length: BLADE_COUNT }, (_, i) => (
            <mesh
              key={i}
              ref={(el) => {
                bladeRefs.current[i] = el;
              }}
              geometry={bladeGeo}
            >
              <meshPhysicalMaterial
                color={colors.surface}
                metalness={0.84}
                roughness={0.26}
                clearcoat={0.45}
                clearcoatRoughness={0.25}
              />
            </mesh>
          ))}
        </group>

        {/* Intersecting dark-glass orbital ring A */}
        <mesh ref={ringARef}>
          <torusGeometry args={[1.68, 0.042, 24, 128]} />
          <meshPhysicalMaterial
            color={colors.surface2}
            metalness={0.62}
            roughness={0.14}
            transmission={0.32}
            thickness={0.4}
            ior={1.5}
            clearcoat={1}
          />
        </mesh>

        {/* Precision brushed-bronze gimbal ring B */}
        <mesh ref={ringBRef}>
          <torusGeometry args={[1.96, 0.016, 16, 128]} />
          <meshStandardMaterial
            color={colors.accent}
            metalness={0.92}
            roughness={0.22}
          />
        </mesh>

        {/* Wide outer amber cue hairline ring C */}
        <mesh ref={ringCRef}>
          <torusGeometry args={[2.32, 0.008, 12, 160]} />
          <meshStandardMaterial
            color={colors.accentGlow}
            emissive={colors.accent}
            emissiveIntensity={0.42}
            metalness={0.9}
            roughness={0.18}
          />
        </mesh>

        {/* Acoustic harmonic wave ribbon */}
        <mesh ref={waveRef} geometry={waveGeo}>
          <meshStandardMaterial
            color={colors.accentGlow}
            emissive={colors.accent}
            emissiveIntensity={0.35}
            metalness={0.88}
            roughness={0.2}
          />
        </mesh>
      </group>

      {/* Atmospheric drifting warm dust field */}
      <points ref={particlesRef} geometry={dustGeo}>
        <pointsMaterial
          color={colors.accentGlow}
          map={dustTex ?? undefined}
          size={0.06}
          sizeAttenuation
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}

export interface StudioSculptureCanvasProps {
  isCreateRoute: boolean;
  expanded: boolean;
  reducedMotion: boolean;
  onToggle: () => void;
  onContextLost: () => void;
}

export default function StudioSculptureCanvas({
  isCreateRoute,
  expanded,
  reducedMotion,
  onToggle,
  onContextLost,
}: StudioSculptureCanvasProps) {
  const [palette] = useState<Palette>(() => readCssPalette());

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.1, 7.4], fov: 36 }}
      frameloop={reducedMotion ? "demand" : "always"}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          onContextLost();
        });
      }}
      className="h-full w-full"
    >
      <KineticStudioSculpture
        palette={palette}
        isCreateRoute={isCreateRoute}
        expanded={expanded}
        reducedMotion={reducedMotion}
        onToggle={onToggle}
      />
    </Canvas>
  );
}
