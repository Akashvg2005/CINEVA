"use client";

import { type ComponentRef, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, OrbitControls, RoundedBox, Text } from "@react-three/drei";
import { Eye, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import * as THREE from "three";
import { formatCents } from "@/lib/format";

export interface SeatDTO {
  id: string;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  tier: "STANDARD" | "PREMIUM" | "VIP";
  posX: number;
  posY: number;
  posZ: number;
  isAisle: boolean;
  isCouple: boolean;
  priceCents: number;
  status: "AVAILABLE" | "BOOKED" | "HELD" | "HELD_BY_YOU";
  holdExpiresAt: string | null;
}

export type CameraPreset = "wide" | "sweetspot" | "overhead" | "vip";

const CAMERA_PRESETS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  wide: { pos: [0, 8.5, 16.5], target: [0, 1.4, -1.5] },
  sweetspot: { pos: [0, 3.2, 8.2], target: [0, 2.2, -5.5] },
  overhead: { pos: [0, 18.5, 5.2], target: [0, 0.5, 3.8] },
  vip: { pos: [6.8, 7.2, 13.5], target: [0, 1.8, -3.5] },
};

type OrbitControlsInstance = ComponentRef<typeof OrbitControls>;

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Keeps Three.js renderer size, inline canvas CSS, DPR, and PerspectiveCamera
 * aspect ratio locked to the actual container dimensions — especially across
 * browser native fullscreen enter/exit transitions where R3F can lag at the
 * previous 1920x1080 inline canvas size.
 */
function ViewportSync({
  containerRef,
  isFullscreen,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  isFullscreen: boolean;
}) {
  const { gl, camera, setSize, invalidate } = useThree();

  useEffect(() => {
    const sync = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      gl.setPixelRatio(dpr);
      gl.setSize(width, height, false);
      setSize(width, height, false);

      const canvas = gl.domElement;
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.display = "block";

      if (camera instanceof THREE.PerspectiveCamera) {
        camera.aspect = width / height;
        camera.fov = isFullscreen ? 48 : 46;
        camera.updateProjectionMatrix();
      }
      invalidate();
    };

    sync();
    const timers = [
      window.setTimeout(sync, 40),
      window.setTimeout(sync, 140),
      window.setTimeout(sync, 320),
    ];

    const ro = new ResizeObserver(sync);
    if (containerRef.current) ro.observe(containerRef.current);

    window.addEventListener("resize", sync);
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      ro.disconnect();
      window.removeEventListener("resize", sync);
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, [containerRef, isFullscreen, gl, camera, setSize, invalidate]);

  return null;
}

