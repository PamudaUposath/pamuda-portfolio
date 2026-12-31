import * as THREE from 'three';
import { LIGHTS, glsl3 } from '../dayNightConfig';
import { cityGLSL, cityUniforms } from './cityLight';

/** Height of a storey and width of a window bay. */
export const FLOOR = 0.13;
export const BAY = 0.08;

/**
 * Every wall with windows. Per vertex: `uv` counts bays and floors, `color` is the wall between the
 * windows, `facade` holds (seed, side margin, top and bottom margin, extra share of lit windows).
 */
function createFacadeMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, cityUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 facade;\nvarying vec4 vFacade;\nvarying vec3 vCell;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacade = facade;\nvCell = vec3(uv, position.x);');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        ${cityGLSL}
        varying vec4 vFacade;
        varying vec3 vCell;
        float pane;
        vec3 roomLight;
        float fHash(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * 0.1031);
          q += dot(q, q.yzx + 33.33);
          return fract((q.x + q.y) * q.z);
        }`
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float house = floor(vFacade.x + 0.5) * 7.0;
        vec3 city = cityAt(vCell.z);
        float lit = city.x, glow = city.y;
        vec2 cell = floor(vCell.xy);
        vec2 local = fract(vCell.xy);
        vec2 footprint = max(fwidth(vCell.xy), 0.0001);
        vec2 soft = min(footprint, 0.5);
        vec2 margin = vFacade.yz;
        vec2 inside = smoothstep(margin - soft, margin + soft, local) * (1.0 - smoothstep(1.0 - margin - soft, 1.0 - margin + soft, local));
        float coverage = (1.0 - 2.0 * margin.x) * (1.0 - 2.0 * margin.y);
        // Once windows are smaller than a pixel, show their average instead of flickering samples
        float far = smoothstep(0.45, 1.1, max(footprint.x, footprint.y));
        pane = mix(inside.x * inside.y, coverage, far);

        // Rooms come in short runs along a floor, and some floors are busier than others
        float pick = fHash(cell + house);
        float storey = fHash(vec2(cell.y, house + 3.0));
        float run = floor((cell.x + floor(storey * 7.0)) / (2.0 + floor(3.0 * fHash(vec2(cell.y + 31.0, house)))));
        float party = fHash(vec2(run * 1.7 + 5.0, cell.y + house));
        float share = clamp(lit * (0.35 + 1.3 * storey) + vFacade.w * min(1.0, glow * 1.5), 0.0, 1.0);
        float on = step(1.0 - min(1.0, share * 1.18), party) * step(0.15 * (1.0 - share), pick);

        // Fake room behind the glass: its back wall slides against the frame as the view moves
        vec3 eye = normalize(vViewPosition);
        vec3 across = dFdx(-vViewPosition) * dFdy(vCell.y) - dFdy(-vViewPosition) * dFdx(vCell.y);
        across /= max(length(across), 1e-9);
        float slide = clamp(dot(eye, across) / max(dot(eye, normalize(vNormal)), 0.25), -1.5, 1.5) * 0.3;
        float wall = local.x + slide * sign(dFdx(vCell.x) * dot(dFdx(-vViewPosition), across) + 1e-6);
        float corner = 1.0 - 0.45 * smoothstep(0.0, 0.25, abs(wall - 0.5) - 0.32);
        float ceiling = 0.6 + 0.55 * local.y;
        float curtain = 1.0 - 0.5 * step(0.7, fHash(cell.yx + house)) * step(local.x, 0.45);
        float room = mix(corner * ceiling * curtain, 0.8, far);

        vec3 warm = mix(${glsl3(LIGHTS.windowDeep)}, ${glsl3(LIGHTS.windowPale)}, fract(party * 53.0));
        float strength = 0.3 + 0.55 * fract(party * 91.0) + 0.2 * pick;
        roomLight = mix(warm * strength * on, ${glsl3(LIGHTS.windowDeep)} * share * 0.85, far) * room * pane * glow;

        // Unlit glass still holds some blue of the night sky, more towards the top of each pane
        roomLight += ${glsl3(LIGHTS.windowDark)} * (0.5 + 0.8 * local.y) * pane * glow * (1.0 - on);

        // During an incident a few rooms pulse red, each in its own slow rhythm
        float alarm = step(1.0 - city.z, fHash(cell + house + 21.0));
        float pulse = 0.35 + 0.65 * smoothstep(-0.2, 0.7, sin(cityTime * (1.6 + 2.0 * pick) + pick * 40.0));
        roomLight = mix(roomLight, vec3(1.9, 0.09, 0.05) * pulse * pane, alarm * (1.0 - far * 0.7));

        vec3 glass = vec3(0.055, 0.075, 0.1) * (0.8 + 0.4 * fHash(cell.yx + house + 9.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, pane);`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.12, pane);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.35 * pane;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = roomLight;');
  };
  return material;
}

/** Everything without windows. `trait` holds (roughness, metalness, glow); glow follows the city lights. */
function createSolidMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, cityUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 trait;\nvarying vec4 vTrait;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTrait = vec4(trait, position.x);
        #ifdef USE_INSTANCING
        vTrait.w = instanceMatrix[3].x;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${cityGLSL}\nvarying vec4 vTrait;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vTrait.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vTrait.y;')
      .replace('#include <emissivemap_fragment>', `// Floodlit surfaces fall off towards their edges, which keeps round shapes round; lamps do not
        float facing = max(clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), step(1.5, vTrait.z));
        // Pale structures get soft neutral floodlight, lamps burn warm, coloured surfaces keep their colour
        float vivid = 1.0 - min(vColor.r, min(vColor.g, vColor.b)) / max(max(vColor.r, max(vColor.g, vColor.b)), 0.001);
        totalEmissiveRadiance = vColor.rgb * mix(mix(${glsl3(LIGHTS.neutral)}, ${glsl3(LIGHTS.lamp)}, smoothstep(0.5, 1.0, vTrait.z)), vec3(1.0), smoothstep(0.55, 0.8, vivid)) * vTrait.z * cityAt(vTrait.w).y * (0.25 + 0.75 * facing * facing);`);
  };
  return material;
}

export const facadeMaterial = createFacadeMaterial();
export const solidMaterial = createSolidMaterial();
