// faint dots drifting up behind the home page, in the selected track's color. square,
// like the dots the covers are drawn in. only on the big layout, and still for reduced motion
// (the stylesheet hides the canvas then).

type Dot = { x: number; y: number; size: number; speed: number; sway: number; phase: number; alpha: number };

export function startDrift(canvas: HTMLCanvasElement, still: MediaQueryList) {
  const context = canvas.getContext("2d");
  const shown = matchMedia("(min-width: 760px) and (min-height: 540px)");
  let dots: Dot[] = [];
  let width = 0;
  let height = 0;
  let ratio = 1;
  const rgb = [255, 95, 162];
  const goal = [...rgb];
  let last = 0;
  let running = false;

  function fill() {
    ratio = Math.min(2, devicePixelRatio || 1);
    width = innerWidth;
    height = innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const count = Math.round((width * height) / 22000);
    dots = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() < 0.2 ? 6 : Math.random() < 0.5 ? 4 : 3,
      speed: 6 + Math.random() * 10,
      sway: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.2 + Math.random() * 0.25,
    }));
  }

  function frame(now: number) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    // ease toward the new color as the page's own colors fade over
    for (let i = 0; i < 3; i++) rgb[i] += (goal[i] - rgb[i]) * Math.min(1, dt * 6);
    context!.setTransform(ratio, 0, 0, ratio, 0, 0);
    context!.clearRect(0, 0, width, height);
    context!.fillStyle = `rgb(${rgb.map(Math.round).join(",")})`;
    const time = now / 1000;
    for (const dot of dots) {
      dot.y -= dot.speed * dt;
      if (dot.y < -8) {
        dot.y = height + 8;
        dot.x = Math.random() * width;
      }
      const x = dot.x + Math.sin(time * 0.5 + dot.phase) * dot.sway;
      context!.globalAlpha = dot.alpha;
      context!.fillRect(Math.round(x), Math.round(dot.y), dot.size, dot.size);
    }
    requestAnimationFrame(frame);
  }

  function update() {
    const run = Boolean(context) && shown.matches && !still.matches;
    if (run && !running) {
      running = true;
      fill();
      last = performance.now();
      requestAnimationFrame(frame);
    }
    if (!run) running = false;
  }

  update();
  shown.addEventListener("change", update);
  still.addEventListener("change", update);
  window.addEventListener("resize", () => running && fill());

  return {
    color(hex: string) {
      const value = parseInt(hex.slice(1), 16);
      goal[0] = (value >> 16) & 255;
      goal[1] = (value >> 8) & 255;
      goal[2] = value & 255;
    },
  };
}
