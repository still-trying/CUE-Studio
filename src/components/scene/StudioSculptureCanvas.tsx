"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";

export interface StudioSculptureCanvasProps {
  expanded: boolean;
  onToggle: () => void;
  reducedMotion: boolean;
  onContextLost: () => void;
}

interface StudioPalette {
  bg: THREE.Color;
  surface: THREE.Color;
  surfaceElevated: THREE.Color;
  border: THREE.Color;
  borderStrong: THREE.Color;
  accent: THREE.Color;
  accentGlow: THREE.Color;
  ivory: THREE.Color;
}

function readCssColor(
  styles: CSSStyleDeclaration | null,
  varName: string,
  fallback: string,
): THREE.Color {
  const raw = styles?.getPropertyValue(varName).trim();
  const color = new THREE.Color();
  if (raw) {
    try {
      color.set(raw);
      return color;
    } catch {
      // Fall back to safe RGB string below.
    }
  }
  color.set(fallback);
  return color;
}

function readStudioPalette(): StudioPalette {
  const styles =
    typeof window !== "undefined"
      ? window.getComputedStyle(document.documentElement)
      : null;

  return {
    bg: readCssColor(styles, "--bg", "rgb(13, 13, 18)"),
    surface: readCssColor(styles, "--surface", "rgb(27, 27, 35)"),
    surfaceElevated: readCssColor(styles, "--surface-2", "rgb(36, 36, 46)"),
    border: readCssColor(styles, "--border", "rgb(48, 48, 58)"),
    borderStrong: readCssColor(styles, "--border-strong", "rgb(107, 107, 122)"),
    accent: readCssColor(styles, "--accent-color", "rgb(233, 166, 107)"),
    accentGlow: readCssColor(styles, "--accent-glow", "rgb(244, 185, 130)"),
    ivory: readCssColor(styles, "--text", "rgb(244, 240, 234)"),
  };
}

/** Deterministic PRNG so particle layouts are pure and repeatable without Math.random in render. */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createIrisBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.055);
  shape.quadraticCurveTo(0.24, -0.075, 0.46, 0.025);
  shape.quadraticCurveTo(0.49, 0.095, 0.38, 0.145);
  shape.quadraticCurveTo(0.18, 0.11, -0.015, 0.03);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 14,
  });
  geo.translate(0, 0, -0.012);
  geo.computeVertexNormals();
  return geo;
}

function createSoftParticleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
  gradient.addColorStop(0.28, "rgba(255, 255, 255, 0.58)");
  gradient.addColorStop(0.65, "rgba(255, 255, 255, 0.12)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

const BLADE_COUNT = 6;
const PARTICLE_COUNT = 140;
const NOTCH_ANGLES = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2] as const;

interface DustFieldProps {
  color: THREE.Color;
  reducedMotion: boolean;
}

function DustField({ color, reducedMotion }: DustFieldProps) {
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry, basePositions, phases, texture } = useMemo(() => {
    const rand = createSeededRandom(202612);
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const base = new Float32Array(PARTICLE_COUNT * 3);
    const phaseArr = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const radius = 1.85 + rand() * 3.1;
      const theta = rand() * Math.PI * 2;
      const y = (rand() - 0.5) * 4.4;
      const x = Math.cos(theta) * radius;
      const z = Math.sin(theta) * radius * 0.72 - 0.6;

      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;
      phaseArr[i] = rand() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    return {
      geometry: geo,
      basePositions: base,
      phases: phaseArr,
      texture: createSoftParticleTexture(),
    };
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      texture?.dispose();
    };
  }, [geometry, texture]);

  useFrame((state) => {
    if (reducedMotion || !pointsRef.current) return;
    const elapsed = state.clock.elapsedTime;
    const posAttr = pointsRef.current.geometry.getAttribute(
      "position",
    ) as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const idx = i * 3;
      const phase = phases[i];
      arr[idx] = basePositions[idx] + Math.sin(elapsed * 0.16 + phase) * 0.085;
      arr[idx + 1] =
        basePositions[idx + 1] + Math.cos(elapsed * 0.13 + phase * 1.3) * 0.11;
      arr[idx + 2] =
        basePositions[idx + 2] + Math.sin(elapsed * 0.11 + phase * 0.7) * 0.06;
    }
    posAttr.needsUpdate = true;
    pointsRef.current.rotation.y = elapsed * 0.012;
  });

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        color={color}
        map={texture ?? undefined}
        size={0.055}
        sizeAttenuation
        transparent
        opacity={0.42}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

