// CinemaStageCanvas.tsx — Bruno Simon inspired Three.js cinema stage
'use client';

import { useRef, useEffect, useState, Suspense } from 'react';
import { Canvas, useFrame, useThree, useLoader } from '@react-three/fiber';
import { Html, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// ============================================================================
// SHADERS
// ============================================================================
const vertexShader = `
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  void main() {
    vUv = uv;
    vNormal = normalize(normalMatrix * normal);
    vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = `
  uniform vec3 uGoldColor;
  uniform float uTime;
  uniform vec3 uCameraPos;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;

  float spotlight(vec3 pos, vec3 lightPos, vec3 lightDir, float angle, float falloff) {
    vec3 toPos = normalize(pos - lightPos);
    float cosAngle = dot(toPos, normalize(lightDir));
    if (cosAngle < cos(angle)) return 0.0;
    float dist = length(pos - lightPos);
    float attenuation = 1.0 / (1.0 + falloff * dist * dist);
    return smoothstep(cos(angle), 1.0, cosAngle) * attenuation;
  }

  float dust(vec3 pos, float time) {
    vec3 p = pos * 0.5 + time * 0.02;
    float n = sin(p.x * 10.0 + sin(p.y * 10.0 + time) + sin(p.z * 10.0));
    return smoothstep(0.98, 1.0, n) * 0.3;
  }

  void main() {
    vec3 viewDir = normalize(uCameraPos - vWorldPosition);
    float fresnel = pow(1.0 - max(dot(vNormal, viewDir), 0.0), 3.0);

    vec3 color = vec3(0.04, 0.04, 0.045);
    color += uGoldColor * fresnel * 0.15;

    vec3 lightPos1 = vec3(0.0, 8.0, 5.0);
    vec3 lightDir1 = normalize(vec3(0.0, -1.0, -0.5));
    float spot1 = spotlight(vWorldPosition, lightPos1, lightDir1, 0.6, 0.02);
    color += uGoldColor * spot1 * 0.4;

    vec3 lightPos2 = vec3(-6.0, 6.0, -4.0);
    vec3 lightDir2 = normalize(vec3(0.5, -1.0, 0.5));
    float spot2 = spotlight(vWorldPosition, lightPos2, lightDir2, 0.5, 0.03);
    color += uGoldColor * spot2 * 0.3;

    color += uGoldColor * dust(vWorldPosition, uTime);

    float grain = fract(sin(dot(vUv.xy, vec2(12.9898, 78.233))) * 43758.5453) * 0.02;
    color += vec3(grain);

    gl_FragColor = vec4(color, 1.0);
  }
`;

// ============================================================================
// COMPONENTS
// ============================================================================

function ApertureGeometry() {
  const groupRef = useRef<THREE.Group>(null);
  const timeRef = useRef(0);

  useFrame((state, delta) => {
    timeRef.current += delta;
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.15;
      groupRef.current.rotation.x = Math.sin(timeRef.current * 0.5) * 0.1;
    }
  });

  return (
    <group ref={groupRef} position={[0, 3, 0]}>
      <mesh>
        <torusGeometry args={[2.5, 0.08, 16, 100]} />
        <meshPhysicalMaterial
          color="#eab308"
          metalness={0.9}
          roughness={0.2}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>
      <mesh>
        <circleGeometry args={[2.0, 8]} />
        <meshPhysicalMaterial
          color="#1a1a1c"
          metalness={0.1}
          roughness={0.8}
          side={THREE.DoubleSide}
          transparent
          opacity={0.9}
        />
      </mesh>
      <mesh>
        <circleGeometry args={[0.6, 32]} />
        <meshPhysicalMaterial
          color="#0a0a0b"
          metalness={0.0}
          roughness={0.0}
          transmission={0.9}
          thickness={0.5}
          ior={1.5}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

function MediaPlane({ position, image, index }: { position: [number, number, number]; image: string; index: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const texture = useLoader(THREE.TextureLoader, image);
  texture.colorSpace = THREE.SRGBColorSpace;

  useFrame((state, delta) => {
    if (meshRef.current) {
      meshRef.current.position.y = position[1] + Math.sin(state.clock.getElapsedTime() * 0.5 + index) * 0.15;
      meshRef.current.rotation.y = Math.sin(state.clock.getElapsedTime() * 0.3 + index * 2) * 0.05;
    }
  });

  return (
    <mesh
      ref={meshRef}
      position={position}
      scale={[3.5, 2, 1]}
      onPointerOver={() => meshRef.current?.material && (meshRef.current.material as THREE.MeshStandardMaterial).emissive?.set('#eab308')}
      onPointerOut={() => meshRef.current?.material && (meshRef.current.material as THREE.MeshStandardMaterial).emissive?.set('#000000')}
    >
      <planeGeometry args={[1, 1, 10, 10]} />
      <meshStandardMaterial
        map={texture}
        metalness={0.0}
        roughness={0.7}
        transparent
        opacity={0.9}
      />
    </mesh>
  );
}

function SpotlightCone({ position, rotation, scale = 1 }: { position: [number, number, number]; rotation: [number, number, number]; scale?: number }) {
  const meshRef = useRef<THREE.Mesh>(null);
  const { clock } = useThree();

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.material.opacity = 0.03 + Math.sin(clock.getElapsedTime() * 2) * 0.01;
    }
  });

  return (
    <mesh ref={meshRef} position={position} rotation={rotation} scale={scale}>
      <coneGeometry args={[0.5, 15, 32, 1, true]} />
      <meshBasicMaterial
        color="#eab308"
        transparent
        opacity={0.04}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

function DustMotes({ count = 200 }: { count?: number }) {
  const pointsRef = useRef<THREE.Points>(null);
  const { clock } = useThree();

  useEffect(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const radius = 10 + Math.random() * 15;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) - 2;
      positions[i * 3 + 2] = radius * Math.cos(phi);
      sizes[i] = 0.5 + Math.random() * 1.5;
      alphas[i] = 0.1 + Math.random() * 0.3;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));

    const material = new THREE.PointsMaterial({
      color: '#eab308',
      size: 1,
      transparent: true,
      opacity: 1,
      vertexColors: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    if (pointsRef.current) {
      pointsRef.current.geometry = geometry;
      pointsRef.current.material = material;
    }
  }, []);

  useFrame(() => {
    if (pointsRef.current) {
      pointsRef.current.rotation.y += 0.0001;
      const positions = pointsRef.current.geometry.attributes.position.array;
      for (let i = 0; i < count; i++) {
        positions[i * 3 + 1] += Math.sin(clock.getElapsedTime() + i) * 0.0005;
      }
      pointsRef.current.geometry.attributes.position.needsUpdate = true;
    }
  });

  return <points ref={pointsRef} />;
}

const CAMERA_SPLINE_POINTS = [
  new THREE.Vector3(0, 1.5, 8),
  new THREE.Vector3(-4, 3, 4),
  new THREE.Vector3(-6, 4, -2),
  new THREE.Vector3(0, 5, -8),
  new THREE.Vector3(6, 3, -4),
  new THREE.Vector3(4, 2, 2),
  new THREE.Vector3(0, 1.5, 8),
];

function CameraDolly() {
  const { camera } = useThree();
  const splineRef = useRef<THREE.CatmullRomCurve3>(new THREE.CatmullRomCurve3(CAMERA_SPLINE_POINTS, true, 'centripetal', 0.1));
  const progressRef = useRef(0);

  useFrame(() => {
    const point = splineRef.current.getPoint(progressRef.current);
    camera.position.lerp(point, 0.1);
    camera.lookAt(0, 1, 0);
  });

  (window as any).__cameraDolly = { setProgress: (p: number) => { progressRef.current = p; } };

  return null;
}

function StageFloor() {
  const meshRef = useRef<THREE.Mesh>(null);
  const { clock } = useThree();

  useEffect(() => {
    if (meshRef.current) {
      const material = meshRef.current.material as THREE.ShaderMaterial;
      material.uniforms.uGoldColor.value = new THREE.Color('#eab308');
    }
  }, []);

  useFrame(() => {
    if (meshRef.current) {
      const material = meshRef.current.material as THREE.ShaderMaterial;
      material.uniforms.uTime.value = clock.getElapsedTime();
      material.uniforms.uCameraPos.value.setFromMatrixPosition(new THREE.Matrix4().copy(meshRef.current.matrixWorld).invert());
    }
  });

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]} receiveShadow>
      <planeGeometry args={[100, 100, 50, 50]} />
      <shaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={{
          uGoldColor: { value: new THREE.Color('#eab308') },
          uTime: { value: 0 },
          uCameraPos: { value: new THREE.Vector3(0, 1.5, 8) },
        }}
        transparent
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// ============================================================================
// MAIN CANVAS
// ============================================================================

interface CinemaStageCanvasProps {
  featuredImages: string[];
  ambientVideoSrc?: string;
}

function CinemaStageCanvasInner({ featuredImages, ambientVideoSrc }: CinemaStageCanvasProps) {
  return (
    <>
      <fog color="#0a0a0b" near={20} far={80} />

      <StageFloor />

      <ApertureGeometry />

      {featuredImages.map((img, i) => (
        <MediaPlane
          key={i}
          position={[
            Math.sin((i / featuredImages.length) * Math.PI * 2) * 5,
            1.5 + (i % 3) * 1.5,
            Math.cos((i / featuredImages.length) * Math.PI * 2) * 5 - 2
          ]}
          image={img}
          index={i}
        />
      ))}

      <SpotlightCone position={[0, 8, 5]} rotation={[-Math.PI / 2, 0, 0]} scale={[1, 1, 1]} />
      <SpotlightCone position={[-6, 6, -4]} rotation={[-Math.PI / 3, 0, 0]} scale={[0.8, 1, 0.8]} />
      <SpotlightCone position={[6, 5, -3]} rotation={[-Math.PI / 2.5, 0, 0]} scale={[0.7, 1, 0.7]} />

      <DustMotes count={150} />

      <CameraDolly />

      <ambientLight color="#1a1a1a" intensity={0.3} />
      <directionalLight color="#eab308" position={[0, 10, 5]} intensity={0.5} />
      <pointLight color="#eab308" position={[-5, 5, -5]} intensity={0.3} decay={2} />
      <pointLight color="#eab308" position={[5, 4, -3]} intensity={0.2} decay={2} />
    </>
  );
}

export function CinemaStageCanvas({ featuredImages, ambientVideoSrc }: CinemaStageCanvasProps) {
  const [gpuTier, setGpuTier] = useState<'high' | 'low'>('high');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      setGpuTier('low');
      return;
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : '';
    const isLow = /intel|hd graphics|iris|mali|adreno|powervr|videocore|llvmpipe|swiftshader/i.test(renderer);
    const isMobile = /Mobi|Android/i.test(navigator.userAgent);
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setGpuTier((isLow || (isMobile && (navigator.hardwareConcurrency || 4) <= 4) || prefersReduced) ? 'low' : 'high');
  }, []);

  if (gpuTier === 'low') {
    return <CinemaStageFallback ambientVideoSrc={ambientVideoSrc} />;
  }

  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: '#cinema-stage-canvas',
      start: 'top top',
      end: 'bottom top',
      scrub: 1,
      onUpdate: (self) => {
        (window as any).__cameraDolly?.setProgress?.(self.progress * 0.8);
      },
    });
    return () => trigger.kill();
  }, []);

  return (
    <div id="cinema-stage-canvas" className="fixed inset-0 -z-10" style={{ touchAction: 'none' }}>
      <Canvas
        ref={canvasRef}
        gl={{ antialias: true, alpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance' }}
        camera={{ position: [0, 1.5, 8], fov: 50, near: 0.1, far: 100 }}
        dpr={[1, 1.75]}
        style={{ width: '100%', height: '100%', touchAction: 'none' }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x0a0a0b, 1);
          gl.physicallyCorrectLights = true;
          gl.outputColorSpace = THREE.SRGBColorSpace;
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.0;
        }}
      >
        <Suspense fallback={null}>
          <CinemaStageCanvasInner featuredImages={featuredImages} ambientVideoSrc={ambientVideoSrc} />
        </Suspense>
      </Canvas>
    </div>
  );
}

function CinemaStageFallback({ ambientVideoSrc }: { ambientVideoSrc?: string }) {
  return (
    <div className="relative w-full h-full bg-bg overflow-hidden">
      {ambientVideoSrc && (
        <div className="absolute inset-0 -z-10">
          <video
            autoPlay
            muted
            loop
            playsInline
            poster="/assets/posters/showreel.jpg"
            className="w-full h-full object-cover opacity-30"
            aria-hidden="true"
          >
            <source src={ambientVideoSrc} type="video/webm" />
            <source src={ambientVideoSrc.replace('.webm', '.mp4')} type="video/mp4" />
          </video>
        </div>
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-gold/10 via-transparent to-transparent" />
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full border border-gold/20 animate-float"
            style={{
              width: `${40 + i * 20}px`,
              height: `${40 + i * 20}px`,
              top: `${10 + i * 10}%`,
              left: `${5 + (i * 12) % 90}%`,
              animationDelay: `${i * 0.5}s`,
              animationDuration: `${15 + i * 3}s`,
            }}
          />
        ))}
      </div>
      <div className="film-grain" aria-hidden="true" />
    </div>
  );
}

// Helper for shaderMaterial
function shaderMaterial(props: any) {
  return props.children;
}