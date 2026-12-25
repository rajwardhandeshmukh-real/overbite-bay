// Dust in the air round what you hold. You only see it where a blade of sunlight falls on it, and it is what makes those blades look like light and not like stripes.
import * as THREE from 'three';
import { U } from './mat.ts';
import { beamU, GLSL_HOLES } from './rays.ts';
/** How many specks there are, and how far from the middle they reach, in metres. */
export const SPECKS = 90, ROOM = .95;
export class Motes {
  o: THREE.Mesh; mat: THREE.ShaderMaterial;
  constructor() {
    const g = new THREE.InstancedBufferGeometry(), s = new Float32Array(SPECKS * 4); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); let r = 7; const next = () => (r = r * 16807 % 2147483647) / 2147483647; for (let i = 0; i < s.length; i++) s[i] = next(); g.setAttribute('iS', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = SPECKS;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...beamU, uWater: U.uWater, uTime: U.uTime, uSun: U.uSun, uSunC: U.uSunC, uFar: U.uFar, uFarM: U.uFarM, uFarK: U.uFarK, high: { value: 800 } },
      vertexShader: `attribute vec4 iS; varying vec2 vQ; varying vec3 vC; uniform sampler2D uWater; uniform highp sampler2DShadow uFar; uniform mat4 uFarM; uniform float uTime,uHold,uFarK,high; uniform vec3 uGrip,uSun,uSunC; ${GLSL_HOLES}
/* they hang in the world and drift. Whatever leaves the room on one side comes in on the other, where it is dark. */
void main(){ const float R=${ROOM.toFixed(2)}; float t=uTime; vec3 s=iS.xyz*2.*R+vec3(sin(t*.23+iS.w*40.),sin(t*.31+iS.x*50.)-t*.09*(.4+iS.w),sin(t*.19+iS.y*60.))*.07+vec3(t*.05,0.,t*.02), o=mod(s-uGrip,2.*R)-R, p=uGrip+o;
 float k=smoothstep(R*R,.02,dot(o,o)), b=blades(p)*(.35+.65*gaps(p)); vec4 q=uFarM*vec4(p+uSun*.3,1.); float s0=uFarK<.5?1.:texture(uFar,vec3(q.xy,q.z-.0006)), c=max(dot(normalize(p-cameraPosition),uSun),0.);
 vec4 m=viewMatrix*vec4(p,1.); float d=-m.z, w=mix(.0007,.0016,iS.w*iS.w), least=.9*d/(high*projectionMatrix[1][1]*.5), a=min(1.,w/least); /* never thinner than a pixel, but fainter instead */ w=max(w,least);
 vC=uSunC*(.3+1.1*pow(c,3.))*b*k*s0*a*uHold*(.6+.4*sin(t*(.7+iS.y)+iS.z*30.))*smoothstep(.16,.3,d); vQ=position.xy; if(max(vC.r,max(vC.g,vC.b))<.004) { gl_Position=vec4(2.,2.,2.,1.); return; } m.xy+=position.xy*w; gl_Position=projectionMatrix*m; }`,
      fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float r=dot(vQ,vQ); if(r>1.) discard; gl_FragColor=vec4(vC*(1.-r)*(1.-r)*1.8,0.); }' });
    this.o = new THREE.Mesh(g, this.mat); this.o.frustumCulled = false; this.o.renderOrder = 15; this.o.visible = false;
  }
  /** `high`: how many pixels the picture is high. */
  update(on: boolean, high: number) { this.o.visible = on && beamU.uHold.value > .02; this.mat.uniforms.high!.value = high; }
}