interface ApertureSculptureProps {
  expanded: boolean;
  onToggle: () => void;
  reducedMotion: boolean;
  palette: StudioPalette;
}

function ApertureSculpture({
  expanded,
  onToggle,
  reducedMotion,
  palette,
}: ApertureSculptureProps) {
  const { invalidate } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const coreRef = useRef<THREE.Mesh>(null);
  const innerLensRef = useRef<THREE.Mesh>(null);
  const outerRingRef = useRef<THREE.Group>(null);
  const innerRingRef = useRef<THREE.Group>(null);
  const cueRingRef = useRef<THREE.Mesh>(null);
  const irisGroupRef = useRef<THREE.Group>(null);
  const bladeRefs = useRef<Array<THREE.Group | null>>([]);
  const pointerLightRef = useRef<THREE.PointLight>(null);

  const pointerTarget = useRef({ x: 0, y: 0 });
  const scrollRatio = useRef(0);
  const spinImpulse = useRef(0);
  const prevExpanded = useRef(expanded);
  const morphProgress = useRef(expanded ? 1 : 0);

  const bladeGeo = useMemo(() => createIrisBladeGeometry(), []);

  useEffect(() => {
    return () => {
      bladeGeo.dispose();
    };
  }, [bladeGeo]);

  // Listen to subtle pointer parallax and scroll elevation across the viewport.
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
      pointerTarget.current.x = THREE.MathUtils.clamp(nx, -1, 1);
      pointerTarget.current.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const onScroll = () => {
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1,
      );
      scrollRatio.current = THREE.MathUtils.clamp(
        window.scrollY / Math.min(maxScroll, 900),
        0,
        1,
      );
      if (reducedMotion) {
        invalidate();
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, [invalidate, reducedMotion]);

  // Trigger smooth impulse spin & static invalidation whenever the aperture pose toggles.
  useEffect(() => {
    if (prevExpanded.current !== expanded) {
      prevExpanded.current = expanded;
      if (!reducedMotion) {
        spinImpulse.current += expanded ? 1.15 : -0.95;
      } else {
        morphProgress.current = expanded ? 1 : 0;
        invalidate();
      }
    }
  }, [expanded, invalidate, reducedMotion]);

  const bladeAngles = useMemo(
    () =>
      Array.from({ length: BLADE_COUNT }, (_, i) => (i / BLADE_COUNT) * Math.PI * 2),
    [],
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const goal = expanded ? 1 : 0;
    const lerpSpeed = reducedMotion ? 1 : Math.min(1, delta * 4.5);

    morphProgress.current = THREE.MathUtils.lerp(
      morphProgress.current,
      goal,
      lerpSpeed,
    );
    const m = morphProgress.current;

    if (!reducedMotion) {
      spinImpulse.current = THREE.MathUtils.lerp(
        spinImpulse.current,
        0,
        Math.min(1, delta * 2.4),
      );
    }

    const px = reducedMotion ? 0 : pointerTarget.current.x;
    const py = reducedMotion ? 0 : pointerTarget.current.y;
    const scroll = scrollRatio.current;

    // Gentle camera elevation & framing drift on scroll and pointer parallax.
    const cam = state.camera;
    const targetCamX = px * 0.22;
    const targetCamY = -py * 0.14 + scroll * 0.55;
    const targetCamZ = 6.2 - m * 0.22;
    if (reducedMotion) {
      cam.position.set(0, 0.08 + scroll * 0.35, targetCamZ);
    } else {
      cam.position.x = THREE.MathUtils.lerp(cam.position.x, targetCamX, delta * 2.6);
      cam.position.y = THREE.MathUtils.lerp(cam.position.y, targetCamY, delta * 2.6);
      cam.position.z = THREE.MathUtils.lerp(cam.position.z, targetCamZ, delta * 3.0);
    }
    cam.lookAt(0, 0, 0);

    // Whole sculpture parallax tilt + floating poise.
    if (rootRef.current) {
      const targetRotY = px * 0.28 + (reducedMotion ? 0.24 : 0);
      const targetRotX = py * 0.18 - scroll * 0.18 + (reducedMotion ? 0.14 : 0);
      rootRef.current.rotation.y = reducedMotion
        ? targetRotY
        : THREE.MathUtils.lerp(rootRef.current.rotation.y, targetRotY, delta * 3.2);
      rootRef.current.rotation.x = reducedMotion
        ? targetRotX
        : THREE.MathUtils.lerp(rootRef.current.rotation.x, targetRotX, delta * 3.2);
      rootRef.current.position.y = reducedMotion ? 0 : Math.sin(t * 0.55) * 0.055;
    }

    // Core dark metallic-glass acoustic knot.
    if (coreRef.current) {
      if (!reducedMotion) {
        coreRef.current.rotation.y += delta * (0.19 + spinImpulse.current * 0.85);
        coreRef.current.rotation.x += delta * 0.08;
      } else {
        coreRef.current.rotation.set(0.32 + m * 0.25, 0.48 + m * 0.65, 0);
      }
      const coreScale = 1 + m * 0.11;
      coreRef.current.scale.setScalar(
        reducedMotion
          ? coreScale
          : THREE.MathUtils.lerp(coreRef.current.scale.x, coreScale, delta * 4.5),
      );
    }

    // Inner faceted amber-obsidian prism lens.
    if (innerLensRef.current) {
      if (!reducedMotion) {
        innerLensRef.current.rotation.y -= delta * (0.34 + spinImpulse.current * 1.1);
        innerLensRef.current.rotation.z += delta * 0.14;
      } else {
        innerLensRef.current.rotation.set(0.4, 0.78 + m * 0.8, 0.22);
      }
      const lensScale = 1 + m * 0.24;
      innerLensRef.current.scale.setScalar(
        reducedMotion
          ? lensScale
          : THREE.MathUtils.lerp(innerLensRef.current.scale.x, lensScale, delta * 5.0),
      );
    }

    // Six precision iris aperture blades open outward on click.
    if (irisGroupRef.current) {
      irisGroupRef.current.rotation.z = reducedMotion
        ? 0.18 + m * 0.34
        : t * 0.065 + m * 0.42;
      irisGroupRef.current.rotation.x = THREE.MathUtils.lerp(
        irisGroupRef.current.rotation.x,
        -0.14 + m * 0.12,
        lerpSpeed,
      );
    }

    const bladeRadius = 0.69 + m * 0.27;
    for (let i = 0; i < BLADE_COUNT; i++) {
      const blade = bladeRefs.current[i];
      if (!blade) continue;
      const baseAngle = bladeAngles[i];
      blade.position.set(
        Math.cos(baseAngle) * bladeRadius,
        Math.sin(baseAngle) * bladeRadius,
        0,
      );
      blade.rotation.set(0, m * 0.28, baseAngle + Math.PI * 0.42 + m * 0.48);
    }

    // Outer & inner brushed-metal orbital rings counter-rotating.
    if (outerRingRef.current) {
      if (!reducedMotion) {
        outerRingRef.current.rotation.z += delta * (0.1 + spinImpulse.current * 0.4);
      } else {
        outerRingRef.current.rotation.z = 0.2 + m * 0.35;
      }
      const targetOuterTiltX = 0.56 - m * 0.18;
      outerRingRef.current.rotation.x = THREE.MathUtils.lerp(
        outerRingRef.current.rotation.x,
        targetOuterTiltX,
        lerpSpeed,
      );
      const outerScale = 1 + m * 0.09;
      outerRingRef.current.scale.setScalar(
        reducedMotion
          ? outerScale
          : THREE.MathUtils.lerp(outerRingRef.current.scale.x, outerScale, delta * 4.2),
      );
    }

    if (innerRingRef.current) {
      if (!reducedMotion) {
        innerRingRef.current.rotation.y -= delta * (0.16 + spinImpulse.current * 0.55);
      } else {
        innerRingRef.current.rotation.y = -0.35 - m * 0.45;
      }
      const targetInnerTiltX = -0.78 + m * 0.24;
      innerRingRef.current.rotation.x = THREE.MathUtils.lerp(
        innerRingRef.current.rotation.x,
        targetInnerTiltX,
        lerpSpeed,
      );
      const innerScale = 1 + m * 0.14;
      innerRingRef.current.scale.setScalar(
        reducedMotion
          ? innerScale
          : THREE.MathUtils.lerp(innerRingRef.current.scale.x, innerScale, delta * 4.5),
      );
    }

    // Hairline amber cue ring gently tilts and breathes in scale.
    if (cueRingRef.current) {
      if (!reducedMotion) {
        cueRingRef.current.rotation.z -= delta * 0.045;
      }
      const targetCueX = 0.22 + m * 0.32;
      cueRingRef.current.rotation.x = THREE.MathUtils.lerp(
        cueRingRef.current.rotation.x,
        targetCueX,
        lerpSpeed,
      );
      const cueScale = 1 + m * 0.06;
      cueRingRef.current.scale.setScalar(
        reducedMotion
          ? cueScale
          : THREE.MathUtils.lerp(cueRingRef.current.scale.x, cueScale, delta * 4.2),
      );
    }

    // Cursor-reactive warm tungsten accent light (restrained, never blowing out).
    if (pointerLightRef.current) {
      const lx = px * 2.4;
      const ly = -py * 1.9;
      pointerLightRef.current.position.x = reducedMotion
        ? 1.8
        : THREE.MathUtils.lerp(pointerLightRef.current.position.x, lx, delta * 3.8);
      pointerLightRef.current.position.y = reducedMotion
        ? 1.2
        : THREE.MathUtils.lerp(pointerLightRef.current.position.y, ly, delta * 3.8);

      const dist = Math.hypot(px, py);
      const proximity = 1 - THREE.MathUtils.clamp(dist / 1.4, 0, 1);
      const targetIntensity = 1.05 + proximity * 0.78 + m * 0.35;
      pointerLightRef.current.intensity = reducedMotion
        ? 1.25 + m * 0.25
        : THREE.MathUtils.lerp(
            pointerLightRef.current.intensity,
            targetIntensity,
            delta * 3.4,
          );
    }
  });

  const handleClick = () => {
    onToggle();
  };

  return (
    <>
      {/* Cursor-reactive subtle warm key light */}
      <pointLight
        ref={pointerLightRef}
        position={[1.8, 1.2, 2.7]}
        color={palette.accentGlow}
        intensity={1.2}
        distance={7.5}
        decay={2}
      />

      <group
        ref={rootRef}
        onClick={(e) => {
          e.stopPropagation();
          handleClick();
        }}
        onPointerOver={() => {
          if (typeof document !== "undefined") {
            document.body.style.cursor = "pointer";
          }
        }}
        onPointerOut={() => {
          if (typeof document !== "undefined") {
            document.body.style.cursor = "";
          }
        }}
      >
        {/* Central dark metallic-glass sculpted acoustic core */}
        <mesh ref={coreRef}>
          <torusKnotGeometry args={[0.5, 0.118, 160, 26, 2, 3]} />
          <meshPhysicalMaterial
            color={palette.surface}
            metalness={0.62}
            roughness={0.18}
            transmission={0.38}
            thickness={1.25}
            ior={1.52}
            clearcoat={1}
            clearcoatRoughness={0.09}
            attenuationColor={palette.accent}
            attenuationDistance={1.5}
            envMapIntensity={1.45}
          />
        </mesh>

        {/* Inner faceted obsidian-amber prism core (opaque so outer glass refracts it) */}
        <mesh ref={innerLensRef}>
          <octahedronGeometry args={[0.31, 0]} />
          <meshPhysicalMaterial
            color={palette.bg}
            emissive={palette.accent}
            emissiveIntensity={expanded ? 0.55 : 0.34}
            metalness={0.55}
            roughness={0.14}
            clearcoat={1}
            clearcoatRoughness={0.05}
            reflectivity={0.95}
            envMapIntensity={1.6}
          />
        </mesh>

        {/* Six precision iris aperture blades */}
        <group ref={irisGroupRef}>
          {bladeAngles.map((angle, i) => (
            <group
              key={angle}
              ref={(el) => {
                bladeRefs.current[i] = el;
              }}
            >
              <mesh geometry={bladeGeo}>
                <meshStandardMaterial
                  color={palette.surfaceElevated}
                  metalness={0.86}
                  roughness={0.31}
                  envMapIntensity={1.25}
                />
              </mesh>
            </group>
          ))}
        </group>

        {/* Outer brushed-metal orbital ring with registration notches */}
        <group ref={outerRingRef} rotation={[0.56, 0.24, 0]}>
          <mesh>
            <torusGeometry args={[1.4, 0.022, 16, 128]} />
            <meshStandardMaterial
              color={palette.borderStrong}
              metalness={0.92}
              roughness={0.28}
              envMapIntensity={1.35}
            />
          </mesh>
          {NOTCH_ANGLES.map((angle) => (
            <mesh
              key={angle}
              position={[Math.cos(angle) * 1.4, Math.sin(angle) * 1.4, 0]}
              rotation={[0, 0, angle]}
            >
              <boxGeometry args={[0.095, 0.024, 0.052]} />
              <meshStandardMaterial
                color={palette.ivory}
                metalness={0.88}
                roughness={0.24}
              />
            </mesh>
          ))}
        </group>

        {/* Inner counter-rotating brushed aperture ring */}
        <group ref={innerRingRef} rotation={[-0.78, -0.35, 0.4]}>
          <mesh>
            <torusGeometry args={[1.14, 0.013, 16, 112]} />
            <meshStandardMaterial
              color={palette.border}
              metalness={0.9}
              roughness={0.3}
              envMapIntensity={1.3}
            />
          </mesh>
        </group>

        {/* Signature hairline amber cue ring */}
        <mesh ref={cueRingRef} rotation={[0.22, -0.18, 0]}>
          <torusGeometry args={[1.6, 0.006, 12, 144]} />
          <meshStandardMaterial
            color={palette.accent}
            emissive={palette.accentGlow}
            emissiveIntensity={expanded ? 0.95 : 0.65}
            metalness={0.5}
            roughness={0.2}
          />
        </mesh>
      </group>
    </>
  );
}

