import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  OrbitControls,
  Float,
  Html,
  Environment,
  Points,
  PointMaterial,
} from '@react-three/drei';
import {
  EffectComposer,
  Bloom,
  Vignette,
  Noise,
} from '@react-three/postprocessing';
import * as THREE from 'three';
import { generateParticles } from './utils';

// 定义三种模式
type Mode = 'SCATTERED' | 'TREE_SHAPE' | 'TEXT_SHAPE';

const PARTICLE_COUNT = 5500;

// --- 星星形状 ---
const createStarShape = () => {
  const shape = new THREE.Shape();
  const outerRadius = 0.9;
  const innerRadius = 0.5;
  const points = 5;
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerRadius : innerRadius;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
};

// --- 顶部的星星 ---
const TopStar = ({ mode }: { mode: Mode }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const starShape = useMemo(() => createStarShape(), []);
  const extrudeSettings = useMemo(
    () => ({
      depth: 0.3,
      bevelEnabled: true,
      bevelThickness: 0.1,
      bevelSize: 0.08,
      bevelSegments: 5,
    }),
    []
  );

  // 动画：只在 TREE_SHAPE 模式下显示并呼吸
  useFrame((state) => {
    if (!meshRef.current) return;
    meshRef.current.rotation.y = state.clock.elapsedTime * 0.3;

    // 如果不是树模式，缩小至 0
    const isVisible = mode === 'TREE_SHAPE';
    const pulse = Math.sin(state.clock.elapsedTime * 2) * 0.1 + 1.1;
    const targetScale = isVisible ? pulse : 0;

    meshRef.current.scale.lerp(
      new THREE.Vector3(targetScale, targetScale, targetScale),
      0.1
    );
  });

  return (
    <mesh ref={meshRef} position={[0, 7.3, 0]}>
      <extrudeGeometry args={[starShape, extrudeSettings]} />
      <meshStandardMaterial
        color="#FFD700"
        emissive="#FFD700"
        emissiveIntensity={2}
        metalness={1}
        roughness={0.3}
        toneMapped={false}
      />
    </mesh>
  );
};

// --- 光环 ---
const HolyAura = ({ mode }: { mode: Mode }) => {
  const pointsRef = useRef<THREE.Points>(null);
  const auraParticles = useMemo(() => {
    const positions = new Float32Array(300 * 3);
    for (let i = 0; i < 300; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const radius = 5 + Math.random() * 7;
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 2] = radius * Math.cos(phi);
    }
    return positions;
  }, []);

  useFrame((state) => {
    if (!pointsRef.current) return;
    // 显隐过渡逻辑
    const isVisible = mode === 'TREE_SHAPE';
    pointsRef.current.visible =
      isVisible ||
      (pointsRef.current.material as THREE.PointsMaterial).opacity > 0.01;

    const material = pointsRef.current.material as THREE.PointsMaterial;
    // 目标透明度
    const targetOpacity = isVisible
      ? Math.sin(state.clock.elapsedTime * 1.5) * 0.3 + 0.5
      : 0;
    material.opacity = THREE.MathUtils.lerp(
      material.opacity,
      targetOpacity,
      0.05
    );
  });

  return (
    <Points ref={pointsRef} positions={auraParticles} stride={3}>
      <PointMaterial
        transparent
        opacity={0} // 初始透明度
        color="#ffecb3"
        emissive="#FFD700"
        emissiveIntensity={2}
        size={0.15}
        sizeAttenuation={true}
        depthWrite={false}
        toneMapped={false}
      />
    </Points>
  );
};

