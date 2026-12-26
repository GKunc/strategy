import * as THREE from 'three';
import { GLSL_SKY, GLSL_WORLD, U } from './look';

const DOME_V = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position = p.xyww; }';

export function buildSky(): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, vertexShader: DOME_V,
    fragmentShader: `varying vec3 vD; ${GLSL_WORLD} ${GLSL_SKY}
      void main(){ vec3 d=normalize(vD); vec3 c=skyCol(vec3(d.x,max(d.y,0.0),d.z),1.0);
        c=mix(c,hazeCol(d,nightDir(d)),smoothstep(0.10,-0.01,d.y));
        gl_FragColor=vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = -1;
  return m;
}

/** mapa otoczenia do odbić i światła rozproszonego */
export function buildEnv(r: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; ${GLSL_WORLD} ${GLSL_SKY}
      void main(){ vec3 d=normalize(vD); vec3 c=skyCol(vec3(d.x,abs(d.y),d.z),0.0);
        vec3 g=mix(vec3(0.26,0.17,0.09),vec3(0.03,0.04,0.08),nightDir(d));
        gl_FragColor=vec4(d.y<0.0?mix(c*0.5,g,smoothstep(0.0,-0.25,d.y)):c,1.0); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), mat);
  scene.add(dome);
  const p = new THREE.PMREMGenerator(r), rt = p.fromScene(scene, 0.02);
  p.dispose();
  dome.geometry.dispose();
  mat.dispose();
  return rt.texture;
}