interface StudioEnvironmentProps {
  palette: StudioPalette;
}

function StudioEnvironment({ palette }: StudioEnvironmentProps) {
  return (
    <Environment resolution={256} frames={1}>
      {/* Cool obsidian overhead fill */}
      <Lightformer
        form="rect"
        intensity={1.15}
        color={palette.ivory}
        position={[0, 5.5, 1.5]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[10, 4, 1]}
      />
      {/* Warm amber tungsten key strip */}
      <Lightformer
        form="rect"
        intensity={2.9}
        color={palette.accentGlow}
        position={[4.5, 2.2, 3.2]}
        rotation={[0, -Math.PI / 3, 0]}
        scale={[4.5, 2.2, 1]}
      />
      {/* Cool slate rim strip on opposite edge */}
      <Lightformer
        form="rect"
        intensity={1.7}
        color={palette.borderStrong}
        position={[-4.8, 1.0, -2.5]}
        rotation={[0, Math.PI / 2.2, 0]}
        scale={[3.8, 5, 1]}
      />
      {/* Subtle lower bounce so anodized shadows keep contour */}
      <Lightformer
        form="rect"
        intensity={0.55}
        color={palette.surfaceElevated}
        position={[0, -4.5, 2]}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[8, 6, 1]}
      />
      {/* Crisp specular pinhole glint */}
      <Lightformer
        form="circle"
        intensity={3.6}
        color={palette.accent}
        position={[2.4, 3.1, 4.2]}
        scale={0.75}
      />
    </Environment>
  );
}