function CameraRig({
  preset,
  povSeat,
  isFullscreen,
  pointerLookRef,
  controlsRef,
  reducedMotion,
}: {
  preset: CameraPreset;
  povSeat: SeatDTO | null;
  isFullscreen: boolean;
  pointerLookRef: React.MutableRefObject<{ x: number; y: number }>;
  controlsRef: React.RefObject<OrbitControlsInstance | null>;
  reducedMotion: boolean;
}) {
  const animatingPresetRef = useRef(true);
  const needsSnapRef = useRef(true);
  const yawRef = useRef(0);
  const pitchRef = useRef(0);

  useEffect(() => {
    animatingPresetRef.current = !povSeat;
    needsSnapRef.current = true;
  }, [preset, povSeat, isFullscreen]);

  useFrame((state, delta) => {
    const cam = state.camera;
    if (cam instanceof THREE.PerspectiveCamera) {
      const targetFov = povSeat ? 64 : 46;
      if (Math.abs(cam.fov - targetFov) > 0.1) {
        cam.fov = reducedMotion
          ? targetFov
          : THREE.MathUtils.lerp(cam.fov, targetFov, Math.min(1, delta * 5));
        cam.updateProjectionMatrix();
      }
    }

    if (povSeat) {
      const eyePos = new THREE.Vector3(
        povSeat.posX,
        povSeat.posY + 1.18,
        povSeat.posZ - 0.1
      );
      const dx = -eyePos.x;
      const dy = 3.0 - eyePos.y;
      const dz = -5.8 - eyePos.z;
      const baseYaw = Math.atan2(-dx, -dz);
      const basePitch = Math.atan2(dy, Math.sqrt(dx * dx + dz * dz));

      if (needsSnapRef.current) {
        needsSnapRef.current = false;
        if (reducedMotion) {
          cam.position.copy(eyePos);
          yawRef.current = baseYaw;
          pitchRef.current = basePitch;
        } else {
          const euler = new THREE.Euler().setFromQuaternion(
            cam.quaternion,
            "YXZ"
          );
          yawRef.current = euler.y;
          pitchRef.current = euler.x;
        }
      }

      // Full 360-degree mouse-gyroscope look around neighboring seats & auditorium
      const targetYaw = baseYaw - pointerLookRef.current.x * Math.PI;
      const targetPitch = THREE.MathUtils.clamp(
        basePitch + pointerLookRef.current.y * (Math.PI * 0.34),
        -Math.PI * 0.42,
        Math.PI * 0.42
      );

      if (reducedMotion) {
        cam.position.copy(eyePos);
        yawRef.current = targetYaw;
        pitchRef.current = targetPitch;
      } else {
        const posAlpha = Math.min(1, delta * 5.2);
        const rotAlpha = Math.min(1, delta * 7.5);
        cam.position.lerp(eyePos, posAlpha);
        yawRef.current = lerpAngle(yawRef.current, targetYaw, rotAlpha);
        pitchRef.current = THREE.MathUtils.lerp(
          pitchRef.current,
          targetPitch,
          rotAlpha
        );
      }
      cam.rotation.set(pitchRef.current, yawRef.current, 0, "YXZ");
      return;
    }

    const targetCfg = CAMERA_PRESETS[preset];
    const desiredPos = new THREE.Vector3(...targetCfg.pos);
    const desiredTarget = new THREE.Vector3(...targetCfg.target);

    if (reducedMotion) {
      if (needsSnapRef.current) {
        needsSnapRef.current = false;
        cam.position.copy(desiredPos);
        if (controlsRef.current) {
          controlsRef.current.target.copy(desiredTarget);
          controlsRef.current.update();
        }
      }
      return;
    }

    if (!animatingPresetRef.current) return;
    needsSnapRef.current = false;

    const alpha = Math.min(1, delta * 4.2);
    cam.position.lerp(desiredPos, alpha);
    if (controlsRef.current) {
      controlsRef.current.target.lerp(desiredTarget, alpha);
      controlsRef.current.update();
    }

    if (cam.position.distanceTo(desiredPos) < 0.06) {
      animatingPresetRef.current = false;
    }
  });

  return null;
}

