"use client";
import { useEffect, useRef } from "react";

const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `precision highp float;uniform vec2 r;uniform float t,m;
float n(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 u=gl_FragCoord.xy/r;float a=r.x/r.y;vec2 p=vec2(u.x*a,u.y)*1.15;float T=t*.16;
p+=.55*vec2(sin(p.y*1.7+T*1.3),cos(p.x*1.2-T));p+=.32*vec2(sin(p.y*2.9-T*1.7+1.),cos(p.x*2.3+T*1.2));p+=.16*vec2(sin(p.y*5.1+T*2.1),cos(p.x*4.4-T*1.9));
float f=sin(p.x*2.1+p.y*2.7),k=pow(.5+.5*f,2.2),e=pow(1.-abs(sin(p.x*3.3-p.y*3.9+T)),7.);
vec3 lo=mix(vec3(.17,.035,.02),vec3(.006,.13,.095),m),mi=mix(vec3(.66,.17,.06),vec3(.02,.5,.34),m),hi=mix(vec3(1.,.6,.36),vec3(.5,1.,.74),m);
vec3 c=mix(lo,mi,k)+hi*e*.34*(.35+k);c+=(n(gl_FragCoord.xy)-.5)*.045;gl_FragColor=vec4(c,1.);}`;

/**
 * Flowing silk behind the headline: green in profit, ember in loss. Renders at a
 * reduced resolution and ~30fps, and stops when off screen, hidden or when the
 * visitor prefers reduced motion. Without WebGL the CSS gradient shows instead.
 */
export function Silk({ loss, pulse }: { loss: boolean; /** Change this value to send a faster ripple through the silk. */ pulse: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const api = useRef<{ goal(v: number): void; boost(): void } | null>(null);

  useEffect(() => {
    const c = ref.current;
    const g = c?.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!c || !g) {
      if (c) c.style.display = "none";
      return;
    }
    const compile = (type: number, src: string) => {
      const s = g.createShader(type)!;
      g.shaderSource(s, src);
      g.compileShader(s);
      return s;
    };
    const p = g.createProgram()!;
    g.attachShader(p, compile(g.VERTEX_SHADER, VERT));
    g.attachShader(p, compile(g.FRAGMENT_SHADER, FRAG));
    g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) {
      c.style.display = "none";
      return;
    }
    g.useProgram(p);
    const buffer = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buffer);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const loc = g.getAttribLocation(p, "a");
    g.enableVertexAttribArray(loc);
    g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
    const [ur, ut, um] = ["r", "t", "m"].map((n) => g.getUniformLocation(p, n));

    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let time = 20;
    let mood: number | null = null;
    let goal = 1;
    let speed = 1;
    let visible = true;
    let raf = 0;
    let last = 0;
    const draw = () => {
      g.viewport(0, 0, c.width, c.height);
      g.uniform2f(ur, c.width, c.height);
      g.uniform1f(ut, time);
      g.uniform1f(um, mood ?? goal);
      g.drawArrays(g.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      if (now - last > 30) {
        const dt = Math.min(now - last, 60) / 1000;
        last = now;
        time += dt * speed;
        speed += (1 - speed) * 0.03;
        mood = (mood ?? goal) + (goal - (mood ?? goal)) * 0.09;
        draw();
      }
      raf = requestAnimationFrame(loop);
    };
    const kick = () => {
      if (still.matches) {
        mood = goal;
        draw();
      } else if (!raf && visible) raf = requestAnimationFrame(loop);
    };
    const size = new ResizeObserver(() => {
      if (!c.clientWidth) return;
      c.width = Math.ceil(c.clientWidth * 0.6);
      c.height = Math.ceil(c.clientHeight * 0.6);
      draw();
      kick();
    });
    size.observe(c);
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      kick();
    });
    seen.observe(c);
    document.addEventListener("visibilitychange", kick);
    api.current = {
      goal: (v) => {
        goal = v;
        kick();
      },
      boost: () => {
        if (!still.matches) speed = 5;
        kick();
      },
    };
    return () => {
      api.current = null;
      cancelAnimationFrame(raf);
      size.disconnect();
      seen.disconnect();
      document.removeEventListener("visibilitychange", kick);
      g.deleteBuffer(buffer);
      g.deleteProgram(p);
    };
  }, []);

  useEffect(() => api.current?.goal(loss ? 0 : 1), [loss]);
  useEffect(() => api.current?.boost(), [pulse]);

  return <canvas ref={ref} aria-hidden />;
}