export default function StudioSculptureCanvas({
  expanded,
  onToggle,
  reducedMotion,
  onContextLost,
}: StudioSculptureCanvasProps) {
  const palette = useMemo(() => readStudioPalette(), []);
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (typeof document !== "undefined") {
        document.body.style.cursor = "";
      }
      cleanupRef.current?.();
    };
  }, []);

  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={reducedMotion ? "demand" : "always"}
      camera={{ position: [0, 0, 6.2], fov: 38 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl }) => {
        const canvas = gl.domElement;
        const handleLost = (event: Event) => {
          event.preventDefault();
          onContextLost();
        };
        canvas.addEventListener("webglcontextlost", handleLost, false);
        cleanupRef.current = () => {
          canvas.removeEventListener("webglcontextlost", handleLost, false);
        };
      }}
    >
      {/* Dark studio ambient base + tungsten key + cool slate rim */}
      <ambientLight intensity={0.26} color={palette.surfaceElevated} />
      <hemisphereLight
        args={[palette.ivory, palette.bg, 0.34]}
      />
      <directionalLight
        position={[4.2, 3.6, 4.0]}
        intensity={2.05}
        color={palette.accentGlow}
      />
      <directionalLight
        position={[-4.5, 2.2, -3.5]}
        intensity={1.3}
        color={palette.borderStrong}
      />

      <StudioEnvironment palette={palette} />

      <ApertureSculpture
        expanded={expanded}
        onToggle={onToggle}
        reducedMotion={reducedMotion}
        palette={palette}
      />

      <DustField color={palette.accentGlow} reducedMotion={reducedMotion} />
    </Canvas>
  );
}
