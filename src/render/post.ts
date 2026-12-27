import * as THREE from 'three';
import { Quality } from './look';

const FS_V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => new THREE.ShaderMaterial({ uniforms, vertexShader: FS_V, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });

/** Obraz w HDR: zacienienie szczelin, poświata, filmowe tony i gradacja barw. */
export class Post {
  private main: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private aoRT: THREE.WebGLRenderTarget | null = null; private aoRT2: THREE.WebGLRenderTarget | null = null;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private scene = new THREE.Scene();
  private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private comp: THREE.ShaderMaterial; private ao: THREE.ShaderMaterial | null = null; private aoBlur: THREE.ShaderMaterial | null = null;
  /** 0..1: noc wokół kamery, rozmycie dali przy niskiej kamerze, błysk */
  night = 0; far = 0;

  constructor(private r: THREE.WebGLRenderer, q: Quality) {
    const high = q === 'wysoka';
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: high ? 4 : 2, depthBuffer: true });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    for (let i = 0; i < 6; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.down = pass(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ return min(texture2D(tex, vUv + o * px).rgb, vec3(24.0)); }
      float w(vec3 c){ return first > 0.5 ? 1.0 / (1.0 + max(c.r, max(c.g, c.b))) : 1.0; }
      void main(){ vec3 a=s(vec2(-1.0)),b=s(vec2(1.0,-1.0)),c=s(vec2(-1.0,1.0)),d=s(vec2(1.0)),e=s(vec2(0.0));
        vec3 f=s(vec2(-2.0,0.0)),g=s(vec2(2.0,0.0)),h=s(vec2(0.0,-2.0)),i=s(vec2(0.0,2.0));
        float wa=w(a),wb=w(b),wc=w(c),wd=w(d),we=w(e)*0.8;
        vec3 q=(a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we);
        gl_FragColor=vec4(mix(q,(f+g+h+i)*0.25,first>0.5?0.0:0.35),1.0); }`, { tex: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = pass(`varying vec2 vUv; uniform sampler2D tex; uniform vec2 px; uniform float k;
      vec3 s(float x,float y){ return texture2D(tex, vUv + vec2(x,y) * px).rgb; }
      void main(){ vec3 c=s(0.0,0.0)*4.0+(s(1.0,0.0)+s(-1.0,0.0)+s(0.0,1.0)+s(0.0,-1.0))*2.0+s(1.0,1.0)+s(-1.0,1.0)+s(1.0,-1.0)+s(-1.0,-1.0); gl_FragColor=vec4(c/16.0*k,1.0); }`, { tex: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } });
    this.up.blending = THREE.AdditiveBlending;
    this.up.transparent = true;
    if (high) {
      const u = { depth: { value: this.main.depthTexture }, inv: { value: new THREE.Matrix4() }, prj: { value: new THREE.Matrix4() }, res: { value: new THREE.Vector2() } };
      this.ao = pass(`varying vec2 vUv; uniform sampler2D depth; uniform mat4 inv, prj; uniform vec2 res;
        vec3 P(vec2 u){ vec4 p=inv*vec4(vec3(u,texture2D(depth,u).r)*2.0-1.0,1.0); return p.xyz/p.w; }
        void main(){
          vec3 p=P(vUv); if(p.z<-330.0){ gl_FragColor=vec4(1.0); return; }
          vec2 e=1.0/res; vec3 l=p-P(vUv-vec2(e.x,0.0)),r=P(vUv+vec2(e.x,0.0))-p,b=p-P(vUv-vec2(0.0,e.y)),t=P(vUv+vec2(0.0,e.y))-p;
          vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
          float R=2.6, sr=R*prj[1][1]/-p.z*0.5, a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(0.0671,0.00584))))*6.283, o=0.0;
          for(int i=0;i<12;i++){ float k=(float(i)+0.5)/12.0, g=a+float(i)*2.4; vec3 v=P(vUv+vec2(cos(g)*res.y/res.x,sin(g))*sr*k)-p; float d=length(v); o+=max(0.0,dot(n,v)/max(d,0.01)-0.12)*smoothstep(R*1.6,R*0.4,d); }
          gl_FragColor=vec4(vec3(clamp(1.0-o/12.0*2.3,0.0,1.0)),1.0); }`, u);
      this.aoBlur = pass(`varying vec2 vUv; uniform sampler2D tex, depth; uniform vec2 px;
        void main(){ float d0=texture2D(depth,vUv).r,s=0.0,w=0.0; for(int j=-2;j<2;j++) for(int i=-2;i<2;i++){ vec2 u=vUv+(vec2(i,j)+0.5)*px; float k=max(0.02,1.0-abs(texture2D(depth,u).r-d0)*900.0); s+=texture2D(tex,u).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.0); }`, { tex: { value: null }, depth: { value: this.main.depthTexture }, px: { value: new THREE.Vector2() } });
      this.aoRT = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
      this.aoRT2 = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    }
    this.comp = pass(`varying vec2 vUv; uniform sampler2D tex, bloom, soft, ao, depth; uniform float night, far, time, hasAo, asp;
      vec3 aces(vec3 v){ v=mat3(0.59719,0.076,0.0284,0.35458,0.90834,0.13383,0.04823,0.01566,0.83777)*v; vec3 a=v*(v+0.0245786)-0.000090537,b=v*(0.983729*v+0.4329510)+0.238081; return clamp(mat3(1.60475,-0.10208,-0.00327,-0.53108,1.10813,-0.07276,-0.07367,-0.00605,1.07602)*(a/b),0.0,1.0); }
      void main(){
        vec3 c=texture2D(tex,vUv).rgb;
        if(far>0.01){ float z=texture2D(depth,vUv).r; c=mix(c,texture2D(soft,vUv).rgb,far*smoothstep(0.9905,0.998,z)*0.85); }
        if(hasAo>0.5){ float a=texture2D(ao,vUv).r; c*=mix(vec3(0.30,0.20,0.20),vec3(1.0),a); }
        c=mix(c,texture2D(bloom,vUv).rgb*0.27,0.2);
        c=aces(c*mix(1.62,1.95,night));
        c=pow(c,vec3(1.0/2.2));
        float l=dot(c,vec3(0.3,0.55,0.15));
        vec3 sh=mix(vec3(-0.012,0.004,0.030),vec3(-0.018,0.006,0.045),night), hi=mix(vec3(0.030,0.010,-0.026),vec3(0.018,0.010,0.012),night);
        c+=sh*(1.0-smoothstep(0.0,0.45,l))+hi*smoothstep(0.35,0.95,l);
        c=mix(vec3(l),c,1.10); c=mix(c,c*c*(3.0-2.0*c),0.34);
        vec2 q=(vUv-0.5)*vec2(mix(1.0,asp,0.35),1.0); float v=smoothstep(0.45,1.05,length(q)*1.08); c*=1.0-v*0.5;
        c+=(fract(sin(dot(gl_FragCoord.xy+time*60.0,vec2(12.9898,78.233)))*43758.5453)-0.5)*0.016;
        gl_FragColor=vec4(c,1.0); }`, { tex: { value: null }, bloom: { value: null }, soft: { value: null }, ao: { value: null }, depth: { value: null }, night: { value: 0 }, far: { value: 0 }, time: { value: 0 }, hasAo: { value: high ? 1 : 0 }, asp: { value: 1 } });
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  resize(w: number, h: number) {
    this.main.setSize(w, h);
    let a = w, b = h;
    for (const m of this.mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); }
    const x = Math.max(2, w >> 1), y = Math.max(2, h >> 1);
    this.aoRT?.setSize(x, y);
    this.aoRT2?.setSize(x, y);
    this.comp.uniforms.asp.value = w / h;
  }

  private blit(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.scene, this.cam); }

  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, time: number) {
    const r = this.r, clear = r.autoClear;
    r.setRenderTarget(this.main);
    r.render(scene, cam);
    r.autoClear = false;
    if (this.ao && this.aoRT && this.aoRT2 && this.aoBlur) {
      const u = this.ao.uniforms;
      u.inv.value.copy(cam.projectionMatrixInverse);
      u.prj.value.copy(cam.projectionMatrix);
      u.res.value.set(this.aoRT.width, this.aoRT.height);
      this.blit(this.ao, this.aoRT);
      this.aoBlur.uniforms.tex.value = this.aoRT.texture;
      this.aoBlur.uniforms.px.value.set(1 / this.aoRT.width, 1 / this.aoRT.height);
      this.blit(this.aoBlur, this.aoRT2);
      this.comp.uniforms.ao.value = this.aoRT2.texture;
    }
    let src: THREE.WebGLRenderTarget = this.main;
    this.mips.forEach((m, i) => {
      this.down.uniforms.tex.value = src.texture;
      this.down.uniforms.px.value.set(1 / src.width, 1 / src.height);
      this.down.uniforms.first.value = i === 0 ? 1 : 0;
      this.blit(this.down, m);
      src = m;
    });
    for (let i = this.mips.length - 1; i > 0; i--) {
      const s = this.mips[i];
      this.up.uniforms.tex.value = s.texture;
      this.up.uniforms.px.value.set(1 / s.width, 1 / s.height);
      this.up.uniforms.k.value = 0.86;
      if (i > 1) this.blit(this.up, this.mips[i - 1]);
    }
    const u = this.comp.uniforms;
    u.tex.value = this.main.texture;
    u.bloom.value = this.mips[1].texture;
    u.soft.value = this.mips[0].texture;
    u.depth.value = this.main.depthTexture;
    u.night.value = this.night;
    u.far.value = this.far;
    u.time.value = time % 10;
    this.blit(this.comp, null);
    r.autoClear = clear;
  }

  dispose() {
    for (const t of [this.main, ...this.mips, this.aoRT, this.aoRT2]) t?.dispose();
    for (const m of [this.down, this.up, this.comp, this.ao, this.aoBlur]) m?.dispose();
    this.quad.geometry.dispose();
  }
}
