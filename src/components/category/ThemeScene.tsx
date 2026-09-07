"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Lightweight Three.js hero scenes, one per immersive category.
 * Rendered only on the client (dynamic import, ssr:false), paused whenever
 * scrolled out of view or when the user prefers reduced motion.
 */
export default function ThemeScene({ scene }: { scene: "gaming" | "space" }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const width = () => host.clientWidth || 1;
    const height = () => host.clientHeight || 1;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width(), height());
    host.appendChild(renderer.domElement);

    const world = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, width() / height(), 0.1, 400);

    const disposables: { dispose(): void }[] = [];
    const track = <T extends { dispose(): void }>(x: T): T => {
      disposables.push(x);
      return x;
    };

    if (scene === "gaming") {
      // Neon synthwave grid + wireframe torus knot.
      camera.position.set(0, 3.2, 9);
      camera.lookAt(0, 0.4, 0);

      const grid = new THREE.GridHelper(60, 46, 0x22d3ee, 0x1e3a8a);
      grid.position.y = -1.4;
      world.add(grid);

      const geo = track(new THREE.TorusKnotGeometry(1.5, 0.42, 140, 20));
      const mat = track(
        new THREE.MeshBasicMaterial({ color: 0xf472b6, wireframe: true, transparent: true, opacity: 0.85 }),
      );
      const knot = new THREE.Mesh(geo, mat);
      knot.position.set(0, 1.6, 0);
      world.add(knot);

      const glow = track(
        new THREE.MeshBasicMaterial({ color: 0x60a5fa, wireframe: true, transparent: true, opacity: 0.28 }),
      );
      const knot2 = new THREE.Mesh(geo, glow);
      knot2.position.copy(knot.position);
      knot2.scale.setScalar(1.22);
      world.add(knot2);

      let visible = true;
      const io = new IntersectionObserver((entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      });
      io.observe(host);

      let raf = 0;
      const clock = new THREE.Clock();
      const animate = () => {
        raf = requestAnimationFrame(animate);
        if (!visible) return;
        const t = clock.getElapsedTime();
        knot.rotation.x = t * 0.45;
        knot.rotation.y = t * 0.6;
        knot2.rotation.copy(knot.rotation);
        knot2.rotation.y = -t * 0.35;
        camera.position.x = Math.sin(t * 0.22) * 1.4;
        camera.lookAt(0, 1.2, 0);
        renderer.render(world, camera);
      };

      const onResize = () => {
        camera.aspect = width() / height();
        camera.updateProjectionMatrix();
        renderer.setSize(width(), height());
      };
      window.addEventListener("resize", onResize);

      if (reduced) {
        renderer.render(world, camera);
      } else {
        animate();
      }

      return () => {
        cancelAnimationFrame(raf);
        io.disconnect();
        window.removeEventListener("resize", onResize);
        disposables.forEach((d) => d.dispose());
        grid.geometry.dispose();
        renderer.dispose();
        host.removeChild(renderer.domElement);
      };
    }

    // Space: drifting starfield + wireframe ringed planet.
    camera.position.set(0, 0, 14);

    const starCount = reduced ? 400 : 900;
    const positions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 50;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60 - 10;
    }
    const starGeo = track(new THREE.BufferGeometry());
    starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const starMat = track(
      new THREE.PointsMaterial({ color: 0xbae6fd, size: 0.16, transparent: true, opacity: 0.9 }),
    );
    const stars = new THREE.Points(starGeo, starMat);
    world.add(stars);

    const planetGeo = track(new THREE.IcosahedronGeometry(3.4, 2));
    const planetMat = track(
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, wireframe: true, transparent: true, opacity: 0.5 }),
    );
    const planet = new THREE.Mesh(planetGeo, planetMat);
    planet.position.set(3.6, 0.4, -4);
    world.add(planet);

    const ringGeo = track(new THREE.TorusGeometry(5.2, 0.045, 2, 90));
    const ringMat = track(
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.55 }),
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(planet.position);
    ring.rotation.x = Math.PI / 2.4;
    world.add(ring);

    let visible = true;
    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    io.observe(host);

    let raf = 0;
    const clock = new THREE.Clock();
    const animate = () => {
      raf = requestAnimationFrame(animate);
      if (!visible) return;
      const t = clock.getElapsedTime();
      stars.rotation.y = t * 0.014;
      planet.rotation.y = t * 0.22;
      ring.rotation.z = t * 0.1;
      renderer.render(world, camera);
    };

    const onResize = () => {
      camera.aspect = width() / height();
      camera.updateProjectionMatrix();
      renderer.setSize(width(), height());
    };
    window.addEventListener("resize", onResize);

    if (reduced) {
      renderer.render(world, camera);
    } else {
      animate();
    }

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", onResize);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, [scene]);

  return <div ref={hostRef} className="absolute inset-0" aria-hidden />;
}
