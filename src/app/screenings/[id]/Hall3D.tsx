"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { Seat } from "@/lib/seat";

type Props = {
  backdrop: string | null;
  title: string;
  seats: Seat[];
  taken: string[];
  selected: string[];
  focus: Seat | null;
  lightsOn: boolean;
  onPick: (s: Seat) => void;
  onHover: (s: Seat | null) => void;
};

const SCREEN = new THREE.Vector3(0, 4.4, -7.2);

export default function Hall3D(props: Props) {
  const { title, seats, taken, selected, focus, lightsOn, onPick, onHover, backdrop } = props;
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const rows = useMemo(() => [...new Set(seats.map((s) => s.row))], [seats]);

  // Hauteur et profondeur d'un rang ; le dernier (H) est le balcon VIP
  const level = (i: number) => {
    const balcony = i === rows.length - 1;
    return { y: i * 0.5 + (balcony ? 1.8 : 0), z: i * 1.7 + (balcony ? 1.2 : 0) };
  };

  const place = (s: Seat): [number, number, number] => {
    const { y, z } = level(rows.indexOf(s.row));
    if (s.number === 0) return [-7.3, y, z - 0.3];
    if (s.number === 11) return [7.6, y, z - 0.3];
    const x = (s.number - 5.5) * 1.15;
    return [x, y, z - 0.012 * x * x];
  };

  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: 50, position: [0, 14.5, 22] }}
      style={{ touchAction: "none" }}
    >
      <color attach="background" args={["#050304"]} />
      <fog attach="fog" args={["#050304", 22, 52]} />

      <LightsRig lightsOn={lightsOn} />
      <Screen title={title} backdrop={backdrop} lightsOn={lightsOn} />
      <Walls lightsOn={lightsOn} />

      {/* Mur du fond + porte de sortie */}
      <mesh position={[0, 6, 18.2]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[18.2, 16]} />
        <meshStandardMaterial color="#24120c" roughness={0.9} />
      </mesh>
      <mesh position={[6, 5.5, 18.1]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2, 3.5]} />
        <meshBasicMaterial color="#34231c" />
      </mesh>
      {/* Plafond acoustique sombre */}
      <mesh position={[0, 12.2, 4]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18.2, 30]} />
        <meshStandardMaterial color="#0b0706" roughness={0.95} />
      </mesh>
      {/* Sol sous l'écran */}
      <mesh position={[0, -0.05, -4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18.2, 10]} />
        <meshStandardMaterial color="#100809" roughness={0.85} />
      </mesh>

      {/* Gradins et éclairages LED d'allée */}
      {rows.map((row, i) => {
        const { y, z } = level(i);
        return (
          <group key={row} position={[0, y, z]}>
            <mesh position={[0, -y / 2 - 0.05, 0]}>
              <boxGeometry args={[18, y + 0.1, 1.72]} />
              <meshStandardMaterial color="#140a0b" roughness={0.88} />
            </mesh>
            {[-6.15, 6.15].map((x) => (
              <mesh key={x} position={[x, 0.02, 0.8]}>
                <boxGeometry args={[0.55, 0.03, 0.05]} />
                <meshBasicMaterial color="#ffdfa8" />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Garde-corps doré du balcon VIP */}
      {rows.length > 0 && (
        <group position={[0, level(rows.length - 1).y, level(rows.length - 1).z - 0.86]}>
          <mesh position={[0, 0.52, 0]}>
            <boxGeometry args={[18, 0.07, 0.09]} />
            <meshStandardMaterial color="#d4af37" metalness={0.7} roughness={0.28} />
          </mesh>
          {Array.from({ length: 19 }, (_, i) => (
            <mesh key={i} position={[i - 9, 0.26, 0]}>
              <boxGeometry args={[0.05, 0.52, 0.05]} />
              <meshStandardMaterial color="#d4af37" metalness={0.7} roughness={0.28} />
            </mesh>
          ))}
        </group>
      )}

      {/* Escalier d'accès au balcon à gauche */}
      {rows.length > 1 &&
        Array.from({ length: 5 }, (_, i) => {
          const height = level(rows.length - 2).y + (i + 1) * 0.46;
          return (
            <mesh key={i} position={[-8.45, height / 2, 11.17 + i * 0.24]}>
              <boxGeometry args={[0.9, height, 0.24]} />
              <meshStandardMaterial color="#2f1c18" roughness={0.85} />
            </mesh>
          );
        })}

      {/* Fauteuils */}
      {seats.map((s) => {
        const isTaken = taken.includes(s.id);
        const isSelected = selected.includes(s.id);
        const isHovered = hoveredId === s.id;
        const baseColor = isTaken
          ? "#241614"
          : isSelected
            ? "#f8fafc"
            : {
                STANDARD: "#a60d19",
                VIP: "#b8861d",
                SOLO: "#0f766e",
                DUO: "#7e22ce",
                PMR: "#2563eb",
              }[s.type];

        const seatColor = !isTaken && isHovered && !isSelected ? "#e11d2e" : baseColor;
        const width = s.type === "DUO" ? 1.8 : 0.82;
        const backs = s.type === "DUO" ? [-0.45, 0.45] : [0];
        const pos = place(s);

        return (
          <group
            key={s.id}
            position={[pos[0], pos[1] + (isHovered && !isTaken ? 0.06 : 0), pos[2]]}
            onClick={(e) => {
              e.stopPropagation();
              if (!isTaken && e.delta < 6) onPick(s);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              if (isTaken) return;
              document.body.style.cursor = "pointer";
              setHoveredId(s.id);
              onHover(s);
            }}
            onPointerOut={() => {
              document.body.style.cursor = "auto";
              setHoveredId((prev) => (prev === s.id ? null : prev));
              onHover(null);
            }}
          >
            {/* Cadre lumineux blanc façon survol/sélection (masqué sur le siège en vue subjective) */}
            {!isTaken && (isHovered || isSelected) && focus?.id !== s.id && (
              <SeatFrame width={s.type === "PMR" ? 1.25 : width + 0.36} selected={isSelected} />
            )}

            {s.type === "PMR" ? (
              <>
                <mesh position={[0, 0.04, 0]}>
                  <boxGeometry args={[1.1, 0.06, 1.1]} />
                  <meshStandardMaterial color={seatColor} roughness={0.35} />
                </mesh>
                <mesh position={[0, 0.6, 0.5]}>
                  <boxGeometry args={[1.1, 0.12, 0.08]} />
                  <meshStandardMaterial color={seatColor} roughness={0.35} />
                </mesh>
                {[-0.5, 0.5].map((x) => (
                  <mesh key={x} position={[x, 0.3, 0.5]}>
                    <boxGeometry args={[0.08, 0.6, 0.08]} />
                    <meshStandardMaterial color={seatColor} roughness={0.35} />
                  </mesh>
                ))}
              </>
            ) : (
              <>
                <RoundedBox args={[width, 0.25, 0.75]} radius={0.1} position={[0, 0.35, 0]}>
                  <meshStandardMaterial
                    color={seatColor}
                    roughness={isTaken ? 0.75 : 0.32}
                    metalness={s.type === "VIP" && !isSelected && !isTaken ? 0.2 : 0.06}
                  />
                </RoundedBox>
                {backs.map((x) => (
                  <group key={x} position={[x, 0, 0]}>
                    <RoundedBox args={[0.82, 0.85, 0.24]} radius={0.11} position={[0, 0.75, 0.38]}>
                      <meshStandardMaterial
                        color={seatColor}
                        roughness={isTaken ? 0.75 : 0.32}
                        metalness={s.type === "VIP" && !isSelected && !isTaken ? 0.2 : 0.06}
                      />
                    </RoundedBox>
                    <RoundedBox args={[0.6, 0.25, 0.28]} radius={0.1} position={[0, 1.22, 0.4]}>
                      <meshStandardMaterial
                        color={seatColor}
                        roughness={isTaken ? 0.75 : 0.32}
                        metalness={s.type === "VIP" && !isSelected && !isTaken ? 0.2 : 0.06}
                      />
                    </RoundedBox>
                  </group>
                ))}
                {[-1, 1].map((side) => (
                  <RoundedBox
                    key={side}
                    args={[0.15, 0.5, 0.75]}
                    radius={0.06}
                    position={[side * (width / 2 + 0.08), 0.3, 0.05]}
                  >
                    <meshStandardMaterial color="#120d0c" roughness={0.55} />
                  </RoundedBox>
                ))}
              </>
            )}
          </group>
        );
      })}

      <CameraRig focus={focus?.id ?? ""} seat={focus ? place(focus) : null} />
    </Canvas>
  );
}

/** Cadre blanc net qui encadre le fauteuil survolé ou sélectionné */
function SeatFrame({ width, selected }: { width: number; selected: boolean }) {
  const geo = useMemo(() => {
    const box = new THREE.BoxGeometry(width, 1.48, 1.05);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [width]);

  return (
    <lineSegments geometry={geo} position={[0, 0.76, 0.1]}>
      <lineBasicMaterial color={selected ? "#ffffff" : "#f8fafc"} transparent opacity={selected ? 0.95 : 0.75} />
    </lineSegments>
  );
}

/** Transition fluide de l'éclairage salle allumée <-> projection tamisée */
function LightsRig({ lightsOn }: { lightsOn: boolean }) {
  const ambientRef = useRef<THREE.AmbientLight>(null);
  const dirRef = useRef<THREE.DirectionalLight>(null);
  const screenGlowRef = useRef<THREE.PointLight>(null);
  const dim = useRef(lightsOn ? 1 : 0);

  useFrame(({ clock }, delta) => {
    const target = lightsOn ? 1 : 0;
    dim.current = THREE.MathUtils.lerp(dim.current, target, 1 - Math.exp(-delta * 3.5));
    const t = dim.current;

    if (ambientRef.current) {
      ambientRef.current.intensity = THREE.MathUtils.lerp(0.09, 0.55, t);
    }
    if (dirRef.current) {
      dirRef.current.intensity = THREE.MathUtils.lerp(0.14, 1.45, t);
    }
    if (screenGlowRef.current) {
      // Quand la salle s'éteint, la projection éclaire doucement les rangées
      const pulse = Math.sin(clock.elapsedTime * 1.4) * 8;
      screenGlowRef.current.intensity = THREE.MathUtils.lerp(115 + pulse, 42, t);
    }
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.55} color="#fff2e6" />
      <directionalLight ref={dirRef} position={[3, 13, 8]} intensity={1.45} color="#ffe3cc" />
      <pointLight ref={screenGlowRef} position={[0, 4.4, -4.5]} intensity={42} distance={34} color="#c8dcff" />
    </>
  );
}

/** Murs latéraux + appliques murales triangulaires avec fondu doux */
function Walls({ lightsOn }: { lightsOn: boolean }) {
  const matsRef = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const opacity = useRef(lightsOn ? 0.92 : 0.08);

  const glow = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 256;
    const ctx = c.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "rgba(255, 210, 165, 1)");
    g.addColorStop(0.55, "rgba(255, 155, 95, 0.55)");
    g.addColorStop(1, "rgba(255, 110, 50, 0)");
    ctx.filter = "blur(5px)";
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(64, 8);
    ctx.lineTo(118, 248);
    ctx.lineTo(10, 248);
    ctx.fill();
    return new THREE.CanvasTexture(c);
  }, []);

  useFrame((_, delta) => {
    const target = lightsOn ? 0.92 : 0.08;
    opacity.current = THREE.MathUtils.lerp(opacity.current, target, 1 - Math.exp(-delta * 3.5));
    for (const mat of matsRef.current) {
      if (mat) mat.opacity = opacity.current;
    }
  });

  let idx = 0;
  return (
    <>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh position={[side * 9, 5, 4]} rotation={[0, (-side * Math.PI) / 2, 0]}>
            <planeGeometry args={[26, 14]} />
            <meshStandardMaterial color="#26130d" roughness={0.92} />
          </mesh>
          {Array.from({ length: 10 }, (_, i) => {
            const slot = idx++;
            return (
              <mesh
                key={i}
                position={[side * 8.95, i * 0.3 + (i % 2 ? 4.2 : 3), i * 1.9 - 6]}
                rotation={[0, (-side * Math.PI) / 2, i % 2 ? Math.PI : 0]}
              >
                <planeGeometry args={[1.75, 3.25]} />
                <meshBasicMaterial
                  ref={(el) => {
                    matsRef.current[slot] = el;
                  }}
                  map={glow}
                  transparent
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                  opacity={0.92}
                />
              </mesh>
            );
          })}
        </group>
      ))}
    </>
  );
}

