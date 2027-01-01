import { useLayoutEffect, useRef } from 'react';

const SPEED = 0.2;
const MAX_PIXELS = 1920 * 1080 * 4;
const premul = (v, a) => [(v * a) / 65025, (v * a) / 65025, (v * a) / 65025, a / 255];
const COLOR_LIGHT = premul(0x17, 0x12);
const COLOR_DARK = premul(0xe5, 0x15);

const VERT = `#version 300 es
void main() {
  gl_Position = vec4(vec2((gl_VertexID & 1) * 4 - 1, (gl_VertexID & 2) * 2 - 1), 0., 1.);
}`;

const FRAG = `#version 300 es
precision mediump float;
uniform float u_time, u_pixelRatio;
uniform vec2 u_resolution;
uniform vec4 u_color;
out vec4 fragColor;

void main() {
  float t = .5 * u_time;
  vec2 pxUV = (gl_FragCoord.xy - .5 * u_resolution) / (2. * u_pixelRatio);
  vec2 uv = ((floor(pxUV) + .5) * 2. + .5) * .003;
  for (float i = 1.; i < 6.; i++) {
    uv.x += .6 / i * cos(i * 2.5 * uv.y + t);
    uv.y += .6 / i * cos(i * 1.5 * uv.x + t);
  }
  float shape = smoothstep(.02, 1., .15 / max(.001, abs(sin(t - uv.y - uv.x))));
  ivec2 p = ivec2(fract(pxUV / 8.) * 8.);
  int b = 0, m = 32;
  for (int i = 0; i < 3; i++, m >>= 2)
    b += ((((p.x ^ p.y) >> i) & 1) * 2 + ((p.y >> i) & 1)) * m;
  fragColor = u_color * step(.5, shape + float(b) / 64. - .5);
}`;

export default function ShaderBackground() {
  const hostRef = useRef(null);

  useLayoutEffect(() => {
    const parent = hostRef.current;
    if (!parent) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'block h-full w-full';
    parent.appendChild(canvas);

    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true });
    if (!gl) return () => canvas.remove();

    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(s));
        return null;
      }
      return s;
    };
    const program = gl.createProgram();
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return () => canvas.remove();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      return () => canvas.remove();
    }
    gl.useProgram(program);

    const uTime = gl.getUniformLocation(program, 'u_time');
    const uRes = gl.getUniformLocation(program, 'u_resolution');
    const uRatio = gl.getUniformLocation(program, 'u_pixelRatio');
    const uColor = gl.getUniformLocation(program, 'u_color');
    const dark = window.matchMedia('(prefers-color-scheme: dark)');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let frame = 0, last = performance.now(), raf = 0;
    const draw = () => {
      gl.uniform1f(uTime, frame * 0.001);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const applyTheme = () => {
      gl.uniform4fv(uColor, dark.matches ? COLOR_DARK : COLOR_LIGHT);
      draw();
    };
    const resize = () => {
      const cssW = parent.clientWidth, cssH = parent.clientHeight;
      if (!cssW || !cssH) return;
      const ratio = Math.max(window.devicePixelRatio || 1, 2);
      const rawW = Math.round(cssW * ratio), rawH = Math.round(cssH * ratio);
      const shrink = Math.min(1, Math.sqrt(MAX_PIXELS / (rawW * rawH)));
      const w = Math.round(rawW * shrink), h = Math.round(rawH * shrink);
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uRatio, w / cssW);
      draw();
    };
    const render = (now) => {
      frame += (now - last) * SPEED;
      last = now;
      draw();
      if (!document.hidden) raf = requestAnimationFrame(render);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      if (motion.matches || document.hidden) return draw();
      last = performance.now();
      raf = requestAnimationFrame(render);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(parent);
    resize();
    applyTheme();
    document.addEventListener('visibilitychange', start);
    dark.addEventListener('change', applyTheme);
    motion.addEventListener('change', start);
    start();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('visibilitychange', start);
      dark.removeEventListener('change', applyTheme);
      motion.removeEventListener('change', start);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    };
  }, []);

  return <div ref={hostRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-0" />;
}