// --- 粒子核心 ---
const Particles = ({ mode }: { mode: Mode }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(() => generateParticles(PARTICLE_COUNT), []);

  const currentPositions = useMemo(() => {
    const arr = new Float32Array(particles.length * 3);
    particles.forEach((p, i) => {
      // 初始位置设为散落状态，避免一开始就突然跳跃
      arr[i * 3] = p.scatterPosition.x;
      arr[i * 3 + 1] = p.scatterPosition.y;
      arr[i * 3 + 2] = p.scatterPosition.z;
    });
    return arr;
  }, [particles]);

  useEffect(() => {
    if (meshRef.current) {
      particles.forEach((p, i) =>
        meshRef.current!.setColorAt(i, new THREE.Color(p.color))
      );
      meshRef.current.instanceColor!.needsUpdate = true;
    }
  }, [particles]);

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    particles.forEach((particle, i) => {
      // --- 核心状态机逻辑 ---
      let target = particle.scatterPosition; // 默认散落
      if (mode === 'TREE_SHAPE') target = particle.treePosition;
      if (mode === 'TEXT_SHAPE') target = particle.textPosition; // 新增文字状态

      const t = 1.0 - Math.pow(0.001, delta);

      currentPositions[i * 3] = THREE.MathUtils.lerp(
        currentPositions[i * 3],
        target.x,
        t
      );
      currentPositions[i * 3 + 1] = THREE.MathUtils.lerp(
        currentPositions[i * 3 + 1],
        target.y,
        t
      );
      currentPositions[i * 3 + 2] = THREE.MathUtils.lerp(
        currentPositions[i * 3 + 2],
        target.z,
        t
      );

      const x = currentPositions[i * 3];
      const y = currentPositions[i * 3 + 1];
      const z = currentPositions[i * 3 + 2];

      // 悬浮/呼吸效果：文字模式下稍微静止一点，树模式下呼吸
      const hoverIntensity = mode === 'TREE_SHAPE' ? 0.05 : 0.02;
      const hover =
        Math.sin(state.clock.elapsedTime * 2 + i * 0.1) * hoverIntensity;

      dummy.position.set(x, y + hover, z);

      // 旋转逻辑
      if (mode === 'TREE_SHAPE') {
        dummy.lookAt(0, y, 0);
        dummy.rotateZ(i);
      } else {
        // 文字和散落模式下，缓慢自转
        dummy.rotation.set(i + state.clock.elapsedTime * 0.2, i, i);
      }

      // 闪烁逻辑
      let scale = particle.scale;
      // 文字模式下，金色粒子稍微放大一点，让字更亮
      if (mode === 'TEXT_SHAPE' && particle.isSparkle) scale *= 1.5;

      if (mode !== 'SCATTERED' && particle.isSparkle) {
        scale *= Math.sin(state.clock.elapsedTime * 5 + i) * 0.3 + 1.2;
      }

      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, particles.length]}
    >
      <tetrahedronGeometry args={[1, 0]} />
      <meshStandardMaterial
        toneMapped={false}
        color="#ffffff"
        metalness={0.6}
        roughness={0.4}
        emissive="#FFD700"
        emissiveIntensity={0.15}
      />
    </instancedMesh>
  );
};

// --- 主场景 ---
const MainScene = ({ mode }: { mode: Mode }) => {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    // 只有在树形态下，整体组才会自转；文字形态下我们需要正对文字
    if (groupRef.current) {
      const targetRotationY =
        mode === 'TREE_SHAPE' ? groupRef.current.rotation.y + delta * 0.2 : 0;
      // 如果不是树形态，平滑回正到 0 度，确保文字是正的
      if (mode !== 'TREE_SHAPE') {
        // 简单的角度 lerp
        groupRef.current.rotation.y = THREE.MathUtils.lerp(
          groupRef.current.rotation.y,
          0,
          delta * 2
        );
      } else {
        groupRef.current.rotation.y += delta * 0.2;
      }
    }
  });

  return (
    <>
      <HolyAura mode={mode} />
      <group ref={groupRef}>
        <Float speed={1.5} rotationIntensity={0.1} floatIntensity={0.2}>
          <TopStar mode={mode} />
          <Particles mode={mode} />
        </Float>
      </group>
    </>
  );
};

