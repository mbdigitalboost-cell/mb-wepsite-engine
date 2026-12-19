"use client";

import { useEffect, useRef } from "react";

/**
 * [kibrisfile] Giriş animasyonu: dört kenarından gerilmiş bir file. Sayfa açılınca
 * bir top fileye çarpar, file esner ve topu tutar; sonra file imlece tepki verir.
 * Fizik: Verlet noktaları + komşu yay kısıtları. Hareket azaltma tercihinde file
 * hareketsiz çizilir. Sekme görünmezken ya da bölüm ekran dışındayken çizim durur.
 */
export function NetHero() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let rest = 0;
    let px: Float32Array = new Float32Array(0);
    let py: Float32Array = new Float32Array(0);
    let ox: Float32Array = new Float32Array(0);
    let oy: Float32Array = new Float32Array(0);
    let hx: Float32Array = new Float32Array(0);
    let hy: Float32Array = new Float32Array(0);
    let pinned: Uint8Array = new Uint8Array(0);
    const pointer = { x: -9999, y: -9999, active: false };
    const ball = { x: 0, y: 0, vx: 0, vy: 0, r: 0, state: "wait" as "wait" | "fly" | "held" | "gone", t: 0 };
    let raf = 0;
    let visible = true;
    let started = 0;

    const idx = (c: number, r: number) => r * cols + c;

    function build() {
      const rect = canvas!.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      rest = w < 520 ? 26 : 34;
      // Fileyi 45° döndürülmüş kare gözlerle kur: noktalar çapraz ızgarada.
      cols = Math.ceil(w / rest) + 3;
      rows = Math.ceil(h / rest) + 3;
      const n = cols * rows;
      px = new Float32Array(n);
      py = new Float32Array(n);
      ox = new Float32Array(n);
      oy = new Float32Array(n);
      hx = new Float32Array(n);
      hy = new Float32Array(n);
      pinned = new Uint8Array(n);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = idx(c, r);
          const x = (c - 1) * rest;
          const y = (r - 1) * rest;
          px[i] = ox[i] = hx[i] = x;
          py[i] = oy[i] = hy[i] = y;
          pinned[i] = c === 0 || r === 0 || c === cols - 1 || r === rows - 1 ? 1 : 0;
        }
      }
      ball.r = Math.max(16, Math.min(w, h) * 0.045);
    }

    function launch() {
      ball.state = "fly";
      ball.x = -ball.r * 2;
      ball.y = h * 0.2;
      ball.vx = w * 0.016 + 6;
      ball.vy = -1.5;
      ball.t = 0;
    }

    function step() {
      const n = cols * rows;
      // Verlet: sönümlü hareket + yuvaya dönüş (gergin file hissi).
      for (let i = 0; i < n; i++) {
        if (pinned[i]) continue;
        const vx = (px[i] - ox[i]) * 0.9;
        const vy = (py[i] - oy[i]) * 0.9;
        ox[i] = px[i];
        oy[i] = py[i];
        px[i] += vx + (hx[i] - px[i]) * 0.012;
        py[i] += vy + (hy[i] - py[i]) * 0.012;
      }
      // İmleç ve top noktaları iter.
      const pushers: Array<[number, number, number, number]> = [];
      if (pointer.active) pushers.push([pointer.x, pointer.y, 80, 0.3]);
      if (ball.state === "fly" || ball.state === "held") pushers.push([ball.x, ball.y, ball.r + 22, 1]);
      for (const [cx, cy, rad, k] of pushers) {
        const c0 = Math.max(1, Math.floor((cx - rad) / rest) + 1);
        const c1 = Math.min(cols - 2, Math.ceil((cx + rad) / rest) + 1);
        const r0 = Math.max(1, Math.floor((cy - rad) / rest) + 1);
        const r1 = Math.min(rows - 2, Math.ceil((cy + rad) / rest) + 1);
        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            const i = idx(c, r);
            const dx = px[i] - cx;
            const dy = py[i] - cy;
            const d = Math.hypot(dx, dy) || 0.001;
            if (d < rad) {
              // k = 1: sert temas (nokta yarıçapın dışına taşınır); k < 1: yumuşak itme.
              const f = (rad - d) * k;
              px[i] += (dx / d) * f;
              py[i] += (dy / d) * f;
            }
          }
        }
      }
      // Yay kısıtları (yatay + dikey komşular).
      for (let pass = 0; pass < 2; pass++) {
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const i = idx(c, r);
            if (c < cols - 1) relax(i, idx(c + 1, r));
            if (r < rows - 1) relax(i, idx(c, r + 1));
          }
        }
      }
      // Top: file onu yavaşlatır ve tutar.
      if (ball.state === "fly") {
        ball.t++;
        ball.vy += 0.12;
        ball.x += ball.vx;
        ball.y += ball.vy;
        if (ball.x > w * 0.28) {
          ball.vx *= 0.9;
          ball.vy *= 0.94;
        }
        if (Math.abs(ball.vx) < 0.25 && ball.x > w * 0.28) {
          ball.state = "held";
          ball.t = 0;
        }
      } else if (ball.state === "held") {
        ball.t++;
        ball.y += Math.sin(ball.t / 14) * 0.25;
        if (ball.t > 150) ball.state = "gone";
      }
    }

    function relax(a: number, b: number) {
      const dx = px[b] - px[a];
      const dy = py[b] - py[a];
      const d = Math.hypot(dx, dy) || 0.001;
      const diff = ((d - rest) / d) * 0.5;
      const ax = dx * diff;
      const ay = dy * diff;
      if (!pinned[a]) {
        px[a] += ax * (pinned[b] ? 1 : 0.5) * 2 * 0.5;
        py[a] += ay * (pinned[b] ? 1 : 0.5) * 2 * 0.5;
      }
      if (!pinned[b]) {
        px[b] -= ax * (pinned[a] ? 1 : 0.5) * 2 * 0.5;
        py[b] -= ay * (pinned[a] ? 1 : 0.5) * 2 * 0.5;
      }
    }

    function draw() {
      ctx!.clearRect(0, 0, w, h);
      ctx!.lineWidth = 1.4;
      ctx!.strokeStyle = "rgba(255,107,26,0.78)";
      ctx!.beginPath();
      // Çapraz gözler: her nokta sağ-alt ve sol-alt komşusuna bağlanır.
      for (let r = 0; r < rows - 1; r++) {
        for (let c = 0; c < cols; c++) {
          const i = idx(c, r);
          if (c < cols - 1) {
            const j = idx(c + 1, r + 1);
            ctx!.moveTo(px[i], py[i]);
            ctx!.lineTo(px[j], py[j]);
          }
          if (c > 0) {
            const j = idx(c - 1, r + 1);
            ctx!.moveTo(px[i], py[i]);
            ctx!.lineTo(px[j], py[j]);
          }
        }
      }
      ctx!.stroke();
      if (ball.state === "fly" || ball.state === "held") {
        const fade = ball.state === "held" ? Math.max(0, 1 - Math.max(0, ball.t - 110) / 40) : 1;
        ctx!.globalAlpha = fade;
        ctx!.fillStyle = "#F3F5F2";
        ctx!.beginPath();
        ctx!.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx!.fill();
        ctx!.globalAlpha = 1;
      }
    }

    function frame(now: number) {
      raf = 0;
      if (!visible) return;
      if (ball.state === "wait" && now - started > 500) launch();
      step();
      draw();
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (reduce || raf) return;
      raf = requestAnimationFrame(frame);
    }

    build();
    draw();
    started = performance.now();
    start();

    const onResize = () => {
      build();
      draw();
    };
    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.active = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= rect.width && pointer.y <= rect.height;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    const onVis = () => {
      visible = document.visibilityState === "visible" && inView;
      if (visible) start();
    };
    let inView = true;
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      onVis();
    });
    io.observe(canvas);
    window.addEventListener("resize", onResize);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={ref} className="kf-net" aria-hidden="true" />;
}
