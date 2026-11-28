"use client";
// The voice orb: a noise-displaced sphere drawn with three.js. It is driven by the live
// mic level (meter), so silence is a slow breath and speech makes it move. Its colour
// follows the voice state: aqua listening, ice-blue structuring, amber awaiting, green saved.
// One WebGL context. Pauses off-screen and on hidden tabs; static under reduced motion.
import { useEffect, useRef, useState } from "react";
import { Color, IcosahedronGeometry, Mesh, PerspectiveCamera, Scene, ShaderMaterial, WebGLRenderer } from "three";
import { meter } from "@/voice/audio";

export type OrbTone = "idle" | "listening" | "processing" | "awaiting" | "saved" | "error";

/** Light paper: a pearl with a coloured rim. [rim, edge, body] */
const LIGHT: Record<OrbTone, [string, string, string]> = {
  idle: ["#1aa89c", "#f0a33c", "#e9f6f3"],
  listening: ["#0fb5a6", "#f3ad45", "#dff5f1"],
  processing: ["#3b86d6", "#8fc4f5", "#e6eefb"],
  awaiting: ["#d9921a", "#f3c25e", "#fbf1dc"],
  saved: ["#1fa463", "#86d9ad", "#e1f5ea"],
  error: ["#d8473a", "#f19c92", "#fbe4e1"],
};
const night = () => typeof document !== "undefined" && document.documentElement.dataset.theme === "night";
const palette = (t: OrbTone) => (night() ? TONES : LIGHT)[t];

const TONES: Record<OrbTone, [string, string, string]> = {
  idle: ["#58e1d6", "#ffc670", "#06222b"],
  listening: ["#6ff3e6", "#ffd38a", "#06303a"],
  processing: ["#86c9ff", "#eaf6ff", "#0a1d3a"],
  awaiting: ["#ffc35c", "#fff0c4", "#3a2306"],
  saved: ["#5ef0a0", "#e9fff2", "#08301d"],
  error: ["#ff6f61", "#ffd8d1", "#3a0d0a"],
};

