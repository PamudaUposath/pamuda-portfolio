import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { applyMood } from './atmosphere';
import { live } from './dayNight';
import { OCCLUDER_LAYER } from './StaticBatch';
import { offscreenScenes } from './Warmup';
import { useQuality } from '../../hooks/useQuality';

const SEA_RADIUS = 430;
const MAX_STEPS = 72;

const entryHeight = (r: number) => 1.1 + THREE.MathUtils.smoothstep(r, 60, 230) * 13;

/** A shallow bowl that always sits just above the cloud tops. Rays enter the clouds through it. */
function createEntrySurface() {
  const geometry = new THREE.RingGeometry(0.01, SEA_RADIUS, 64, 40);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const r = Math.hypot(position.getX(i), position.getZ(i));
    position.setY(i, entryHeight(r));
  }
  return geometry;
}

/** Used while the camera itself is inside the clouds: rays then start right at the lens. */
const LENS_RADIUS = 0.5;

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vView;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec4 view = viewMatrix * world;
    vWorld = world.xyz;
    vView = view.xyz;
    gl_Position = projectionMatrix * view;
  }
`;

const sceneDistance = /* glsl */ `
  #include <packing>
  uniform sampler2D rockDepth;
  uniform float cameraNear;
  uniform float cameraFar;
  // View-space depth of the rock at this screen position
  float rockViewDepth(vec2 uv) {
    return -perspectiveDepthToViewZ(texture2D(rockDepth, uv).x, cameraNear, cameraFar);
  }
`;

const marchShader = /* glsl */ `
  precision highp sampler3D;
  uniform sampler3D noise;
  uniform vec2 resolution;
  uniform float time;
  uniform vec3 cloudLit;
  uniform vec3 cloudShade;
  uniform vec3 horizonCool;
  uniform vec3 horizonWarm;
  uniform vec3 sun;
  uniform vec3 sunDirection;
  uniform float sunScatter;
  uniform float haze;
  uniform int steps;
  varying vec3 vWorld;
  varying vec3 vView;
  ${sceneDistance}

  const vec3 LIGHT = vec3(-0.6, 0.6, 0.53);

  // Height of the cloud surface before billowing: long swells, rising into banks far away
  float swell(vec2 p) {
    float n = textureLod(noise, vec3(p / 118.0 + time * 0.0016, 0.37), 0.0).r;
    float far = smoothstep(60.0, 230.0, length(p));
    return -2.5 + (n - 0.45) * mix(5.0, 13.0, far) + far * 6.0;
  }

  // Roughly the depth below the billowing surface, in world units. Positive inside the cloud.
  float cloud(vec3 p, float base, float lod) {
    vec3 q = p + vec3(time * 0.22, -time * 0.05, time * 0.12);
    float billow = textureLod(noise, q / vec3(39.0, 31.0, 39.0), lod).r;
    float puff = textureLod(noise, q.zxy / 14.0 + 0.31, lod).r;
    // Flatten the tallest puffs before they reach the entry surface or the island lawns
    float ceiling = 1.1 + smoothstep(60.0, 230.0, length(p.xz)) * 13.0;
    return base + (billow - 0.45) * 8.5 + (puff - 0.45) * 4.0 - p.y - smoothstep(ceiling - 3.2, ceiling, p.y) * 4.0;
  }

  void main() {
    vec3 ray = normalize(vWorld - cameraPosition);
    float t = distance(vWorld, cameraPosition);
    float forward = -vView.z / t;
    float rock = rockViewDepth(gl_FragCoord.xy / resolution) / forward;

    // Interleaved gradient noise trades banding for fine grain
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

    vec3 color = vec3(0.0);
    float through = 1.0;
    float hit = 0.0;
    t += jitter * 0.5 * (1.0 + t * 0.012);

    // Fewer steps reach just as far by being longer
    float stride = 72.0 / float(steps);
    for (int i = 0; i < 72; i++) {
      if (i >= steps || through < 0.02 || t > rock || t > 520.0) break;
      vec3 p = cameraPosition + ray * t;
      float lod = clamp(log2(t / 45.0), 0.0, 3.0);
      float base = swell(p.xz);
      float d = cloud(p, base, lod);
      float grain = 0.36 * stride * (1.0 + t * 0.014);

      // Small curls, only where they can be seen
      if (d > -1.0 && t < 90.0) d += (textureLod(noise, (p + vec3(time * 0.3, 0.0, time * 0.15)) / 5.0, lod).r - 0.45) * 3.4 * (1.0 - t / 90.0);

      if (d > 0.0) {
        // Fade out in front of rock instead of cutting into it
        float soft = clamp((rock - t) / 1.6, 0.0, 1.0);
        float a = 1.0 - exp(-min(d, 2.0) * 1.7 * soft * grain);

        // How quickly the cloud thins out towards the light tells how exposed this point is
        float exposed = (d - cloud(p + LIGHT * 1.7, base, lod)) / 1.7;
        float height = clamp((p.y - base) / 3.6 + 0.42, 0.0, 1.0);
        float light = smoothstep(-0.12, 1.2, exposed) * (0.25 + 0.75 * height) * exp(-max(d - 0.6, 0.0) * 0.22);
        vec3 c = mix(cloudShade * (0.62 + 0.38 * height), cloudLit, light);

        // Thin edges glow when seen against the sun
        float back = pow(max(dot(ray, sunDirection), 0.0), 5.0);
        c += sun * back * sunScatter * (0.22 + 0.5 * exp(-d * 1.6)) * height;

        color += through * a * c;
        hit += through * a * t;
        through *= 1.0 - a;
        t += grain;
      } else {
        t += max(grain, -d * 0.55);
      }
    }

    float alpha = 1.0 - through;
    if (alpha > 0.001) {
      // Same haze and horizon colours as the sky, so the sea has no visible end
      float azimuth = dot(normalize(ray.xz + 1e-5), normalize(sunDirection.xz));
      vec3 horizon = mix(horizonCool, horizonWarm, smoothstep(-0.5, 1.0, azimuth));
      horizon += sun * pow(max(dot(ray, sunDirection), 0.0), 6.0) * 0.35 * sunScatter;
      color = mix(color, horizon * alpha, smoothstep(haze, haze * 4.9, hit / alpha));
    }
    if (alpha > 0.97) { color /= alpha; alpha = 1.0; }
    gl_FragColor = vec4(color, alpha);
  }
