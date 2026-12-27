import * as THREE from 'three';

export interface RingMat extends THREE.ShaderMaterial { set(c: number | null, opacity?: number): void }

/** Świetlisty okrąg na ziemi: ostra linia, miękka poświata i opcjonalne kreski jak na tarczy zegara. */
export function ringMat(inner: number, outer: number, color: number, o: { opacity?: number; ticks?: number; depthTest?: boolean; fill?: number } = {}): RingMat {
  const m = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uO: { value: o.opacity ?? 0.9 } },
    transparent: true, depthWrite: false, depthTest: o.depthTest ?? true, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vQ; varying vec3 vK; void main(){ vQ=position.xz; vec4 p=vec4(position,1.0); vK=vec3(1.0);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p;
      #endif
      #ifdef USE_INSTANCING_COLOR
        vK=instanceColor;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vK; uniform vec3 uC; uniform float uO;
      void main(){ float r=length(vQ), t=(r-${inner.toFixed(3)})/${(outer - inner).toFixed(3)}; float e=(t-0.6);
        float line=exp(-e*e*${(120).toFixed(1)}), halo=exp(-e*e*14.0)*0.30*smoothstep(1.0,0.8,t)*smoothstep(0.0,0.2,t);
        ${o.ticks ? `float a=atan(vQ.y,vQ.x)*${(o.ticks / 6.28318).toFixed(5)}; line=max(line, step(abs(fract(a)-0.5),0.035)*step(0.12,t)*step(t,0.6)*0.8);` : ''}
        float f=${(o.fill ?? 0).toFixed(3)}*smoothstep(0.0,1.0,r/${outer.toFixed(3)})*step(t,0.6);
        gl_FragColor=vec4(uC*vK*(1.1+line*2.4),clamp(line+halo+f,0.0,1.0)*uO);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }) as RingMat;
  m.set = (c, op) => { if (c !== null) m.uniforms.uC.value.set(c); if (op !== undefined) m.uniforms.uO.value = op; };
  return m;
}
export const ringGeo = (inner: number, outer: number, seg = 56) => new THREE.RingGeometry(inner, outer, seg).rotateX(-Math.PI / 2);
export const OWN = 0x6ff0cf, FOE = 0xff4a26, GOLD = 0xffb63e, PALE = 0xffe9c0;
