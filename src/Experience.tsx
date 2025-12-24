// 复制这一整段放进 Experience.tsx
import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Environment, Float, Html } from '@react-three/drei'; // 补充了 Html
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { generateParticles } from './utils';

// 常量定义
const PARTICLE_COUNT = 3000;

const Particles = ({ isTreeMode }: { isTreeMode: boolean }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const particles = useMemo(() => generateParticles(PARTICLE_COUNT), []);

  useEffect(() => {
    if (!meshRef.current) return;
    particles.forEach((p, i) => {
      const color = new THREE.Color(p.color);
      meshRef.current!.setColorAt(i, color);
    });
    meshRef.current.instanceColor!.needsUpdate = true;
  }, [particles]);

  const currentPositions = useMemo(() => {
    const arr = new Float32Array(PARTICLE_COUNT * 3);
    particles.forEach((p, i) => {
      arr[i * 3] = p.scatterPosition.x;
      arr[i * 3 + 1] = p.scatterPosition.y;
      arr[i * 3 + 2] = p.scatterPosition.z;
    });
    return arr;
  }, [particles]);

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    particles.forEach((particle, i) => {
      const target = isTreeMode ? particle.treePosition : particle.scatterPosition;
      
      const x = THREE.MathUtils.damp(currentPositions[i*3], target.x, 4, delta);
      currentPositions[i*3] = x;
      const y = THREE.MathUtils.damp(currentPositions[i*3+1], target.y, 4, delta);
      currentPositions[i*3+1] = y;
      const z = THREE.MathUtils.damp(currentPositions[i*3+2], target.z, 4, delta);
      currentPositions[i*3+2] = z;

      const hoverY = isTreeMode ? Math.sin(state.clock.elapsedTime + i) * 0.1 : 0;

      dummy.position.set(x, y + hoverY, z);
      
      if (isTreeMode) {
        dummy.lookAt(0, y, 0); 
      } else {
        dummy.rotation.set(i, i, i); 
      }
      
      dummy.scale.setScalar(particle.scale);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });

    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, PARTICLE_COUNT]}>
      <tetrahedronGeometry args={[1, 0]} />
      <meshStandardMaterial 
        toneMapped={false}
        metalness={0.8}
        roughness={0.2}
        emissive="#000000"
      />
    </instancedMesh>
  );
};

const HtmlOverlay = ({ mode, toggle }: any) => {
  return (
    <div style={{
      position: 'absolute', bottom: 50, left: '50%', transform: 'translateX(-50%)',
      zIndex: 10, textAlign: 'center', pointerEvents: 'none', width: '100%'
    }}>
      <h1 style={{ 
        color: '#F7E7CE', fontFamily: 'serif', letterSpacing: '4px', 
        fontSize: '2rem', textShadow: '0 0 20px #FFD700', marginBottom: '20px', margin: 0
      }}>
        {mode === 'TREE_SHAPE' ? 'CHRISTMAS NIGHT' : 'STARDUST'}
      </h1>
      
      <button 
        onClick={toggle}
        style={{
          marginTop: '20px',
          pointerEvents: 'auto',
          background: 'rgba(255, 215, 0, 0.1)',
          border: '1px solid #FFD700',
          color: '#FFD700',
          padding: '12px 30px',
          borderRadius: '30px',
          cursor: 'pointer',
          backdropFilter: 'blur(5px)',
          transition: 'all 0.3s ease',
          fontFamily: 'sans-serif',
          textTransform: 'uppercase',
          letterSpacing: '2px'
        }}
      >
        {mode === 'TREE_SHAPE' ? 'Scatter' : 'Assemble'}
      </button>
    </div>
  );
}

// 导出这个 Scene 组件
export default function Scene() {
  const [mode, setMode] = useState<'SCATTERED' | 'TREE_SHAPE'>('SCATTERED');

  return (
    <>
      <color attach="background" args={['#010a05']} />
      
      <ambientLight intensity={0.2} />
      <spotLight position={[10, 10, 10]} angle={0.15} penumbra={1} intensity={10} color="#ffde9e" />
      <pointLight position={[-10, -5, -10]} intensity={5} color="#4ade80" />
      
      <Environment preset="city" />

      <Float speed={2} rotationIntensity={0.2} floatIntensity={0.5}>
         <Particles isTreeMode={mode === 'TREE_SHAPE'} />
      </Float>

      <EffectComposer disableNormalPass>
        <Bloom 
            luminanceThreshold={0.5}
            mipmapBlur
            intensity={1.5}
            radius={0.6}
        />
        <Vignette eskil={false} offset={0.1} darkness={1.1} />
      </EffectComposer>

      <OrbitControls 
        autoRotate={mode === 'TREE_SHAPE'}
        autoRotateSpeed={0.5}
        enablePan={false}
      />

      <Html fullscreen style={{ pointerEvents: 'none' }}>
        <HtmlOverlay mode={mode} toggle={() => setMode(m => m === 'TREE_SHAPE' ? 'SCATTERED' : 'TREE_SHAPE')} />
      </Html>
    </>
  );
};