function AuditoriumEnvironment({ accentColor }: { accentColor: string }) {
  return (
    <group>
      {/* Left & right acoustic walls with subtle sconce glow */}
      <mesh position={[-13.5, 4.5, 5]}>
        <boxGeometry args={[0.4, 11, 28]} />
        <meshStandardMaterial color="#0A0A10" roughness={0.9} />
      </mesh>
      <mesh position={[13.5, 4.5, 5]}>
        <boxGeometry args={[0.4, 11, 28]} />
        <meshStandardMaterial color="#0A0A10" roughness={0.9} />
      </mesh>

      {/* Rear auditorium wall & glowing projection booth window */}
      <mesh position={[0, 5.2, 18.5]}>
        <boxGeometry args={[28, 12, 0.5]} />
        <meshStandardMaterial color="#08080E" roughness={0.92} />
      </mesh>
      <mesh position={[0, 6.2, 18.15]}>
        <planeGeometry args={[4.2, 1.4]} />
        <meshStandardMaterial
          color="#111827"
          emissive={accentColor}
          emissiveIntensity={0.85}
        />
      </mesh>
      <Text
        position={[0, 7.35, 18.1]}
        fontSize={0.28}
        letterSpacing={0.22}
        color="#A1A1AA"
        anchorX="center"
        anchorY="middle"
      >
        PROJECTION BOOTH
      </Text>

      {/* Side wall sconce markers for spatial orientation during 360 look */}
      {[-1, 4, 9, 14].map((zPos) => (
        <group key={zPos}>
          <mesh position={[-13.2, 3.2, zPos]}>
            <boxGeometry args={[0.12, 0.9, 0.25]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={0.7}
            />
          </mesh>
          <mesh position={[13.2, 3.2, zPos]}>
            <boxGeometry args={[0.12, 0.9, 0.25]} />
            <meshStandardMaterial
              color={accentColor}
              emissive={accentColor}
              emissiveIntensity={0.7}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function CurvedScreen({
  width,
  accentColor,
  secondaryColor,
  title,
  reducedMotion,
}: {
  width: number;
  accentColor: string;
  secondaryColor: string;
  title: string;
  reducedMotion: boolean;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(width, 5.2, 32, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const norm = x / (width / 2 || 1);
      pos.setZ(i, Math.pow(norm, 2) * 1.15);
    }
    geo.computeVertexNormals();
    return geo;
  }, [width]);

  useFrame(({ clock }) => {
    if (reducedMotion || !meshRef.current) return;
    const mat = meshRef.current.material as THREE.MeshStandardMaterial;
    mat.emissiveIntensity = 0.65 + Math.sin(clock.getElapsedTime() * 1.4) * 0.12;
  });

  return (
    <group position={[0, 3.2, -5.8]}>
      <mesh ref={meshRef} geometry={geometry}>
        <meshStandardMaterial
          color={secondaryColor}
          emissive={accentColor}
          emissiveIntensity={0.7}
          roughness={0.35}
          metalness={0.1}
        />
      </mesh>
      <Text
        position={[0, 0, 0.25]}
        fontSize={0.48}
        letterSpacing={0.18}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
      >
        {title.toUpperCase()}
      </Text>
      <Text
        position={[0, -0.75, 0.25]}
        fontSize={0.18}
        letterSpacing={0.28}
        color="#e4e4e7"
        anchorX="center"
        anchorY="middle"
      >
        CINEVA LASER PROJECTION
      </Text>
      <pointLight
        position={[0, 0, 3.5]}
        intensity={18}
        distance={26}
        color={accentColor}
      />
    </group>
  );
}

function SeatMesh({
  seat,
  accentColor,
  onToggle,
  onHover,
}: {
  seat: SeatDTO;
  accentColor: string;
  onToggle: (seat: SeatDTO) => void;
  onHover: (seat: SeatDTO | null) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const groupRef = useRef<THREE.Group>(null);

  const isInteractive =
    seat.status === "AVAILABLE" || seat.status === "HELD_BY_YOU";

  const seatColor = useMemo(() => {
    if (seat.status === "HELD_BY_YOU") return accentColor;
    if (seat.status === "HELD") return "#F59E0B";
    if (seat.status === "BOOKED") return "#1D1D24";
    if (seat.tier === "VIP") return "#7C3AED";
    if (seat.tier === "PREMIUM") return "#2563EB";
    return "#334155";
  }, [seat.status, seat.tier, accentColor]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const targetY =
      seat.posY +
      (seat.status === "HELD_BY_YOU" ? 0.14 : hovered && isInteractive ? 0.08 : 0);
    groupRef.current.position.y = THREE.MathUtils.lerp(
      groupRef.current.position.y,
      targetY,
      Math.min(1, delta * 10)
    );
  });

  const seatWidth = seat.isCouple ? 0.86 : 0.72;

  return (
    <group
      ref={groupRef}
      position={[seat.posX, seat.posY, seat.posZ]}
      onClick={(e) => {
        e.stopPropagation();
        if (isInteractive) onToggle(seat);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        onHover(seat);
        if (isInteractive) document.body.style.cursor = "pointer";
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
        onHover(null);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Seat Cushion */}
      <RoundedBox
        args={[seatWidth, 0.22, 0.68]}
        radius={0.06}
        position={[0, 0.16, 0]}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={seatColor}
          emissive={
            seat.status === "HELD_BY_YOU"
              ? accentColor
              : hovered && isInteractive
                ? "#ffffff"
                : "#000000"
          }
          emissiveIntensity={
            seat.status === "HELD_BY_YOU" ? 0.45 : hovered && isInteractive ? 0.18 : 0
          }
          roughness={0.55}
          metalness={0.18}
        />
      </RoundedBox>

      {/* Seat Backrest */}
      <RoundedBox
        args={[seatWidth, 0.64, 0.18]}
        radius={0.06}
        position={[0, 0.52, 0.26]}
        rotation={[0.14, 0, 0]}
        castShadow
      >
        <meshStandardMaterial
          color={seatColor}
          emissive={seat.status === "HELD_BY_YOU" ? accentColor : "#000000"}
          emissiveIntensity={seat.status === "HELD_BY_YOU" ? 0.35 : 0}
          roughness={0.5}
          metalness={0.2}
        />
      </RoundedBox>

      {/* VIP gold trim bar */}
      {seat.tier === "VIP" && seat.status !== "BOOKED" && (
        <mesh position={[0, 0.85, 0.28]}>
          <boxGeometry args={[seatWidth * 0.72, 0.04, 0.06]} />
          <meshStandardMaterial color="#FBBF24" metalness={0.8} roughness={0.2} />
        </mesh>
      )}

      {hovered && (
        <Html position={[0, 1.25, 0]} center distanceFactor={14}>
          <div className="pointer-events-none whitespace-nowrap rounded-lg border border-white/20 bg-black/90 px-2.5 py-1.5 text-[11px] text-white shadow-xl backdrop-blur-md">
            <div className="font-mono font-semibold">
              {seat.seatCode} • {seat.tier}
            </div>
            <div className="text-zinc-300">
              {formatCents(seat.priceCents)} •{" "}
              {seat.status === "HELD_BY_YOU"
                ? "Selected"
                : seat.status === "HELD"
                  ? "Held"
                  : seat.status === "BOOKED"
                    ? "Occupied"
                    : "Available"}
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}

export function Auditorium3D({
  seats,
  screenWidth,
  movieTitle,
  accentColor,
  secondaryColor,
  preset,
  povSeat = null,
  reducedMotion = false,
  isFullscreen = false,
  containerRefExternal,
  onToggleFullscreen,
  onExitPov,
  onToggleSeat,
  fullscreenHud,
}: {
  seats: SeatDTO[];
  screenWidth: number;
  movieTitle: string;
  accentColor: string;
  secondaryColor: string;
  preset: CameraPreset;
  povSeat?: SeatDTO | null;
  reducedMotion?: boolean;
  isFullscreen?: boolean;
  containerRefExternal?: React.RefObject<HTMLDivElement | null>;
  onToggleFullscreen?: () => void;
  onExitPov?: () => void;
  onToggleSeat: (seat: SeatDTO) => void;
  fullscreenHud?: ReactNode;
}) {
  const internalRef = useRef<HTMLDivElement>(null);
  const containerRef = containerRefExternal ?? internalRef;
  const controlsRef = useRef<OrbitControlsInstance | null>(null);
  const pointerLookRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [hoveredSeat, setHoveredSeat] = useState<SeatDTO | null>(null);

  useEffect(() => {
    // Center view when entering a new seat POV
    pointerLookRef.current = { x: 0, y: 0 };
  }, [povSeat]);

  useEffect(() => {
    if (!povSeat) return;
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null || e.beta === null) return;
      // Optional mobile gyroscope integration
      pointerLookRef.current = {
        x: THREE.MathUtils.clamp(e.gamma / 45, -1, 1),
        y: THREE.MathUtils.clamp((e.beta - 45) / 45, -1, 1),
      };
    };
    window.addEventListener("deviceorientation", onOrientation);
    return () => window.removeEventListener("deviceorientation", onOrientation);
  }, [povSeat]);

  const rowMarkers = useMemo(() => {
    const map = new Map<string, { y: number; z: number; minX: number }>();
    for (const s of seats) {
      const cur = map.get(s.rowLabel);
      if (!cur || s.posX < cur.minX) {
        map.set(s.rowLabel, { y: s.posY, z: s.posZ, minX: s.posX });
      }
    }
    return Array.from(map.entries());
  }, [seats]);

  return (
    <div
      ref={containerRef}
      data-auditorium-container="true"
      onPointerMove={(e) => {
        if (!povSeat || !containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
        pointerLookRef.current = {
          x: THREE.MathUtils.clamp(nx, -1, 1),
          y: THREE.MathUtils.clamp(ny, -1, 1),
        };
      }}
      className={
        isFullscreen
          ? "fixed inset-0 z-[90] overflow-hidden bg-[#0b0e12]"
          : "relative h-[480px] sm:h-[580px] w-full overflow-hidden rounded-2xl border border-[var(--hairline)] bg-[#0b0e12]"
      }
      style={
        isFullscreen
          ? { position: "fixed", inset: 0, width: "100vw", height: "100dvh", margin: 0 }
          : undefined
      }
    >
      <Canvas
        shadows
        dpr={[1, 2]}
        resize={{ scroll: true, debounce: { scroll: 0, resize: 0 } }}
        style={{ width: "100%", height: "100%", display: "block" }}
        camera={{ position: CAMERA_PRESETS.wide.pos, fov: 46 }}
      >
        <color attach="background" args={["#050508"]} />
        <fog attach="fog" args={["#050508", 22, 52]} />

        <ViewportSync containerRef={containerRef} isFullscreen={isFullscreen} />

        <ambientLight intensity={0.5} />
        <directionalLight position={[6, 14, 10]} intensity={0.9} castShadow />
        <spotLight
          position={[0, 12, -2]}
          angle={0.75}
          penumbra={0.8}
          intensity={1.6}
          color={accentColor}
        />

        <CameraRig
          preset={preset}
          povSeat={povSeat}
          isFullscreen={isFullscreen}
          pointerLookRef={pointerLookRef}
          controlsRef={controlsRef}
          reducedMotion={reducedMotion}
        />
        <OrbitControls
          ref={controlsRef}
          enabled={!povSeat}
          enableDamping={!reducedMotion}
          dampingFactor={0.07}
          minDistance={1.5}
          maxDistance={26}
          maxPolarAngle={Math.PI / 2.04}
        />

        <CurvedScreen
          width={Math.max(12, screenWidth)}
          accentColor={accentColor}
          secondaryColor={secondaryColor}
          title={movieTitle}
          reducedMotion={reducedMotion}
        />

        <AuditoriumEnvironment accentColor={accentColor} />

        {/* Auditorium floor */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 4]} receiveShadow>
          <planeGeometry args={[34, 30]} />
          <meshStandardMaterial color="#09090D" roughness={0.92} />
        </mesh>

        {/* Row labels */}
        {rowMarkers.map(([label, pos]) => (
          <Text
            key={label}
            position={[pos.minX - 1.15, pos.y + 0.35, pos.z]}
            fontSize={0.38}
            color="#71717A"
            anchorX="center"
            anchorY="middle"
          >
            {label}
          </Text>
        ))}

        {/* Seats */}
        {seats.map((seat) => (
          <SeatMesh
            key={seat.id}
            seat={seat}
            accentColor={accentColor}
            onToggle={onToggleSeat}
            onHover={setHoveredSeat}
          />
        ))}
      </Canvas>

      {/* Subtle HUD overlay */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-2">
        <div className="rounded-full border border-white/10 bg-black/70 px-3 py-1.5 text-[11px] font-mono text-zinc-300 backdrop-blur-md">
          {povSeat
            ? `360° Seat Gyroscope: Row ${povSeat.rowLabel} Seat ${povSeat.seatNumber} • Move mouse to look around`
            : "Drag to Orbit • Scroll to Zoom • Click Seat for 360° Seat View"}
        </div>

        {povSeat && onExitPov && (
          <button
            type="button"
            onClick={onExitPov}
            className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-400/20 px-3 py-1.5 text-[11px] font-mono font-semibold text-amber-200 backdrop-blur-md hover:bg-amber-400/30 transition"
          >
            <RotateCcw className="h-3 w-3" />
            Exit Seat View
          </button>
        )}
      </div>

      {/* Top-right Fullscreen Toggle */}
      {onToggleFullscreen && (
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen view" : "Enter fullscreen seat view"}
          className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md hover:bg-white/15 transition"
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Exit Fullscreen</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Fullscreen</span>
            </>
          )}
        </button>
      )}

      {povSeat && (
        <div
          className="pointer-events-none absolute top-14 left-3 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-mono text-white backdrop-blur-md"
          style={{
            borderColor: `${accentColor}66`,
            backgroundColor: `${accentColor}22`,
          }}
        >
          <Eye className="h-3.5 w-3.5" style={{ color: accentColor }} />
          <span>
            Screen Sightline from {povSeat.seatCode} ({povSeat.tier})
          </span>
        </div>
      )}

      {hoveredSeat && (
        <div
          className={`pointer-events-none absolute left-3 rounded-xl border border-white/15 bg-black/80 px-3.5 py-2 text-xs backdrop-blur-md ${
            isFullscreen ? "bottom-24 sm:bottom-20" : "bottom-3"
          }`}
        >
          <span className="font-mono font-semibold text-white">
            Row {hoveredSeat.rowLabel} Seat {hoveredSeat.seatNumber}
          </span>{" "}
          <span className="text-zinc-400">
            ({hoveredSeat.tier} • {formatCents(hoveredSeat.priceCents)})
          </span>
        </div>
      )}

      {isFullscreen && fullscreenHud}
    </div>
  );
}
