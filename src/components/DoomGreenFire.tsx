import React, { useEffect, useRef } from 'react';

interface DoomGreenFireProps {
  paused?: boolean;
}

/**
 * Mobile-optimized WebGL GPU Turbulent Green Fire Simulation (~12k px buffer).
 * Uses `highp float` so mobile Adreno/Mali/Apple GPUs never quantize/freeze noise over time,
 * plus IntersectionObserver + visibility gating so off-screen scrolling uses zero GPU.
 */
export const DoomGreenFire: React.FC<DoomGreenFireProps> = ({ paused = false }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || paused) return;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(140, Math.floor(rect.width * 0.56));
      canvas.height = Math.max(64, Math.floor(rect.height * 0.6));
    };
    syncSize();

    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (!gl) return;

    const vertSrc = `
      attribute vec2 a_pos;
      void main() {
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fragSrc = `
      #ifdef GL_ES
      precision highp float;
      #endif

      uniform vec2 u_res;
      uniform float u_time;

      float hash21(vec2 p) {
        p = fract(p * vec2(0.1031, 0.1030));
        p += dot(p, p.yx + 33.33);
        return fract((p.x + p.y) * p.x);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.55;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 3; i++) {
          v += amp * noise(p);
          p = rot * p * 2.07 + vec2(1.7, 3.1);
          amp *= 0.48;
        }
        return v;
      }

      void main() {
        vec2 uv = gl_FragCoord.xy / u_res;
        float aspect = u_res.x / max(u_res.y, 1.0);
        float t = mod(u_time, 3600.0);

        float wideBase = smoothstep(0.01, 0.14, uv.x) * smoothstep(0.99, 0.86, uv.x);
        float topCrown = smoothstep(0.18, 0.36, uv.x) * smoothstep(0.82, 0.64, uv.x);
        float shapeEnv = mix(wideBase, max(wideBase * 0.45, topCrown), smoothstep(0.35, 0.72, uv.y));

        float bottomFade = smoothstep(0.0, 0.14, uv.y);

        vec2 p = vec2(uv.x * aspect * 3.8, uv.y * 3.2);
        float sway = sin(uv.y * 5.5 - t * 5.2 + uv.x * 8.0) * 0.18 * uv.y;
        vec2 turb = vec2(
          fbm(p + vec2(0.0, -t * 2.7)) - 0.5,
          fbm(p + vec2(3.4, -t * 3.5)) - 0.5
        );
        vec2 qP = p + vec2(sway + turb.x * 1.45, turb.y * 0.95);
        float f1 = fbm(qP + vec2(0.0, -t * 3.4));
        float f2 = noise(qP * 2.3 + vec2(turb.y * 1.2, -t * 5.1));
        float flameField = f1 * 0.68 + f2 * 0.32;

        float heightCurve = clamp(1.0 - pow(uv.y, 0.78), 0.0, 1.0);
        float density = (heightCurve * 1.25 + 0.12) * flameField * 1.85 * shapeEnv * bottomFade;
        float flames = smoothstep(0.32, 0.88, density);

        float coreBand = smoothstep(0.04, 0.18, uv.y) * smoothstep(0.56, 0.16, uv.y) * wideBase;
        float heat = clamp(flames + coreBand * (0.42 + 0.48 * f2), 0.0, 1.3);

        vec2 spUv = vec2(uv.x * aspect * 13.0 + sin(uv.y * 6.0 - t * 4.0) * 0.4, uv.y * 9.0 - t * 6.2);
        vec2 spId = floor(spUv);
        vec2 spF = fract(spUv) - 0.5;
        float spRand = hash21(spId);
        float spark = 0.0;
        if (spRand > 0.84) {
          vec2 jitter = vec2(hash21(spId + 4.3) - 0.5, hash21(spId + 9.1) - 0.5) * 0.48;
          float d = length(spF - jitter);
          spark = smoothstep(0.20, 0.03, d) * smoothstep(0.98, 0.25, uv.y) * wideBase * 1.1;
        }

        float total = clamp(heat + spark, 0.0, 1.4);
        if (total < 0.14) discard;

        vec3 col = vec3(0.01, 0.16, 0.06);
        col = mix(col, vec3(0.02, 0.68, 0.24), smoothstep(0.16, 0.42, total));
        col = mix(col, vec3(0.0, 1.0, 0.42), smoothstep(0.38, 0.68, total));
        col = mix(col, vec3(0.92, 1.0, 0.95), smoothstep(0.72, 1.05, total));

        float alpha = smoothstep(0.14, 0.40, total) * 0.96;
        gl_FragColor = vec4(col, alpha);
      }
    `;

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, vertSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    const prog = vs && fs ? gl.createProgram() : null;
    if (!prog || !vs || !fs) return;

    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, 'a_pos');
    const uRes = gl.getUniformLocation(prog, 'u_res');
    const uTime = gl.getUniformLocation(prog, 'u_time');

    gl.useProgram(prog);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    let rafId: number | null = null;
    let isVisible = true;
    const startTs = performance.now();

    const tick = (now: number) => {
      if (!isVisible || document.hidden) {
        rafId = null;
        return;
      }
      const w = canvas.width;
      const h = canvas.height;
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, w, h);
      gl.uniform1f(uTime, (now - startTs) * 0.001);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      rafId = requestAnimationFrame(tick);
    };

    const resume = () => {
      if (isVisible && !document.hidden && rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const obs = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) resume();
      },
      { threshold: 0.01 }
    );
    obs.observe(canvas);

    window.addEventListener('resize', syncSize);
    document.addEventListener('visibilitychange', resume);
    resume();

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      obs.disconnect();
      window.removeEventListener('resize', syncSize);
      document.removeEventListener('visibilitychange', resume);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none select-none absolute -inset-x-5 -top-14 sm:-top-20 -bottom-3 w-[calc(100%+2.5rem)] h-[calc(100%+4.25rem)] sm:h-[calc(100%+5.75rem)] z-0"
    />
  );
};
