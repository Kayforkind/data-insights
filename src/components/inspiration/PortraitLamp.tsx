"use client";

import { useEffect, useRef } from "react";

/**
 * The portrait light (visual plan Phase 3 — the Hall; GL inventory item 2).
 *
 * A small WebGL canvas laid over the induction portrait: a warm radial
 * lamplight pool with a barely-perceptible flicker — noise-driven, ±4%,
 * never faster than ~0.4Hz — and pointer parallax so the light follows the
 * visitor's eye. On mount it plays its half of the induction moment: the
 * lamp warms up over 900ms (the pool expands from the portrait), then the
 * room is still. The citation's fade-in (CSS, 400–900ms) completes the
 * sequence.
 *
 * House rules: one raw single-quad shader; DPR capped at 1.5; paused when
 * the tab hides or the canvas leaves the viewport; prefers-reduced-motion
 * renders a single static frame at full warmth. Alpha canvas + CSS screen
 * blend, so the light falls ON the portrait and black is invisible.
 */
export function PortraitLamp() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) return; // no lamp without WebGL; the portrait still hangs

    const vert = `
      attribute vec2 p;
      void main() { gl_Position = vec4(p, 0.0, 1.0); }
    `;

    const frag = `
      precision mediump float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform vec2 u_pointer;
      uniform float u_warm;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      void main() {
        vec2 px = gl_FragCoord.xy;
        vec2 c = vec2(0.5 + (u_pointer.x - 0.5) * 0.08, 0.58 - (u_pointer.y - 0.5) * 0.06) * u_res;
        float d = distance(px, c) / (u_res.y * 0.8);

        // Candle discipline: the flicker is +-4% and never faster than ~0.4Hz.
        float wobble = (vnoise(vec2(u_time * 0.5, 3.7)) - 0.5) * 0.05;
        float flicker = 1.0 + 0.04 * sin(u_time * 2.4) + wobble;

        // The induction moment: the pool expands and warms with u_warm.
        float radius = mix(0.45, 1.0, u_warm);
        float pool = exp(-d * d * (6.0 / (radius * radius)));
        vec3 lamp = vec3(0.839, 0.694, 0.416);
        float a = pool * flicker * mix(0.4, 1.0, u_warm) * 0.85;
        gl_FragColor = vec4(lamp * a, a);
      }
    `;

    function compile(type: number, src: string): WebGLShader | null {
      const sh = gl!.createShader(type);
      if (!sh) return null;
      gl!.shaderSource(sh, src);
      gl!.compileShader(sh);
      if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) {
        console.warn("PortraitLamp shader:", gl!.getShaderInfoLog(sh));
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
      console.warn("PortraitLamp link:", gl.getProgramInfoLog(prog));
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
    const uWarm = gl.getUniformLocation(prog, "u_warm");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0.5, y: 0.5 };
    const targetPointer = { x: 0.5, y: 0.5 };

    function resize() {
      if (!canvas || !gl) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5); // GL budget: DPR cap 1.5
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;
      // The canvas is a replaced element: its intrinsic size IS its bitmap, so
      // an unclamped resize feeds back through the ResizeObserver and grows
      // forever. The CSS class fixes the layout box; this clamp is the guard.
      const pw = Math.min(Math.round(w * dpr), 4096);
      const ph = Math.min(Math.round(h * dpr), 4096);
      if (canvas.width === pw && canvas.height === ph) return;
      canvas.width = pw;
      canvas.height = ph;
      gl.viewport(0, 0, pw, ph);
      gl.uniform2f(uRes, pw, ph);
    }

    // The canvas itself is pointer-transparent; the light follows the eye via
    // the frame it hangs in (the portrait image bubbles its events up).
    function movePointer(event: PointerEvent) {
      const host = canvas!.parentElement;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetPointer.x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      targetPointer.y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    }
    function resetPointer() {
      targetPointer.x = 0.5;
      targetPointer.y = 0.5;
    }

    resize();
    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);
    const host = canvas.parentElement ?? canvas;
    host.addEventListener("pointermove", movePointer);
    host.addEventListener("pointerleave", resetPointer);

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

    const INDUCTION_MS = 900; // --dur-induction; the lamp's half of the moment
    const start = performance.now();
    const draw = (now: number) => {
      if (!gl) return;
      pointer.x += (targetPointer.x - pointer.x) * 0.06;
      pointer.y += (targetPointer.y - pointer.y) * 0.06;
      const t = (now - start) / 1000;
      const raw = reduced ? 1 : Math.min(1, (now - start) / INDUCTION_MS);
      const warm = 1 - Math.pow(1 - raw, 3); // ease-out cubic
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, t);
      gl.uniform2f(uPointer, pointer.x, pointer.y);
      gl.uniform1f(uWarm, warm);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const frame = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(frame);
    };
    function schedule() {
      cancelAnimationFrame(raf);
      if (reduced) {
        draw(start + INDUCTION_MS);
        return;
      }
      if (visible && onScreen) raf = requestAnimationFrame(frame);
    }
    schedule();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      host.removeEventListener("pointermove", movePointer);
      host.removeEventListener("pointerleave", resetPointer);
      // Never loseContext here — the canvas element and its singleton WebGL
      // context survive React's dev double-mount (same rule as AtriumSky).
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute -left-8 -top-8 z-10 h-[calc(100%+4rem)] w-[calc(100%+4rem)]"
      style={{ mixBlendMode: "screen" }}
    />
  );
}