// --- UI 控制层 ---
const HtmlOverlay = ({
  mode,
  onNextMode,
}: {
  mode: Mode;
  onNextMode: () => void;
}) => {
  // 根据状态决定标题和按钮文字
  let title = 'STARDUST';
  let btnText = 'Make a Wish'; // 默认散落状态下的按钮

  if (mode === 'TREE_SHAPE') {
    title = 'HOLY NIGHT';
    btnText = 'Disperse';
  } else if (mode === 'TEXT_SHAPE') {
    title = 'BEST WISHES';
    btnText = 'Assemble Gift';
  }

  return (
    <div
      style={{
        position: 'absolute',
        bottom: '8%',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 10,
        textAlign: 'center',
        width: '100%',
        pointerEvents: 'none',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '1.5rem',
      }}
    >
      <h1
        style={{
          color: '#F7E7CE',
          fontFamily: '"Times New Roman", serif',
          fontSize: '2.5rem',
          margin: 0,
          letterSpacing: '0.2em',
          textShadow: '0 0 30px rgba(255, 215, 0, 0.8)',
          transition: 'opacity 0.5s ease',
          opacity: 1,
        }}
      >
        {title}
      </h1>
      <button
        onClick={onNextMode}
        style={{
          pointerEvents: 'auto',
          background:
            'linear-gradient(45deg, rgba(212, 36, 38, 0.5), rgba(0,0,0,0.8))',
          border: '1px solid rgba(255, 215, 0, 0.6)',
          color: '#FFD700',
          padding: '12px 40px',
          borderRadius: '50px',
          cursor: 'pointer',
          fontSize: '0.9rem',
          textTransform: 'uppercase',
          letterSpacing: '2px',
          backdropFilter: 'blur(10px)',
          transition: 'all 0.3s ease',
          outline: 'none',
          boxShadow: '0 0 20px rgba(212, 36, 38, 0.3)',
        }}
      >
        {btnText}
      </button>
    </div>
  );
};

export default function App() {
  const [mode, setMode] = useState<Mode>('SCATTERED');

  // 状态循环逻辑：Tree -> Scattered -> Text -> Tree
  const handleNextMode = () => {
    setMode((prev) => {
      if (prev === 'TREE_SHAPE') return 'SCATTERED';
      if (prev === 'SCATTERED') return 'TEXT_SHAPE';
      return 'TREE_SHAPE'; // TEXT -> TREE
    });
  };

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#000502' }}>
      <Canvas camera={{ position: [0, 0, 26], fov: 35 }} dpr={[1, 2]}>
        <color attach="background" args={['#000502']} />
        <fog attach="fog" args={['#000502', 20, 60]} />

        <ambientLight intensity={0.2} />
        <spotLight
          position={[15, 20, 15]}
          angle={0.25}
          penumbra={1}
          intensity={25}
          color="#ffecba"
          castShadow
        />
        <pointLight position={[-10, -5, -15]} intensity={5} color="#cceeff" />
        <pointLight position={[0, -15, 5]} intensity={3} color="#ff8c00" />

        <Environment preset="park" blur={1} />

        <MainScene mode={mode} />

        <OrbitControls
          autoRotate={false}
          enablePan={false}
          enableZoom={true}
          maxDistance={50}
          minDistance={15}
          minPolarAngle={Math.PI / 3}
          maxPolarAngle={Math.PI / 1.5}
        />

        <EffectComposer disableNormalPass>
          <Bloom
            luminanceThreshold={0.75}
            mipmapBlur
            intensity={2.5}
            radius={0.6}
          />
          <Vignette eskil={false} offset={0.1} darkness={1.2} />
          <Noise opacity={0.02} />
        </EffectComposer>

        <Html fullscreen style={{ pointerEvents: 'none' }}>
          <HtmlOverlay mode={mode} onNextMode={handleNextMode} />
        </Html>
      </Canvas>
    </div>
  );
}
