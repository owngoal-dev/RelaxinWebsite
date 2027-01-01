//
//  ShaderBackground.jsx
//  Relaxin Website
//
//  Created by Lakr233 on 7/29/26.
//  Copyright © 2026 OwnGoal Studio.
//  SPDX-License-Identifier: MIT
//

import { useEffect, useRef } from 'react';

/*
  "流动线" (Warp) background.

  Dithering shader from Paper Shaders, shape=warp, 8x8 Bayer ordered
  dithering, OwnGoal neutral palette:

    shape: warp, type: 8x8, size: 2, speed: 0.2, scale: 1
    light: front #17171724 on #fafafa
    dark:  front #e5e5e52a on #0a0a0a
*/

const COLOR_FRONT_LIGHT = '#17171712'; // neutral-900 @ ~7%
const COLOR_FRONT_DARK = '#e5e5e515'; // neutral-200 @ ~8%
const SPEED = 0.2;
const UNIFORM_VALUES = {
  u_colorBack: [0, 0, 0, 0],
  u_shape: 2, // warp
  u_type: 4, // 8x8 Bayer
  u_pxSize: 2,
  u_fit: 0,
  u_scale: 1,
  u_rotation: 0,
  u_offsetX: 0,
  u_offsetY: 0,
  u_originX: 0.5,
  u_originY: 0.5,
  u_worldWidth: 0,
  u_worldHeight: 0,
};
const MIN_PIXEL_RATIO = 2;
const MAX_PIXEL_COUNT = 1920 * 1080 * 4;

const VERTEX_SHADER = `#version 300 es
precision mediump float;
in vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0., 1.);
}`;

const FRAGMENT_SHADER = `#version 300 es
precision mediump float;

uniform float u_time;

uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_originX;
uniform float u_originY;
uniform float u_worldWidth;
uniform float u_worldHeight;
uniform float u_fit;
uniform float u_scale;
uniform float u_rotation;
uniform float u_offsetX;
uniform float u_offsetY;

uniform float u_pxSize;
uniform vec4 u_colorBack;
uniform vec4 u_colorFront;
uniform float u_shape;
uniform float u_type;

out vec4 fragColor;

#define TWO_PI 6.28318530718
#define PI 3.14159265358979323846

const int bayer8x8[64] = int[64](
0, 32, 8, 40, 2, 34, 10, 42,
48, 16, 56, 24, 50, 18, 58, 26,
12, 44, 4, 36, 14, 46, 6, 38,
60, 28, 52, 20, 62, 30, 54, 22,
3, 35, 11, 43, 1, 33, 9, 41,
51, 19, 59, 27, 49, 17, 57, 25,
15, 47, 7, 39, 13, 45, 5, 37,
63, 31, 55, 23, 61, 29, 53, 21
);

float getBayerValue(vec2 uv, int size) {
  ivec2 pos = ivec2(fract(uv / float(size)) * float(size));
  int index = pos.y * size + pos.x;
  return float(bayer8x8[index]) / 64.0;
}

void main() {
  float t = .5 * u_time;

  float pxSize = u_pxSize * u_pixelRatio;
  vec2 pxSizeUV = gl_FragCoord.xy - .5 * u_resolution;
  pxSizeUV /= pxSize;
  vec2 canvasPixelizedUV = (floor(pxSizeUV) + .5) * pxSize;
  vec2 normalizedUV = canvasPixelizedUV / u_resolution;

  vec2 shapeUV = normalizedUV;

  vec2 boxOrigin = vec2(.5 - u_originX, u_originY - .5);
  vec2 givenBoxSize = vec2(u_worldWidth, u_worldHeight);
  givenBoxSize = max(givenBoxSize, vec2(1.)) * u_pixelRatio;
  float r = u_rotation * PI / 180.;
  mat2 graphicRotation = mat2(cos(r), sin(r), -sin(r), cos(r));

  float patternBoxRatio = givenBoxSize.x / givenBoxSize.y;
  vec2 boxSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );

  vec2 patternBoxSize = vec2(0.);
  // fit = none
  patternBoxSize.x = patternBoxRatio * min(boxSize.x / patternBoxRatio, boxSize.y);
  float patternWorldNoFitBoxWidth = patternBoxSize.x;
  if (u_fit == 1.) { // fit = contain
    patternBoxSize.x = patternBoxRatio * min(u_resolution.x / patternBoxRatio, u_resolution.y);
  } else if (u_fit == 2.) { // fit = cover
    patternBoxSize.x = patternBoxRatio * max(u_resolution.x / patternBoxRatio, u_resolution.y);
  }
  patternBoxSize.y = patternBoxSize.x / patternBoxRatio;
  vec2 patternWorldScale = u_resolution.xy / patternBoxSize;

  shapeUV += vec2(-u_offsetX, u_offsetY) / patternWorldScale;
  shapeUV += boxOrigin;
  shapeUV -= boxOrigin / patternWorldScale;
  shapeUV *= u_resolution.xy;
  shapeUV /= u_pixelRatio;
  if (u_fit > 0.) {
    shapeUV *= (patternWorldNoFitBoxWidth / patternBoxSize.x);
  }
  shapeUV /= u_scale;
  shapeUV = graphicRotation * shapeUV;
  shapeUV += boxOrigin / patternWorldScale;
  shapeUV -= boxOrigin;
  shapeUV += .5;

  // Warp
  shapeUV *= .003;

  for (float i = 1.0; i < 6.0; i++) {
    shapeUV.x += 0.6 / i * cos(i * 2.5 * shapeUV.y + t);
    shapeUV.y += 0.6 / i * cos(i * 1.5 * shapeUV.x + t);
  }

  float shape = .15 / max(0.001, abs(sin(t - shapeUV.y - shapeUV.x)));
  shape = smoothstep(0.02, 1., shape);

  float dithering = getBayerValue(pxSizeUV, 8) - .5;
  float res = step(.5, shape + dithering);

  vec3 fgColor = u_colorFront.rgb * u_colorFront.a;
  float fgOpacity = u_colorFront.a;
  vec3 bgColor = u_colorBack.rgb * u_colorBack.a;
  float bgOpacity = u_colorBack.a;

  vec3 color = fgColor * res;
  float opacity = fgOpacity * res;

  color += bgColor * (1. - opacity);
  opacity += bgOpacity * (1. - opacity);

  fragColor = vec4(color, opacity);
}`;

