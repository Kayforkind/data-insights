"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef } from "react";

export type ConstellationStar = {
  topic: string;
  momentum: number;
  color: string; // hex, e.g. "#d4a64a"
};

const MAX_STARS = 16;
const MAX_EDGES = 24;
const MAX_MOMENTUM = 5; // the momentum scale's ceiling — the declared dial scale

/**
 * The constellation (visual plan Phase 5 — the Observatory; GL inventory #3).
 *
 * The one surface in the building where the shader carries data, so it gets
 * the plan's honesty rule in full: every star is a real tracked topic, its
 * brightness and size are the topic's real momentum on the declared 0–5×
 * scale, and every line is a real correlation — two topics that genuinely
 * co-occur in the same archived stories (server-computed, ≥2 shared
 * stories). Positions are seeded from the topic name, so the sky is stable
 * across visits, never random per render.
 *
 * The legend below the canvas carries the actual numbers; the sky is the
 * map, the legend is the data. Budget rules: single quad, DPR 1.5, paused
 * when hidden or off-screen, one static frame under reduced-motion.
 */
export function Constellation({
  stars,
  edges,
}: {
  stars: ConstellationStar[];
  edges: [number, number][];
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Deterministic positions from the topic name — same sky every visit.
  const positions = useMemo(() => {
    const hash = (s: string) => {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return (h >>> 0) / 4294967296;
    };
    return stars.map((s) => ({
      x: 0.09 + 0.82 * hash(s.topic),
      y: 0.24 + 0.56 * hash(`${s.topic}|y`),
    }));
  }, [stars]);

  // Collision-nudged pill anchors (top 8 stars) so adjacent topic labels never
  // overlap or clip on desktop or tablet widths.
  const labelLayout = useMemo(() => {
    const top = stars.slice(0, 8);
    const boxes = top.map((s, i) => {
      const p = positions[i] ?? { x: 0.5, y: 0.5 };
      const x = Math.min(0.84, Math.max(0.16, p.x));
      // Start centered slightly above the star in CSS top-down coordinates.
      const y = Math.min(0.90, Math.max(0.08, 1 - p.y - 0.055));
      const hw = Math.min(0.22, 0.045 + s.topic.length * 0.0055);
      const hh = 0.055;
      return { x, y, hw, hh };
    });

    for (let iter = 0; iter < 10; iter++) {
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minX = a.hw + b.hw;
          const minY = a.hh + b.hh;
          if (Math.abs(dx) < minX && Math.abs(dy) < minY) {
            const pushY = minY - Math.abs(dy) + 0.015;
            const roomDown = 0.91 - b.y;
            const roomUp = b.y - 0.08;
            const goDown = dy > 0 ? roomDown >= pushY : roomUp < pushY;
            b.y = Math.min(0.91, Math.max(0.08, b.y + (goDown ? pushY : -pushY)));
            const dirX = dx >= 0 ? 1 : -1;
            b.x = Math.min(0.84, Math.max(0.16, b.x + dirX * 0.025));
          }
        }
      }
    }
    return boxes;
  }, [stars, positions]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) return; // the legend below still carries the full data

    const count = Math.min(stars.length, MAX_STARS);
    const edgeCount = Math.min(edges.length, MAX_EDGES);
    const pos = new Float32Array(MAX_STARS * 2);
    const mag = new Float32Array(MAX_STARS);
    const col = new Float32Array(MAX_STARS * 3);
    // Edge geometry is precomputed on the CPU: GLSL ES 1.00 forbids dynamic
    // indexing of uniform arrays (u_pos[u_edge[e]]) — so the shader receives
    // each edge's endpoints as a vec4 and its brightness as a float.
    const edgePos = new Float32Array(MAX_EDGES * 4);
    const edgeMag = new Float32Array(MAX_EDGES);
    for (let i = 0; i < count; i++) {
      pos[i * 2] = positions[i].x;
      pos[i * 2 + 1] = positions[i].y;
      mag[i] = Math.min(1, stars[i].momentum / MAX_MOMENTUM);
      const hex = stars[i].color.replace("#", "");
      col[i * 3] = parseInt(hex.slice(0, 2), 16) / 255;
      col[i * 3 + 1] = parseInt(hex.slice(2, 4), 16) / 255;
      col[i * 3 + 2] = parseInt(hex.slice(4, 6), 16) / 255;
    }
    for (let i = 0; i < edgeCount; i++) {
      const [a, b] = edges[i];
      edgePos[i * 4] = positions[a].x;
      edgePos[i * 4 + 1] = positions[a].y;
      edgePos[i * 4 + 2] = positions[b].x;
      edgePos[i * 4 + 3] = positions[b].y;
      edgeMag[i] = Math.min(mag[a], mag[b]);
    }

    const vert = `
      attribute vec2 p;
      void main() { gl_Position = vec4(p, 0.0, 1.0); }
    `;

    const frag = `
      precision mediump float;
      uniform vec2 u_res;
      uniform float u_time;
      uniform vec2 u_pointer;
      uniform int u_starCount;
      uniform int u_edgeCount;
      uniform vec2 u_pos[${MAX_STARS}];
      uniform float u_mag[${MAX_STARS}];
      uniform vec3 u_col[${MAX_STARS}];
      uniform vec4 u_edges[${MAX_EDGES}];
      uniform float u_edgeMag[${MAX_EDGES}];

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

      // Faint background stars — scenery, carrying no data.
      float starLayer(vec2 uv, float scale, float seed) {
        vec2 cell = floor(uv * scale + seed);
        vec2 local = fract(uv * scale + seed) - 0.5;
        float point = 1.0 - smoothstep(0.0, 0.12, length(local));
        return step(0.992, hash(cell)) * point;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / u_res.xy;
        vec2 look = (u_pointer - 0.5) * 0.025;

        // Deep observatory night.
        vec3 col = vec3(0.039, 0.075, 0.145);
        col += vec3(0.10, 0.13, 0.22) * vnoise(uv * 3.0) * 0.35;
        col += vec3(0.839, 0.694, 0.416) * starLayer(uv + look * 0.4, 60.0, 3.1) * 0.35;
        col += vec3(0.839, 0.694, 0.416) * starLayer(uv - look * 0.7, 110.0, 7.7) * 0.22;

        // Correlation edges — real co-occurrence, drawn faint. Endpoints and
        // brightness arrive precomputed (vec4 = a.xy, b.zw).
        for (int e = 0; e < ${MAX_EDGES}; e++) {
          if (e >= u_edgeCount) break;
          vec4 edge = u_edges[e];
          vec2 pa = (edge.xy + look) * u_res;
          vec2 pb = (edge.zw + look) * u_res;
          vec2 ppx = gl_FragCoord.xy;
          vec2 ab = pb - pa;
          float t = clamp(dot(ppx - pa, ab) / max(dot(ab, ab), 1.0), 0.0, 1.0);
          float dist = length(ppx - (pa + ab * t));
          float strength = 0.35 + 0.65 * u_edgeMag[e];
          float line = (1.0 - smoothstep(0.0, 1.4, dist)) * 0.16 * strength;
          col += vec3(0.839, 0.694, 0.416) * line;
        }

        // The topic stars — brightness and size are real momentum.
        for (int i = 0; i < ${MAX_STARS}; i++) {
          if (i >= u_starCount) break;
          vec2 sPos = (u_pos[i] + look) * u_res;
          float d = distance(gl_FragCoord.xy, sPos);
          float m = u_mag[i];
          // Slow honest twinkle: +-6%, well under 1Hz.
          float twinkle = 1.0 + 0.06 * sin(u_time * 0.5 + float(i) * 1.7);
          float halo = exp(-d * d * (2.2 + 6.0 * m)) * (0.22 + 0.55 * m) * twinkle;
          float core = (1.0 - smoothstep(0.0, 1.5 + 2.5 * m, d)) * (0.5 + 0.5 * m);
          col += u_col[i] * (halo + core);
        }

        // Vignette.
        float vig = smoothstep(1.25, 0.4, length(uv - vec2(0.5, 0.5)));
        col = mix(col * 0.8, col, vig);

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    function compile(type: number, src: string): WebGLShader | null {
      const sh = gl!.createShader(type);
      if (!sh) return null;
      gl!.shaderSource(sh, src);
      gl!.compileShader(sh);
      if (!gl!.getShaderParameter(sh, gl!.COMPILE_STATUS)) {
        console.warn("Constellation shader:", gl!.getShaderInfoLog(sh));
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
      console.warn("Constellation link:", gl.getProgramInfoLog(prog));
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
    const uStarCount = gl.getUniformLocation(prog, "u_starCount");
    const uEdgeCount = gl.getUniformLocation(prog, "u_edgeCount");
    const uPos = gl.getUniformLocation(prog, "u_pos");
    const uMag = gl.getUniformLocation(prog, "u_mag");
    const uCol = gl.getUniformLocation(prog, "u_col");
    const uEdges = gl.getUniformLocation(prog, "u_edges");
    const uEdgeMag = gl.getUniformLocation(prog, "u_edgeMag");

    gl.uniform1i(uStarCount, count);
    gl.uniform1i(uEdgeCount, edgeCount);
    gl.uniform2fv(uPos, pos);
    gl.uniform1fv(uMag, mag);
    gl.uniform3fv(uCol, col);
    gl.uniform4fv(uEdges, edgePos);
    gl.uniform1fv(uEdgeMag, edgeMag);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pointer = { x: 0.5, y: 0.5 };
    const targetPointer = { x: 0.5, y: 0.5 };

    function resize() {
      if (!canvas || !gl) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;
      const pw = Math.min(Math.round(w * dpr), 4096);
      const ph = Math.min(Math.round(h * dpr), 4096);
      if (canvas.width === pw && canvas.height === ph) return;
      canvas.width = pw;
      canvas.height = ph;
      gl.viewport(0, 0, pw, ph);
      gl.uniform2f(uRes, pw, ph);
    }

    function movePointer(event: PointerEvent) {
      const rect = canvas!.getBoundingClientRect();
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
    canvas.addEventListener("pointermove", movePointer);
    canvas.addEventListener("pointerleave", resetPointer);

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
    const draw = (now: number) => {
      if (!gl) return;
      pointer.x += (targetPointer.x - pointer.x) * 0.04;
      pointer.y += (targetPointer.y - pointer.y) * 0.04;
      gl.uniform1f(uTime, (now - start) / 1000);
      gl.uniform2f(uPointer, pointer.x, pointer.y);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const frame = (now: number) => {
      draw(now);
      raf = requestAnimationFrame(frame);
    };
    function schedule() {
      cancelAnimationFrame(raf);
      if (reduced) {
        draw(start + 16);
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
      canvas.removeEventListener("pointermove", movePointer);
      canvas.removeEventListener("pointerleave", resetPointer);
    };
  }, [stars, edges, positions]);

  return (
    <div className="relative h-[340px] w-full overflow-hidden sm:h-[420px]">
      <canvas
        ref={canvasRef}
        aria-hidden
        className="block h-full w-full cursor-crosshair"
        style={{ background: "#0a1322" }}
      />
      <div className="pointer-events-none absolute inset-0">
        {stars.slice(0, 8).map((s, i) => {
          const layout = labelLayout[i];
          if (!layout) return null;
          const slug = s.topic.toLowerCase().replace(/[^a-z0-9]+/g, "-");
          return (
            <Link
              key={s.topic}
              href={`/topics/${slug}`}
              prefetch={false}
              style={{
                left: `${(layout.x * 100).toFixed(2)}%`,
                top: `${(layout.y * 100).toFixed(2)}%`,
              }}
              className="pointer-events-auto absolute max-w-[165px] -translate-x-1/2 -translate-y-1/2 truncate whitespace-nowrap rounded-sm border border-white/15 bg-[#0a1322]/85 px-1.5 py-0.5 text-[9.5px] font-medium text-[#e8e6df] backdrop-blur-sm transition hover:z-10 hover:border-gold hover:text-gold sm:max-w-none sm:text-[10px]"
            >
              <span
                className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle"
                style={{ background: s.color }}
              />
              {s.topic} <span className="tnum text-[#b8bdc9]">{s.momentum.toFixed(1)}×</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
