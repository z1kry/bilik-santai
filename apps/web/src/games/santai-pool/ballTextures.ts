import * as THREE from 'three';

const BALL_COLORS: Record<number, string> = {
  1: '#FACC15', // Yellow
  2: '#2563EB', // Blue
  3: '#EF4444', // Red
  4: '#9333EA', // Purple
  5: '#F97316', // Orange
  6: '#16A34A', // Green
  7: '#991B1B', // Maroon
  8: '#141413', // 8-Ball Black
  9: '#FACC15',
  10: '#2563EB',
  11: '#EF4444',
  12: '#9333EA',
  13: '#F97316',
  14: '#16A34A',
  15: '#991B1B',
};

export function createPoolBallTexture(num: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    if (num === 0) {
      // Cue ball: glossy ivory with subtle pro-cup red spin dots
      ctx.fillStyle = '#FFFDF5';
      ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#EF4444';
      [
        [64, 64],
        [192, 64],
        [128, 22],
        [128, 106],
      ].forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      const color = BALL_COLORS[num] ?? '#141413';
      const isStripe = num >= 9;

      if (isStripe) {
        ctx.fillStyle = '#FFFDF5';
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = color;
        ctx.fillRect(0, 28, 256, 72);
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 256, 128);
      }

      // Draw crisp white number circles on both opposite sides of equator
      [64, 192].forEach((cx) => {
        ctx.fillStyle = '#FFFDF5';
        ctx.beginPath();
        ctx.arc(cx, 64, 22, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#141413';
        ctx.font = '700 26px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(num), cx, 65);
      });
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