const NOISE = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}`;

const VERT = /* glsl */ `
uniform float uTime; uniform float uAmp; uniform float uFreq;
varying vec3 vPos; varying vec3 vNormal; varying float vD;
${NOISE}
void main(){
  vec3 p = position;
  float n1 = snoise(p * uFreq + vec3(uTime * 0.32, uTime * 0.21, uTime * 0.17));
  float n2 = snoise(p * uFreq * 2.6 - vec3(uTime * 0.55));
  float d = n1 * 0.72 + n2 * 0.28;
  vD = d;
  p += normal * d * uAmp;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vPos = mv.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;

const FRAG = /* glsl */ `
uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uTime; uniform float uLight;
varying vec3 vPos; varying vec3 vNormal; varying float vD;
void main(){
  vec3 v = normalize(-vPos);
  vec3 n = normalize(vNormal);
  float fr = pow(1.0 - max(dot(n, v), 0.0), 2.2);
  vec3 body = mix(uC * 1.6 + uA * 0.08, uA * 0.8, smoothstep(-0.7, 0.75, vD));
  body *= 0.75 + 0.35 * max(dot(n, normalize(vec3(-0.4, 0.7, 0.6))), 0.0);
  vec3 rim = mix(uA, uB, smoothstep(0.45, 1.0, fr));
  float glint = pow(max(dot(n, normalize(vec3(-0.45, 0.55, 0.7))), 0.0), 22.0);
  vec3 colD = body + rim * fr * 1.65 + glint * 0.14 * mix(uA, vec3(1.0), 0.4);
  vec3 bodyL = mix(uC, mix(uC, uA, 0.5), smoothstep(-0.3, 0.9, vD)) * (0.93 + 0.09 * max(dot(n, normalize(vec3(-0.4, 0.7, 0.6))), 0.0));
  vec3 rimL = mix(uA, uB, smoothstep(0.7, 1.0, fr) * 0.55);
  vec3 colL = mix(bodyL, rimL, smoothstep(0.3, 1.0, fr) * 0.75) + glint * 0.25;
  gl_FragColor = vec4(mix(colD, colL, uLight), 1.0);
}`;

interface Props {
  tone?: OrbTone;
  /** Follow the live mic level. Off = breathe on its own (landing). */
  reactive?: boolean;
  /** Pointer nearby makes it swell a little (landing hero). */
  interactive?: boolean;
  /** Geometry detail: lower for small orbs. */
  detail?: number;
  className?: string;
}

export default function VoiceOrb({ tone = "idle", reactive = true, interactive = false, detail = 40, className = "" }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const toneRef = useRef(tone);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    toneRef.current = tone;
  }, [tone]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      queueMicrotask(() => setFailed(true));
      return;
    }
    // Software WebGL (hardware acceleration off) would starve the main thread: use the still orb.
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const gpu = `${gl.getParameter(gl.RENDERER)} ${dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ""}`;
    if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) {
      renderer.dispose();
      queueMicrotask(() => setFailed(true));
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";

    const scene = new Scene();
    const camera = new PerspectiveCamera(32, 1, 0.1, 20);
    camera.position.z = 4.4;
    const [a, b, c] = palette(toneRef.current);
    const uniforms = {
      uTime: { value: 0 },
      uAmp: { value: 0.14 },
      uFreq: { value: 1.25 },
      uA: { value: new Color(a) },
      uB: { value: new Color(b) },
      uC: { value: new Color(c) },
      uLight: { value: night() ? 0 : 1 },
    };
    const mat = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms });
    const geo = new IcosahedronGeometry(1, detail);
    const mesh = new Mesh(geo, mat);
    scene.add(mesh);

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let level = 0;
    let smooth = 0;
    let hover = 0;
    let hoverTarget = 0;
    let px = 0;
    let py = 0;
    const off = reactive ? meter.subscribe((l) => (level = l)) : () => {};
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / r.width;
      const dy = (e.clientY - (r.top + r.height / 2)) / r.height;
      px = dx;
      py = dy;
      hoverTarget = Math.max(0, 1 - Math.hypot(dx, dy) * 1.1);
    };
    if (interactive) window.addEventListener("pointermove", onMove);

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);

    const target = { a: new Color(), b: new Color(), c: new Color() };
    let raf = 0;
    let last = performance.now();
    let slow = 0;
    let frames = 0;
    let t = Math.random() * 10;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      const raw = now - last;
      const dt = Math.min(0.05, raw / 1000);
      last = now;
      // A device that cannot keep up gets one still frame instead of a stuttering loop.
      if (++frames > 10 && frames < 130 && raw > 45) slow++;
      if (slow > 40) {
        cancelAnimationFrame(raf);
        renderer.domElement.style.display = "none";
        setFailed(true);
        return;
      }
      const busy = toneRef.current === "processing";
      t += dt * (busy ? 2.2 : 1);
      smooth += (level - smooth) * 0.18;
      hover += (hoverTarget - hover) * 0.06;
      level *= 0.94; // demo pushes are momentary: let them decay
      const breath = 0.5 + 0.5 * Math.sin(t * 1.1);
      uniforms.uTime.value = t;
      uniforms.uAmp.value = 0.07 + breath * 0.03 + smooth * 0.5 + hover * 0.08 + (busy ? 0.06 : 0);
      uniforms.uFreq.value = 0.95 + smooth * 0.8;
      const [na, nb, nc] = palette(toneRef.current);
      uniforms.uLight.value += ((night() ? 0 : 1) - uniforms.uLight.value) * 0.1;
      uniforms.uA.value.lerp(target.a.set(na), 0.06);
      uniforms.uB.value.lerp(target.b.set(nb), 0.06);
      uniforms.uC.value.lerp(target.c.set(nc), 0.06);
      mesh.rotation.y += dt * (0.18 + smooth * 0.8);
      mesh.rotation.x += ((py * 0.5) - mesh.rotation.x) * 0.04;
      mesh.rotation.z += ((-px * 0.3) - mesh.rotation.z) * 0.04;
      const s = 1 + smooth * 0.12 + hover * 0.04;
      mesh.scale.setScalar(s);
      renderer.render(scene, camera);
    };
    if (reduce) {
      renderer.render(scene, camera);
    } else {
      raf = requestAnimationFrame(frame);
    }

    return () => {
      cancelAnimationFrame(raf);
      off();
      ro.disconnect();
      io.disconnect();
      if (interactive) window.removeEventListener("pointermove", onMove);
      geo.dispose();
      mat.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [reactive, interactive, detail]);

  const pal = palette(tone);
  return (
    <div ref={host} aria-hidden className={`relative isolate ${className}`}>
      {/* Soft light behind the orb; also the still fallback when WebGL is refused. */}
      <div
        className={`pointer-events-none absolute inset-[8%] -z-10 rounded-full blur-2xl transition-colors duration-700 ${failed ? "opacity-100" : "opacity-60"}`}
        style={{ background: `radial-gradient(circle, ${pal[0]}55, transparent 70%)` }}
      />
      {failed && (
        <div
          className="absolute inset-[14%] rounded-full transition-[background] duration-700"
          style={{
            background: `radial-gradient(circle at 50% 45%, ${pal[2]} 0%, ${pal[0]}99 62%, ${pal[0]} 82%, ${pal[1]} 100%)`,
            boxShadow: `0 0 40px -6px ${pal[0]}aa, inset 0 0 18px ${pal[1]}55`,
          }}
        />
      )}
    </div>
  );
}
