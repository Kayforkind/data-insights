"use client";

import { useEffect, useRef } from "react";

/**
 * WebGL shader hero: an animated aurora field rendered on a raw canvas —
 * no three.js, no deps, one fullscreen quad with a fragment shader. The
 * palette reads from the page's gold/navy theme so light and dark modes both
 * look intentional. Respects prefers-reduced-motion by rendering one frame.
 */
export function InspirationHero({ intensity = 1 }: { intensity?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false });
    if (!gl) return; // graceful fallback: the CSS gradient behind shows

    const vert = `
      attribute vec2 p;
      void main() { gl_Position = vec4(p, 0.0, 1.0); }
    `;

    const frag = `
      precision mediump float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform float u_intensity;
      uniform vec2 u_pointer;

      // Simplex-ish noise (value noise with smooth interpolation)
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        // Values go through locals: some GLSL drivers (WebKit's) mis-resolve
        // nested calls used directly as mix() arguments, and treat noise* as
        // a reserved built-in family — hence the v- prefix.
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * vnoise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      float starLayer(vec2 uv, float scale) {
        vec2 cell = floor(uv * scale);
        vec2 local = fract(uv * scale) - 0.5;
        float seed = hash(cell);
        float point = 1.0 - smoothstep(0.0, 0.13, length(local));
        return step(0.986, seed) * point;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / u_res.xy;
        vec2 pointer = (u_pointer - 0.5) * vec2(0.12, 0.08);
        vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) + pointer;

        float t = u_time * 0.06;

        // Layered aurora bands
        float band1 = fbm(p * 1.6 + vec2(t * 0.7, -t * 0.4));
        float band2 = fbm(p * 2.8 + vec2(-t * 0.5, t * 0.6) + band1);
        float band3 = fbm(p * 4.5 + vec2(t * 0.3, t * 0.2) + band2 * 0.6);

        // Gold/navy palette matching the site theme
        vec3 navy  = vec3(0.043, 0.090, 0.169);   // #0c172b
        vec3 indigo= vec3(0.224, 0.310, 0.490);   // #394f7d
        vec3 gold  = vec3(0.722, 0.545, 0.239);   // #b88b3d
        vec3 glow  = vec3(0.839, 0.694, 0.416);   // #d6b16a

        float ridge = smoothstep(0.35, 0.75, band1 * 0.55 + band2 * 0.45);
        vec3 col = mix(navy, indigo, ridge);
        col = mix(col, gold, smoothstep(0.55, 0.95, band2) * 0.55);
        col += glow * pow(band3, 3.0) * 0.35 * u_intensity;

        // A sparse constellation responds to the pointer without competing
        // with the typography layered above the canvas.
        float stars = starLayer(uv + pointer * 0.25, 42.0)
          + starLayer(uv - pointer * 0.4, 83.0) * 0.65;
        col += glow * stars * (0.32 + u_intensity * 0.28);

        // Soft vignette so text stays readable on top
        float vig = smoothstep(1.2, 0.35, length(uv - vec2(0.5, 0.45)));
        col = mix(col * 0.72, col, vig);

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compile(type: number, src: string): WebGLShader | null {
      const sh = gl!.createShader(type);
      if (!sh) return null;
      gl!.shaderSource(sh, src);
      gl!.compileShader(sh);
      if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) {
        gl!.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, vert);
    const fs = compile(gl.FRAGMENT_SHADER, frag);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    // Fullscreen triangle strip
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_res");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uInt = gl.getUniformLocation(prog, "u_intensity");
    const uPointer = gl.getUniformLocation(prog, "u_pointer");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0.5, y: 0.5 };
    const targetPointer = { x: 0.5, y: 0.5 };

    function resize() {
      if (!canvas || !gl) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);
      if (canvas.width === pw && canvas.height === ph) return;
      canvas.width = pw;
      canvas.height = ph;
      gl.viewport(0, 0, pw, ph);
      gl.uniform2f(uRes, pw, ph);
      gl.uniform1f(uInt, intensity);
      gl.uniform2f(uPointer, pointer.x, pointer.y);
    }

    function movePointer(event: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetPointer.x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      targetPointer.y = Math.max(0, Math.min(1, 1 - (event.clientY - rect.top) / rect.height));
    }

    function resetPointer() {
      targetPointer.x = 0.5;
      targetPointer.y = 0.5;
    }

    // Layout can settle after mount (fonts, hydration) — observe the canvas
    // itself so the buffer is never a 0x0 stub that silently draws nothing.
    resize();
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointermove", movePointer);
    canvas.addEventListener("pointerleave", resetPointer);

    let raf = 0;
    const start = performance.now();
    function frame(now: number) {
      if (!gl) return;
      pointer.x += (targetPointer.x - pointer.x) * 0.055;
      pointer.y += (targetPointer.y - pointer.y) * 0.055;
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform2f(uPointer, pointer.x, pointer.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!reduced) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointermove", movePointer);
      canvas.removeEventListener("pointerleave", resetPointer);
      // NOTE: never call loseContext here — a canvas's WebGL context is a
      // singleton, and React's dev double-mount reuses the same element, so
      // killing it would leave the remount with a permanently dead context.
      // The canvas is garbage-collected with the component.
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="absolute inset-0 h-full w-full"
      style={{ background: "linear-gradient(135deg, #0c172b 0%, #394f7d 55%, #b88b3d 130%)" }}
    />
  );
}
