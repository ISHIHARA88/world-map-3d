const MOTION_KEY = 'world-map-space-motion';
const backdrop = document.getElementById('spaceBackdrop');
const stars = document.getElementById('spaceStars');
const motion = document.getElementById('spaceMotionCheckbox');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

function drawStars() {
  const width = backdrop.clientWidth;
  const height = backdrop.clientHeight;
  const resolution = Math.min(window.devicePixelRatio || 1, 1.5);
  stars.width = Math.round(width * resolution);
  stars.height = Math.round(height * resolution);

  const ctx = stars.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(resolution, 0, 0, resolution, 0, 0);

  // Keep the same sky when scrolling, resizing or changing the globe's view.
  let seed = 2710;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const count = Math.round(Math.min(320, Math.max(120, width * height / 3400)));
  for (let i = 0; i < count; i += 1) {
    const x = random() * width;
    const y = random() * height;
    const size = random();
    ctx.fillStyle = i % 5 === 0 ? '#9fbde8' : '#eef5ff';
    ctx.globalAlpha = 0.20 + size * size * 0.60;
    ctx.beginPath();
    ctx.arc(x, y, 0.45 + size * size * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }
}

let motionEnabled = true;
try { motionEnabled = localStorage.getItem(MOTION_KEY) !== 'off'; } catch { /* optional */ }

function syncMotion() {
  motion.checked = motionEnabled && !reduced.matches;
  motion.disabled = reduced.matches;
  backdrop.classList.toggle('space-motion-off', !motion.checked);
}

motion.addEventListener('change', () => {
  motionEnabled = motion.checked;
  try { localStorage.setItem(MOTION_KEY, motionEnabled ? 'on' : 'off'); } catch { /* optional */ }
  syncMotion();
});
reduced.addEventListener('change', syncMotion);
syncMotion();
drawStars();
const observer = new ResizeObserver(drawStars);
observer.observe(backdrop);
