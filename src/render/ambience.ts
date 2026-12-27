import * as THREE from 'three';
import { groundHeight, mulberry } from '../sim/map';
import { World } from '../sim/world';
import { GLSL_WORLD, nightAt, Quality, U } from './look';

const END = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

/** Opadające liście za dnia, świetliki nocą i smugi światła między drzewami. Ruch liczy karta graficzna. */
export class Ambience {
  readonly group = new THREE.Group();
  private uAt = { value: new THREE.Vector4(0, 0, 0, 60) };

  constructor(w: World, q: Quality) {
    const n = q === 'wysoka' ? 620 : q === 'srednia' ? 340 : 110, r = mulberry(3);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -0.45, 1, 0, -0.45, 1, 0, 0.45, -1, 0, -0.45, 1, 0, 0.45, -1, 0, 0.45], 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => r()), 4));
    g.instanceCount = n;
    const leaves = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...U, uAt: this.uAt }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 aSeed; varying vec2 vQ; varying vec3 vC; varying float vN; uniform vec4 uAt; ${GLSL_WORLD}
        void main(){
          vec3 box=vec3(uAt.w,uAt.w*0.42,uAt.w); float t=uTime*(0.6+aSeed.w*0.8);
          vec3 p=aSeed.xyz*box+vec3(t*2.1+sin(t*0.9+aSeed.x*40.0)*1.4,-t*1.15,t*0.8+cos(t*0.7+aSeed.z*30.0)*1.2);
          p=mod(p-uAt.xyz+box*0.5,box)-box*0.5+uAt.xyz; p.y+=box.y*0.42;
          float n=nightAt(p.xz), b=step(0.6,aSeed.y); vN=n;
          float a=t*2.3+aSeed.x*20.0,c2=cos(a),s2=sin(a),k=t*1.7+aSeed.z*9.0;
          float cd=distance(p,cameraPosition); vec3 l=position*(0.15+aSeed.w*0.13)*smoothstep(5.0,20.0,cd);
          l=vec3(l.x*c2-l.z*s2,(l.x*s2+l.z*c2)*sin(k),(l.x*s2+l.z*c2)*cos(k));
          vec4 mv;
          if(n>0.5){ vec4 q=viewMatrix*vec4(p,1.0); q.xy+=position.xz*vec2(1.0,2.2)*(0.10+0.08*aSeed.w); mv=q; } else mv=viewMatrix*vec4(p+l,1.0);
          vQ=position.xz*vec2(1.0,2.2222);
          vec3 day=mix(mix(vec3(1.0,0.42,0.05),vec3(0.75,0.09,0.02),step(0.7,aSeed.w)),vec3(1.0,0.62,0.12),b);
          vC=n>0.5?mix(vec3(0.1,1.6,1.5),vec3(0.9,0.5,2.2),b)*(1.2+1.2*sin(uTime*2.0+aSeed.x*60.0))*step(aSeed.z,0.45):day*1.15;
          gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vN;
        void main(){ float a=vN>0.5?pow(max(0.0,1.0-length(vQ)),2.0):step(abs(vQ.y),(1.0-vQ.x*vQ.x)*0.95); if(vN>0.5) a*=min(1.0,max(vC.g,vC.b)); if(a<0.02||vC.g<=0.0) discard; gl_FragColor=vec4(vC,a); ${END} }`,
    }));
    leaves.frustumCulled = false;
    leaves.renderOrder = 4;
    this.group.add(leaves);
    if (q !== 'niska') this.shafts(w);
  }

  /** smugi słońca nad lasami i twierdzą dnia */
  private shafts(w: World) {
    const r = mulberry(12), at: number[] = [], sz: number[] = [];
    const put = (x: number, z: number, h: number, wd: number, a: number) => { if (nightAt(x, z) < 0.3) { at.push(x, groundHeight(w.map, x, z), z); sz.push(h, wd, a, r()); } };
    for (const f of w.map.forests) for (let i = 0; i < 3; i++) { const a = r() * 6.28, d = f.r * (0.6 + r() * 0.9); put(f.x + Math.cos(a) * d, f.z + Math.sin(a) * d, 26 + r() * 12, 1.6 + r() * 2.6, 0.10 + r() * 0.08); }
    for (const s of w.sites) for (let i = 0; i < (s.kind === 'fortress' ? 7 : 2); i++) { const a = r() * 6.28, d = s.r * (0.3 + r() * 0.6); put(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, 34 + r() * 12, 2.4 + r() * 3.4, 0.06 + r() * 0.05); }
    if (!at.length) return;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 3));
    g.setAttribute('aSz', new THREE.InstancedBufferAttribute(new Float32Array(sz), 4));
    g.instanceCount = at.length / 3;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aAt; attribute vec4 aSz; varying vec2 vQ; varying float vA; uniform vec3 uSun; uniform float uTime;
        void main(){ vec3 c=aAt+uSun*position.y*aSz.x; vec3 s=normalize(cross(uSun,cameraPosition-aAt)); vec3 p=c+s*position.x*aSz.y*(0.7+0.6*position.y);
          vQ=position.xy; vA=aSz.z*(0.65+0.35*sin(uTime*0.35+aSz.w*30.0)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`,
      fragmentShader: `varying vec2 vQ; varying float vA; void main(){ float e=1.0-vQ.x*vQ.x; float a=e*e*smoothstep(0.0,0.12,vQ.y)*smoothstep(1.0,0.35,vQ.y)*vA; gl_FragColor=vec4(vec3(1.0,0.66,0.32)*a,1.0); }`,
    }));
    m.frustumCulled = false;
    m.renderOrder = 4;
    this.group.add(m);
  }

  update(x: number, y: number, z: number, dist: number) { this.uAt.value.set(x, y, z, Math.max(46, Math.min(110, dist * 1.15))); }
}
