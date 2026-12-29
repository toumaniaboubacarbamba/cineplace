"use client";
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { Seat } from "./SeatMap";

type Props = {
  backdrop: string | null;
  title: string; seats: Seat[]; taken: string[]; selected: string[];
  focus: Seat | null; lightsOn: boolean;
  onPick: (s: Seat) => void; onHover: (s: Seat | null) => void;
};

const SCREEN = new THREE.Vector3(0, 4.5, -7);

export default function Hall3D(props: Props) {
  const { title, seats, taken, selected, focus, lightsOn, onPick, onHover, backdrop } = props;
  const rows = [...new Set(seats.map((s) => s.row))];
  // hauteur et profondeur d'un rang ; le dernier est le balcon VIP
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
    <Canvas camera={{ fov: 55, position: [0, 14, 28] }} style={{ touchAction: "none" }}>
      <color attach="background" args={["#050304"]} />
      <ambientLight intensity={lightsOn ? 0.55 : 0.15} />
      <directionalLight position={[3, 12, 6]} intensity={lightsOn ? 1.4 : 0.2} color="#ffe3cc" />
      <pointLight position={[0, 4, -5]} intensity={60} color="#c8d4ff" />

      <Screen title={title} backdrop={backdrop} />
      <Walls lightsOn={lightsOn} />
      <mesh position={[0, 6, 18]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[18, 16]} />
        <meshStandardMaterial color="#2b160f" />
      </mesh>
      <mesh position={[6, 5.5, 17.9]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[2, 3.5]} />
        <meshBasicMaterial color="#3a2a22" />
      </mesh>
      <mesh position={[0, 12, 4]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 30]} />
        <meshStandardMaterial color="#0d0807" />
      </mesh>

      {rows.map((row, i) => {
        const { y, z } = level(i);
        return (
          <group key={row} position={[0, y, z]}>
            <mesh position={[0, -y / 2 - 0.05, 0]}>
              <boxGeometry args={[18, y + 0.1, 1.7]} />
              <meshStandardMaterial color="#170c0d" />
            </mesh>
            {[-6.15, 6.15].map((x) => (
              <mesh key={x} position={[x, 0.02, 0.8]}>
                <boxGeometry args={[0.5, 0.03, 0.06]} />
                <meshBasicMaterial color="#ffd9a8" />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* garde-corps doré du balcon */}
      <group position={[0, level(rows.length - 1).y, level(rows.length - 1).z - 0.85]}>
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[18, 0.08, 0.1]} />
          <meshStandardMaterial color="#d4a84b" metalness={0.6} roughness={0.3} />
        </mesh>
        {Array.from({ length: 19 }, (_, i) => (
          <mesh key={i} position={[i - 9, 0.25, 0]}>
            <boxGeometry args={[0.06, 0.5, 0.06]} />
            <meshStandardMaterial color="#d4a84b" metalness={0.6} roughness={0.3} />
          </mesh>
        ))}
      </group>

      {/* escalier d'accès, à gauche */}
      {Array.from({ length: 5 }, (_, i) => {
        const height = level(rows.length - 2).y + (i + 1) * 0.46;
        return (
          <mesh key={i} position={[-8.45, height / 2, 11.17 + i * 0.24]}>
            <boxGeometry args={[0.9, height, 0.24]} />
            <meshStandardMaterial color="#3a2420" />
          </mesh>
        );
      })}

      {seats.map((s) => {
        const isTaken = taken.includes(s.id);
        const color = isTaken ? "#2a1a17"
          : selected.includes(s.id) ? "#22c55e"
          : { STANDARD: "#b00e1c", VIP: "#b7791f", SOLO: "#0f766e",
              DUO: "#7e22ce", PMR: "#2563eb" }[s.type];
        const leather = <meshStandardMaterial color={color} roughness={0.35} />;
        const width = s.type === "DUO" ? 1.8 : 0.82;
        const backs = s.type === "DUO" ? [-0.45, 0.45] : [0];

        return (
          <group key={s.id} position={place(s)}
            onClick={(e) => {
              e.stopPropagation();
              if (!isTaken && e.delta < 5) onPick(s);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              if (isTaken) return;
              document.body.style.cursor = "pointer";
              onHover(s);
            }}
            onPointerOut={() => {
              document.body.style.cursor = "auto";
              onHover(null);
            }}>
            {s.type === "PMR" ? (
              <>
                {/* emplacement libre au sol, avec un repère bleu */}
                <mesh position={[0, 0.04, 0]}>
                  <boxGeometry args={[1.1, 0.06, 1.1]} />
                  {leather}
                </mesh>
                <mesh position={[0, 0.6, 0.5]}>
                  <boxGeometry args={[1.1, 0.12, 0.08]} />
                  {leather}
                </mesh>
                {[-0.5, 0.5].map((x) => (
                  <mesh key={x} position={[x, 0.3, 0.5]}>
                    <boxGeometry args={[0.08, 0.6, 0.08]} />
                    {leather}
                  </mesh>
                ))}
              </>
            ) : (
              <>
                <RoundedBox args={[width, 0.25, 0.75]} radius={0.1} position={[0, 0.35, 0]}>{leather}</RoundedBox>
                {backs.map((x) => (
                  <group key={x} position={[x, 0, 0]}>
                    <RoundedBox args={[0.82, 0.85, 0.24]} radius={0.11} position={[0, 0.75, 0.38]}>{leather}</RoundedBox>
                    <RoundedBox args={[0.6, 0.25, 0.28]} radius={0.1} position={[0, 1.22, 0.4]}>{leather}</RoundedBox>
                  </group>
                ))}
                {[-1, 1].map((side) => (
                  <RoundedBox key={side} args={[0.16, 0.5, 0.75]} radius={0.06}
                    position={[side * (width / 2 + 0.09), 0.3, 0.05]}>
                    <meshStandardMaterial color="#14100f" roughness={0.5} />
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

function Walls({ lightsOn }: { lightsOn: boolean }) {
  const glow = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 256;
    const ctx = c.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "rgba(255,200,150,1)");
    g.addColorStop(1, "rgba(255,120,60,0)");
    ctx.filter = "blur(5px)";
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(64, 8); ctx.lineTo(116, 246); ctx.lineTo(12, 246);
    ctx.fill();
    return new THREE.CanvasTexture(c);
  }, []);

  return [-1, 1].map((side) => (
    <group key={side}>
      <mesh position={[side * 9, 5, 4]} rotation={[0, -side * Math.PI / 2, 0]}>
        <planeGeometry args={[26, 14]} />
        <meshStandardMaterial color="#2b160f" />
      </mesh>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i} position={[side * 8.95, i * 0.3 + (i % 2 ? 4.2 : 3), i * 1.9 - 6]}
          rotation={[0, -side * Math.PI / 2, i % 2 ? Math.PI : 0]}>
          <planeGeometry args={[1.7, 3.2]} />
          <meshBasicMaterial map={glow} transparent depthWrite={false}
            blending={THREE.AdditiveBlending} opacity={lightsOn ? 0.9 : 0.12} />
        </mesh>
      ))}
    </group>
  ));
}

function Screen({ title, backdrop }: { title: string; backdrop: string | null }) {
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 440;
    const ctx = c.getContext("2d")!;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = -1; // l'écran est vu de l'intérieur du cylindre

    const draw = (image?: HTMLImageElement) => {
      ctx.fillStyle = "#14182b";
      ctx.fillRect(0, 0, 1024, 440);
      if (image) ctx.drawImage(image, 0, -68, 1024, 576);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.fillRect(0, 300, 1024, 140);
      ctx.fillStyle = "white";
      ctx.textAlign = "center";
      ctx.font = "bold 64px sans-serif";
      ctx.fillText(title.toUpperCase(), 512, 390, 940);
      t.needsUpdate = true;
    };

    draw();
    if (backdrop) {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.onload = () => draw(image);
      image.src = `https://image.tmdb.org/t/p/w780${backdrop}`;
    }
    return t;
  }, [title, backdrop]);

  return (
    <mesh position={[0, 4.5, 9]}>
      <cylinderGeometry args={[16, 16, 5.6, 48, 1, true, Math.PI - 0.42, 0.84]} />
      <meshBasicMaterial map={texture} side={THREE.BackSide} toneMapped={false} />
    </mesh>
  );
}


function CameraRig({ focus, seat }: { focus: string; seat: [number, number, number] | null }) {
  const element = useThree((s) => s.gl.domElement);
  const angle = useRef({ yaw: 0, pitch: 0 });
  const look = useRef(new THREE.Vector3(0, 1, 3));

  useEffect(() => {
    angle.current = { yaw: 0, pitch: 0 };
  }, [focus]);

  useEffect(() => {
    const clamp = THREE.MathUtils.clamp;
    const drag = (e: PointerEvent) => {
      if (!e.buttons) return;
      const a = angle.current;
      const max = focus ? Infinity : 0.55;
      const tilt = focus ? 0.9 : 0.5;
      a.yaw = clamp(a.yaw - e.movementX * 0.005, -max, max);
      a.pitch = clamp(a.pitch + e.movementY * 0.004, -tilt, tilt);
    };
    element.addEventListener("pointermove", drag);
    return () => element.removeEventListener("pointermove", drag);
  }, [element, focus]);

  useFrame(({ camera }, delta) => {
    const { yaw, pitch } = angle.current;
    const goal = new THREE.Vector3();
    const target = new THREE.Vector3(0, 1, 3);

    if (seat) {
      goal.set(seat[0], seat[1] + 1.6, seat[2] + 0.1);
      const dir = SCREEN.clone().sub(goal).normalize();
      const h = Math.atan2(dir.x, -dir.z) + yaw;
      const v = Math.asin(dir.y) + pitch;
      target.set(Math.sin(h) * Math.cos(v), Math.sin(v), -Math.cos(h) * Math.cos(v))
        .multiplyScalar(10).add(goal);
    } else {
      goal.set(Math.sin(yaw) * 14, 10 + pitch * 8, 3 + Math.cos(yaw) * 14);
    }

    const k = 1 - Math.exp(-delta * 2.5); // mouvement fluide
    camera.position.lerp(goal, k);
    look.current.lerp(target, k);
    camera.lookAt(look.current);
  });

  return null;
}