`;

const compositeShader = /* glsl */ `
  uniform sampler2D clouds;
  uniform vec2 cloudSize;
  uniform vec2 screenSize;
  ${sceneDistance}

  // Upsample, but only mix texels at a similar depth so rock edges stay crisp
  void main() {
    vec2 uv = gl_FragCoord.xy / screenSize;
    float here = rockViewDepth(uv);
    vec2 grid = uv * cloudSize - 0.5;
    vec2 cell = floor(grid);
    vec2 f = grid - cell;
    vec4 sum = vec4(0.0);
    float total = 0.0;
    for (int i = 0; i < 4; i++) {
      vec2 o = vec2(float(i & 1), float(i >> 1));
      vec2 at = (cell + o + 0.5) / cloudSize;
      vec2 b = mix(1.0 - f, f, o);
      float w = (b.x * b.y + 0.001) / (0.02 + abs(rockViewDepth(at) - here) / here);
      sum += texture2D(clouds, at) * w;
      total += w;
    }
    gl_FragColor = sum / total;
  }
`;

const size = new THREE.Vector2();

/** Volumetric cloud sea around and below the archipelago. */
export const CloudSea: React.FC = () => {
  const scene = useThree((state) => state.scene);
  const noiseData = useLoader(THREE.FileLoader, '/textures/cloud-noise.bin', (loader) => {
    loader.setResponseType('arraybuffer');
  }) as unknown as ArrayBuffer;

  const sea = useMemo(() => {
    const noise = new THREE.Data3DTexture(new Uint8Array(noiseData), 64, 64, 64);
    noise.format = THREE.RedFormat;
    noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping;
    noise.minFilter = THREE.LinearMipmapLinearFilter;
    noise.magFilter = THREE.LinearFilter;
    noise.generateMipmaps = true;
    noise.unpackAlignment = 1;
    noise.needsUpdate = true;

    const rock = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1) });
    const clouds = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    const depthUniforms = {
      rockDepth: { value: rock.depthTexture },
      cameraNear: { value: 0.1 },
      cameraFar: { value: 1000 },
    };

    const march = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: marchShader,
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: {
        ...depthUniforms,
        noise: { value: noise },
        resolution: { value: new THREE.Vector2(1, 1) },
        time: { value: 0 },
        steps: { value: MAX_STEPS },
        cloudLit: { value: live.cloudLit.clone() },
        cloudShade: { value: live.cloudShade.clone() },
        horizonCool: { value: live.horizonCool.clone() },
        horizonWarm: { value: live.horizonWarm.clone() },
        sun: { value: live.sun.clone() },
        sunDirection: { value: live.sunDirection.clone() },
        sunScatter: { value: live.sunScatter },
        haze: { value: live.haze },
      },
    });
    const composite = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader: compositeShader,
      side: THREE.DoubleSide,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
      uniforms: {
        ...depthUniforms,
        clouds: { value: clouds.texture },
        cloudSize: { value: new THREE.Vector2(1, 1) },
        screenSize: { value: new THREE.Vector2(1, 1) },
      },
    });

    const geometry = createEntrySurface();
    const lensGeometry = new THREE.SphereGeometry(LENS_RADIUS, 12, 8);
    const marchScene = new THREE.Scene();
    const marchMesh = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(geometry, march);
    marchMesh.frustumCulled = false;
    marchScene.add(marchMesh);
    const rockMaterial = new THREE.MeshBasicMaterial({ colorWrite: false });

    return {
      rock, clouds, march, composite, geometry, lensGeometry, marchScene, marchMesh, rockMaterial,
      dispose() {
        [noise, rock.depthTexture!, rock, clouds, march, composite, geometry, lensGeometry, rockMaterial].forEach((r) => r.dispose());
      },
    };
  }, [noiseData]);

  const meshRef = useRef<THREE.Mesh>(null);
  const { cloudResolution, cloudSteps } = useQuality();

  useEffect(() => {
    offscreenScenes.add(sea.marchScene);
    return () => {
      offscreenScenes.delete(sea.marchScene);
      sea.dispose();
    };
  }, [sea]);

  // After every other animation (priority 0) has moved camera and islands, before the composer (1)
  useFrame(({ gl, camera, clock }) => {
    const { rock, clouds, march, composite } = sea;
    const u = march.uniforms;
    u.time.value = clock.elapsedTime;
    applyMood(u, live);

    const { near, far } = camera as THREE.PerspectiveCamera;
    u.cameraNear.value = near;
    u.cameraFar.value = far;

    const mesh = meshRef.current;
    if (mesh) {
      const inside = camera.position.y < entryHeight(Math.hypot(camera.position.x, camera.position.z)) + LENS_RADIUS;
      mesh.geometry = sea.marchMesh.geometry = inside ? sea.lensGeometry : sea.geometry;
      if (inside) mesh.position.copy(camera.position);
      else mesh.position.set(0, 0, 0);
      sea.marchMesh.position.copy(mesh.position);
    }

    gl.getDrawingBufferSize(size);
    const width = Math.ceil(size.x * cloudResolution), height = Math.ceil(size.y * cloudResolution);
    u.steps.value = Math.min(cloudSteps, MAX_STEPS);
    if (rock.width !== size.x || rock.height !== size.y || clouds.width !== width || clouds.height !== height) {
      rock.setSize(size.x, size.y);
      clouds.setSize(width, height);
      u.resolution.value.set(clouds.width, clouds.height);
      composite.uniforms.cloudSize.value.set(clouds.width, clouds.height);
      composite.uniforms.screenSize.value.copy(size);
    }

    const previousTarget = gl.getRenderTarget();
    const previousMask = camera.layers.mask;
    const previousShadows = gl.shadowMap.autoUpdate;
    const previousAutoClear = gl.autoClear;
    gl.shadowMap.autoUpdate = false;
    gl.autoClear = true;

    // 1. Depth of the island rock only
    camera.layers.set(OCCLUDER_LAYER);
    scene.overrideMaterial = sea.rockMaterial;
    gl.setRenderTarget(rock);
    gl.render(scene, camera);
    scene.overrideMaterial = null;
    camera.layers.mask = previousMask;

    // 2. Clouds at reduced resolution
    gl.setRenderTarget(clouds);
    gl.render(sea.marchScene, camera);

    gl.setRenderTarget(previousTarget);
    gl.shadowMap.autoUpdate = previousShadows;
    gl.autoClear = previousAutoClear;
  }, 0.5);

  // 3. Drawn after sky and sun, before water, mist and cloud tufts
  return <mesh ref={meshRef} geometry={sea.geometry} material={sea.composite} renderOrder={-0.5} frustumCulled={false} />;
};
