"use client";

import { useEffect, useRef } from "react";

/**
 * The Atrium sky (visual plan Phase 2 — the Atrium).
 *
 * "The institute at night" seen through the atrium skylight: the proven
 * aurora-field shader (InspirationHero's single fullscreen quad), quieted
 * and extended with a horizon line and a building silhouette whose tiny
 * windows glow — a few of them flickering slowly, like someone still
 * working. Pointer parallax becomes "looking around the atrium."
 *
 * House rules from the visual plan: one raw single-quad shader, no scene
 * graph; DPR capped at 1.5; rendering pauses when the tab hides or the
 * canvas scrolls off-screen; prefers-reduced-motion renders one static
 * frame (which is also the poster). Without WebGL the CSS gradient behind
 * shows and the room simply has a painted sky.
 */
export function AtriumSky() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false });
    if (!gl) return; // graceful fallback: the painted sky below shows

    const vert = `
      attribute vec2 p;
      void main() { gl_Position = vec4(p, 0.0, 1.0); }
    `;

    const frag = `
      precision mediump float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform vec2 u_pointer;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        // Values go through locals: some GLSL drivers (WebKit's) mis-resolve
        // nested calls used directly as mix() arguments.
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / u_res.xy;
        // Looking around the atrium: the whole scene shifts against the eye.
        vec2 pointer = (u_pointer - 0.5) * vec2(0.10, 0.05);
        vec2 p = uv * vec2(u_res.x / u_res.y, 1.0) + pointer;

        float t = u_time * 0.05;

        // -- The skylight sky: quiet aurora bands, dimmer than the hall's --
        float band1 = fbm(p * 1.5 + vec2(t * 0.6, -t * 0.35));
        float band2 = fbm(p * 2.6 + vec2(-t * 0.45, t * 0.5) + band1);
        vec3 navy   = vec3(0.047, 0.090, 0.169);  // #0c172b
        vec3 indigo = vec3(0.224, 0.310, 0.490);  // #394f7d
        vec3 gold   = vec3(0.722, 0.545, 0.239);  // #b88b3d
        vec3 glow   = vec3(0.839, 0.694, 0.416);  // #d6b16a

        float ridge = smoothstep(0.30, 0.78, band1 * 0.55 + band2 * 0.45);
        vec3 col = mix(navy * 0.85, indigo, ridge * 0.8);
        col = mix(col, gold, smoothstep(0.58, 0.96, band2) * 0.30);

        // Sparse stars through the glass
        vec2 sc = uv + pointer * 0.3;
        vec2 cellA = floor(sc * 46.0);
        float starA = step(0.988, hash(cellA)) * (1.0 - smoothstep(0.0, 0.12, length(fract(sc * 46.0) - 0.5)));
        col += glow * starA * 0.30;

        // -- The horizon and the building across the way --
        float horizon = 0.66 - pointer.y * 0.05;
        if (uv.y < horizon) {
          float depth = (horizon - uv.y) / max(horizon, 0.001);
          vec3 wall = mix(vec3(0.055, 0.085, 0.15), vec3(0.024, 0.043, 0.078), smoothstep(0.0, 0.5, depth));
          col = wall;

          // A grid of tiny windows; a steady few glow, and one or two of
          // those flicker slowly — the night staff, still working.
          vec2 wg = vec2(uv.x * (u_res.x / u_res.y) * 84.0, (uv.y - (horizon - 0.16)) * 300.0);
          vec2 wcell = floor(wg);
          vec2 wlocal = fract(wg);
          float inWindow = step(0.22, wlocal.x) * step(wlocal.x, 0.78)
                         * step(0.28, wlocal.y) * step(wlocal.y, 0.82);
          float occupied = step(0.925, hash(wcell + 31.7));
          float lamp = 0.80 + 0.20 * vnoise(wcell * 0.7 + vec2(t * 0.8, 0.0));
          float inBand = step(horizon - 0.16, uv.y);
          col = mix(col, glow, inWindow * occupied * inBand * lamp * 0.85);
        }

        // The horizon itself carries a faint wash of light.
        col += glow * smoothstep(0.010, 0.0, abs(uv.y - horizon)) * 0.22;

        // Soft vignette so the slider above stays readable.
        float vig = smoothstep(1.25, 0.4, length(uv - vec2(0.5, 0.42)));
        col = mix(col * 0.75, col, vig);

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compile(type: number, src: string): WebGLShader | null {
      const sh = gl!.createShader(type);
      if (!sh) return null;
      gl!.shaderSource(sh, src);
      gl!.compileShader(sh);
      if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) {
        // The room keeps its painted-sky fallback; surface why in dev.
        console.warn("AtriumSky shader:", gl!.getShaderInfoLog(sh));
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
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn("AtriumSky link:", gl.getProgramInfoLog(prog));
      return;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_res");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uPointer = gl.getUniformLocation(prog, "u_pointer");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0.5, y: 0.5 };
    const targetPointer = { x: 0.5, y: 0.5 };

    function resize() {
      if (!canvas || !gl) return;
      // GL budget rule: DPR capped at 1.5.
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

    resize();
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
    canvas.addEventListener("pointermove", movePointer);
    canvas.addEventListener("pointerleave", resetPointer);

    // Candlelight discipline: pause when the tab hides or the sky leaves
    // the viewport; render exactly one frame in reduced-motion.
    let visible = !document.hidden;
    let onScreen = true;
    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      onScreen = entries.some((e) => e.isIntersecting);
      schedule();
    });
    io.observe(canvas);
    const onVisibility = () => {
      visible = !document.hidden;
      schedule();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const start = performance.now();
    function draw(now: number) {
      if (!gl) return;
      pointer.x += (targetPointer.x - pointer.x) * 0.055;
      pointer.y += (targetPointer.y - pointer.y) * 0.055;
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform2f(uPointer, pointer.x, pointer.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    function schedule() {
      cancelAnimationFrame(raf);
      if (reduced) {
        draw(start + 16);
        return;
      }
      if (visible && onScreen) raf = requestAnimationFrame(frame);
    }
    function frame(now: number) {
      draw(now);
      raf = requestAnimationFrame(frame);
    }
    schedule();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.removeEventListener("pointermove", movePointer);
      canvas.removeEventListener("pointerleave", resetPointer);
      // Never loseContext here — React's dev double-mount reuses the canvas
      // element and its singleton WebGL context (same rule as InspirationHero).
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="absolute inset-0 h-full w-full"
      style={{ background: "linear-gradient(180deg, #0c172b 0%, #1c2c49 58%, #060c18 66%, #0c172b 100%)" }}
    />
  );
}