function hexToVec4(hex) {
  let h = hex.replace('#', '');
  if (h.length === 6) h += 'ff';
  return [
    parseInt(h.slice(0, 2), 16) / 255,
    parseInt(h.slice(2, 4), 16) / 255,
    parseInt(h.slice(4, 6), 16) / 255,
    parseInt(h.slice(6, 8), 16) / 255,
  ];
}

export default function ShaderBackground() {
  const hostRef = useRef(null);

  useEffect(() => {
    const parent = hostRef.current;
    if (!parent) return;

    const canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    parent.appendChild(canvas);

    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true });
    if (!gl) {
      // No WebGL2 — the page keeps its flat background color.
      canvas.remove();
      return;
    }

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(shader));
        return null;
      }
      return shader;
    };

    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_SHADER));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      canvas.remove();
      return;
    }
    gl.useProgram(program);

    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const loc = (name) => gl.getUniformLocation(program, name);
    for (const [name, value] of Object.entries(UNIFORM_VALUES)) {
      if (Array.isArray(value)) gl.uniform4fv(loc(name), value);
      else gl.uniform1f(loc(name), value);
    }
    const uTime = loc('u_time');
    const uResolution = loc('u_resolution');
    const uPixelRatio = loc('u_pixelRatio');
    const uColorFront = loc('u_colorFront');

    // Follow the system light/dark theme
    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const applyThemeColor = () => {
      gl.uniform4fv(
        uColorFront,
        hexToVec4(darkQuery.matches ? COLOR_FRONT_DARK : COLOR_FRONT_LIGHT)
      );
      draw();
    };
    darkQuery.addEventListener('change', applyThemeColor);

    const resize = () => {
      const cssW = parent.clientWidth;
      const cssH = parent.clientHeight;
      if (!cssW || !cssH) return;
      const ratio = Math.max(window.devicePixelRatio || 1, MIN_PIXEL_RATIO);
      let w = Math.round(cssW * ratio);
      let h = Math.round(cssH * ratio);
      const shrink = Math.min(1, Math.sqrt(MAX_PIXEL_COUNT) / Math.sqrt(w * h));
      w = Math.round(w * shrink);
      h = Math.round(h * shrink);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uResolution, w, h);
        gl.uniform1f(uPixelRatio, w / cssW);
        draw();
      }
    };

    let frame = 0;
    let lastTime = performance.now();
    let raf = 0;

    function draw() {
      gl.uniform1f(uTime, frame * 0.001);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    const render = (now) => {
      frame += (now - lastTime) * SPEED;
      lastTime = now;
      draw();
      if (!document.hidden) raf = requestAnimationFrame(render);
    };

    // Hold a single still frame when the visitor prefers reduced motion.
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const start = () => {
      cancelAnimationFrame(raf);
      if (motionQuery.matches) {
        draw();
        return;
      }
      lastTime = performance.now();
      raf = requestAnimationFrame(render);
    };

    const onVisibility = () => {
      if (!document.hidden) start();
      else cancelAnimationFrame(raf);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(parent);
    resize();
    applyThemeColor();
    document.addEventListener('visibilitychange', onVisibility);
    motionQuery.addEventListener('change', start);
    start();

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      darkQuery.removeEventListener('change', applyThemeColor);
      motionQuery.removeEventListener('change', start);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}