/** Écran incurvé : blanc lumineux lumières allumées -> projection du film lumières éteintes */
function Screen({
  title,
  backdrop,
  lightsOn,
}: {
  title: string;
  backdrop: string | null;
  lightsOn: boolean;
}) {
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const blendRef = useRef(lightsOn ? 0 : 1);

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 440;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = -1;
    t.offset.x = 1;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    imgRef.current = null;
    if (!backdrop) return;
    const image = new Image();
    image.onload = () => {
      imgRef.current = image;
    };
    image.src = `/api/tmdb-image?path=${encodeURIComponent(backdrop)}`;
  }, [backdrop]);

  useFrame(({ clock }, delta) => {
    const target = lightsOn ? 0 : 1; // 0 = pré-séance lumineux, 1 = projection film
    blendRef.current = THREE.MathUtils.lerp(blendRef.current, target, 1 - Math.exp(-delta * 3));
    const p = blendRef.current;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Fond blanc cassé pré-séance qui bascule en salle obscure + film
    const bgLight = Math.round(THREE.MathUtils.lerp(240, 14, p));
    ctx.fillStyle = `rgb(${bgLight}, ${bgLight}, ${Math.min(255, bgLight + 8)})`;
    ctx.fillRect(0, 0, 1024, 440);

    const img = imgRef.current;
    if (img) {
      // Léger effet Ken Burns pendant la projection
      const zoom = 1 + p * 0.045 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 0.35));
      const drawW = 1024 * zoom;
      const drawH = 576 * zoom;
      const dx = (1024 - drawW) / 2;
      const dy = (440 - drawH) / 2;
      ctx.save();
      ctx.globalAlpha = THREE.MathUtils.lerp(0.12, 1, p);
      ctx.drawImage(img, dx, dy, drawW, drawH);
      ctx.restore();
    }

    // Bandeau titre discret en projection
    if (p > 0.08) {
      const grad = ctx.createLinearGradient(0, 290, 0, 440);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, `rgba(0,0,0,${0.72 * p})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 290, 1024, 150);

      ctx.save();
      ctx.globalAlpha = p * 0.92;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.font = "bold 44px sans-serif";
      ctx.fillText(title.toUpperCase(), 512, 396, 920);
      ctx.restore();
    } else if (!img) {
      ctx.fillStyle = "#18181b";
      ctx.textAlign = "center";
      ctx.font = "bold 44px sans-serif";
      ctx.fillText(title.toUpperCase(), 512, 236, 900);
    }

    const map = matRef.current?.map;
    if (map) map.needsUpdate = true;
  });

  return (
    <group>
      {/* Cadre noir cinéma autour de l'écran */}
      <mesh position={[0, 4.4, 9.05]}>
        <cylinderGeometry args={[16.15, 16.15, 6.0, 48, 1, true, Math.PI - 0.44, 0.88]} />
        <meshBasicMaterial color="#050405" side={THREE.BackSide} />
      </mesh>
      <mesh position={[0, 4.4, 9]}>
        <cylinderGeometry args={[16, 16, 5.6, 48, 1, true, Math.PI - 0.42, 0.84]} />
        <meshBasicMaterial ref={matRef} map={texture} side={THREE.BackSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** Caméra orbitale en vue d'ensemble + vol fluide en vue subjective depuis le fauteuil */
function CameraRig({ focus, seat }: { focus: string; seat: [number, number, number] | null }) {
  const element = useThree((s) => s.gl.domElement);
  const angle = useRef({ yaw: 0, pitch: 0.12, zoom: 16.5 });
  const look = useRef(new THREE.Vector3(0, 1.4, 3.2));
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  useEffect(() => {
    angle.current = { yaw: 0, pitch: focus ? 0 : 0.12, zoom: 16.5 };
  }, [focus]);

  useEffect(() => {
    const clamp = THREE.MathUtils.clamp;

    const onDown = (e: PointerEvent) => {
      dragRef.current = { active: true, x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.x;
      const dy = e.clientY - dragRef.current.y;
      dragRef.current.x = e.clientX;
      dragRef.current.y = e.clientY;

      const a = angle.current;
      const maxYaw = focus ? Math.PI : 0.65;
      const minPitch = focus ? -0.55 : -0.25;
      const maxPitch = focus ? 0.65 : 0.52;
      a.yaw = clamp(a.yaw - dx * 0.005, -maxYaw, maxYaw);
      a.pitch = clamp(a.pitch + dy * 0.004, minPitch, maxPitch);
    };
    const onUp = () => {
      dragRef.current.active = false;
    };
    const onWheel = (e: WheelEvent) => {
      if (focus) return;
      angle.current.zoom = clamp(angle.current.zoom + e.deltaY * 0.01, 11, 22);
    };

    element.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    element.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      element.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      element.removeEventListener("wheel", onWheel);
    };
  }, [element, focus]);

  useFrame(({ camera }, delta) => {
    const { yaw, pitch, zoom } = angle.current;
    const goal = new THREE.Vector3();
    const target = new THREE.Vector3(0, 1.3, 3.2);

    if (seat) {
      goal.set(seat[0], seat[1] + 1.55, seat[2] + 0.08);
      const dir = SCREEN.clone().sub(goal).normalize();
      const h = Math.atan2(dir.x, -dir.z) + yaw;
      const v = THREE.MathUtils.clamp(Math.asin(dir.y) + pitch, -0.7, 0.7);
      target
        .set(Math.sin(h) * Math.cos(v), Math.sin(v), -Math.cos(h) * Math.cos(v))
        .multiplyScalar(10)
        .add(goal);
    } else {
      goal.set(Math.sin(yaw) * zoom, 10.5 + pitch * 8, 3.5 + Math.cos(yaw) * zoom);
    }

    const k = 1 - Math.exp(-delta * 3.2);
    camera.position.lerp(goal, k);
    look.current.lerp(target, k);
    camera.lookAt(look.current);
  });

  return null;
}
