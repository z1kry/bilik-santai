import * as THREE from 'three';
import { ANIMALS_BY_ID, DONKEY_CARD_DEF } from './donkeyDeck';

const CARD_W = 420;
const CARD_H = 600;

const dataUrlCache = new Map<string, string>();
const textureCache = new Map<string, THREE.CanvasTexture>();

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawEyes(
  ctx: CanvasRenderingContext2D,
  lx: number,
  rx: number,
  y: number,
  radius = 12,
  pupilShiftX = 2,
  pupilShiftY = 0,
) {
  for (const ex of [lx, rx]) {
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.arc(ex, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1E1B18';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#1E1B18';
    ctx.beginPath();
    ctx.arc(ex + pupilShiftX, y + pupilShiftY, radius * 0.52, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex + pupilShiftX - 2.5, y + pupilShiftY - 3, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCheeks(ctx: CanvasRenderingContext2D, lx: number, rx: number, y: number, r = 13) {
  ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
  for (const x of [lx, rx]) {
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAnimalPortrait(ctx: CanvasRenderingContext2D, animalId: string) {
  const cx = CARD_W / 2;
  const cy = 280;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#1E1B18';
  ctx.lineWidth = 5;

  switch (animalId) {
    case 'donkey': {
      // Iconic hilarious grinning long-eared DONKEY!
      // Long angled ears
      for (const dir of [-1, 1]) {
        ctx.save();
        ctx.translate(cx + dir * 48, cy - 68);
        ctx.rotate(dir * 0.48);
        ctx.fillStyle = '#9CA3AF';
        ctx.beginPath();
        ctx.ellipse(0, -54, 24, 68, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FBCFE8';
        ctx.beginPath();
        ctx.ellipse(0, -50, 12, 46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Tufty dark mane
      ctx.fillStyle = '#292524';
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 82);
      ctx.lineTo(cx - 8, cy - 118);
      ctx.lineTo(cx + 4, cy - 88);
      ctx.lineTo(cx + 18, cy - 116);
      ctx.lineTo(cx + 28, cy - 80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Head
      ctx.fillStyle = '#9CA3AF';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 18, 72, 74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Big creamy muzzle
      ctx.fillStyle = '#F3F4F6';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 44, 64, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Goofy wide-grinning mouth with buck teeth!
      ctx.fillStyle = '#7F1D1D';
      ctx.beginPath();
      ctx.arc(cx, cy + 52, 40, 0.08 * Math.PI, 0.92 * Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Buck teeth!
      ctx.fillStyle = '#FFFFFF';
      for (const dx of [-18, 2]) {
        ctx.fillRect(cx + dx, cy + 54, 16, 17);
        ctx.strokeRect(cx + dx, cy + 54, 16, 17);
      }

      // Nostrils
      ctx.fillStyle = '#374151';
      ctx.beginPath();
      ctx.ellipse(cx - 22, cy + 28, 7, 10, -0.3, 0, Math.PI * 2);
      ctx.ellipse(cx + 22, cy + 28, 7, 10, 0.3, 0, Math.PI * 2);
      ctx.fill();

      // Cheeky asymmetrical googly eyes & mischievous brows
      drawEyes(ctx, cx - 28, cx + 28, cy - 22, 16, 3, 1);
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 48, cy - 48);
      ctx.lineTo(cx - 12, cy - 40);
      ctx.moveTo(cx + 12, cy - 44);
      ctx.lineTo(cx + 50, cy - 54);
      ctx.stroke();

      // Red bowtie for maximum cheeky class
      ctx.fillStyle = '#DC2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 102);
      ctx.lineTo(cx - 34, cy + 88);
      ctx.lineTo(cx - 34, cy + 116);
      ctx.closePath();
      ctx.moveTo(cx, cy + 102);
      ctx.lineTo(cx + 34, cy + 88);
      ctx.lineTo(cx + 34, cy + 116);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + 102, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#FBBF24';
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'elephant': {
      // Floppy ears
      ctx.fillStyle = '#93C5FD';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + dir * 78, cy - 4, 42, 62, dir * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FBCFE8';
        ctx.beginPath();
        ctx.ellipse(cx + dir * 74, cy + 2, 24, 38, dir * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#93C5FD';
      }
      // Head
      ctx.fillStyle = '#60A5FA';
      ctx.beginPath();
      ctx.arc(cx, cy - 6, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Little bowler hat
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 72, 54, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy - 72, 34, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      // Cute ivory tusks
      ctx.fillStyle = '#FFFBEB';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * 24, cy + 28);
        ctx.quadraticCurveTo(cx + dir * 48, cy + 48, cx + dir * 32, cy + 68);
        ctx.quadraticCurveTo(cx + dir * 20, cy + 48, cx + dir * 16, cy + 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Curved trunk
      ctx.fillStyle = '#60A5FA';
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy + 12);
      ctx.quadraticCurveTo(cx - 22, cy + 88, cx + 22, cy + 94);
      ctx.quadraticCurveTo(cx + 42, cy + 94, cx + 36, cy + 72);
      ctx.quadraticCurveTo(cx + 14, cy + 74, cx + 16, cy + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawCheeks(ctx, cx - 44, cx + 44, cy + 14);
      drawEyes(ctx, cx - 28, cx + 28, cy - 12, 12);
      break;
    }

    case 'tiger': {
      // Round ears
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.arc(cx + dir * 58, cy - 58, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(cx + dir * 58, cy - 58, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      // Head
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 80, 74, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Stripes
      ctx.fillStyle = '#1E1B18';
      for (const dx of [-22, 0, 22]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx - 8, cy - 72);
        ctx.lineTo(cx + dx + 8, cy - 72);
        ctx.lineTo(cx + dx, cy - 44);
        ctx.closePath();
        ctx.fill();
      }
      for (const dir of [-1, 1]) {
        for (const dy of [-18, 6]) {
          ctx.beginPath();
          ctx.moveTo(cx + dir * 78, cy + dy - 7);
          ctx.lineTo(cx + dir * 78, cy + dy + 7);
          ctx.lineTo(cx + dir * 48, cy + dy);
          ctx.closePath();
          ctx.fill();
        }
      }
      // White muzzle
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.ellipse(cx - 22, cy + 28, 26, 22, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 22, cy + 28, 26, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Nose
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 12);
      ctx.lineTo(cx + 14, cy + 12);
      ctx.lineTo(cx, cy + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Smile
      ctx.beginPath();
      ctx.arc(cx, cy + 36, 18, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      drawEyes(ctx, cx - 28, cx + 28, cy - 12, 13);
      break;
    }

    case 'tapir': {
      // Malayan Tapir — white-tipped dark ears, glossy black-slate face, cute droopy snoot, hibiscus!
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.ellipse(cx + dir * 56, cy - 58, 20, 28, dir * 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx + dir * 61, cy - 72, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      // White saddle shoulders behind head
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 72, 76, 40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Dark head
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6, 70, 68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Droopy soft proboscis snoot
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 36, 26, 40, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hibiscus flower by ear
      ctx.fillStyle = '#F43F5E';
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(cx + 50 + Math.cos(a) * 11, cy - 42 + Math.sin(a) * 11, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(cx + 50, cy - 42, 6, 0, Math.PI * 2);
      ctx.fill();
      drawCheeks(ctx, cx - 44, cx + 44, cy + 16);
      drawEyes(ctx, cx - 28, cx + 28, cy - 12, 12);
      break;
    }

    case 'monkey': {
      // Big round ears
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.arc(cx + dir * 74, cy - 4, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(cx + dir * 74, cy - 4, 15, 0, Math.PI * 2);
        ctx.fill();
      }
      // Head
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(cx, cy, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cream heart-shaped face mask
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.arc(cx - 24, cy - 12, 34, 0, Math.PI * 2);
      ctx.arc(cx + 24, cy - 12, 34, 0, Math.PI * 2);
      ctx.ellipse(cx, cy + 28, 52, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      // Grin
      ctx.strokeStyle = '#1E1B18';
      ctx.beginPath();
      ctx.arc(cx, cy + 22, 28, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      drawCheeks(ctx, cx - 40, cx + 40, cy + 20);
      drawEyes(ctx, cx - 24, cx + 24, cy - 12, 12, 3, -1);
      // Hair swirl
      ctx.beginPath();
      ctx.moveTo(cx, cy - 72);
      ctx.quadraticCurveTo(cx + 16, cy - 96, cx - 6, cy - 94);
      ctx.stroke();
      break;
    }

    case 'croc': {
      // Wide green snout + ridges + zigzag grin
      ctx.fillStyle = '#16A34A';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, 82, 54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Eye bumps
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(cx + dir * 32, cy - 38, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Belly/chin tint
      ctx.fillStyle = '#BBF7D0';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 44, 62, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      // Zigzag white teeth grin
      ctx.fillStyle = '#FFFFFF';
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 18 - 8, cy + 26);
        ctx.lineTo(cx + i * 18 + 8, cy + 26);
        ctx.lineTo(cx + i * 18, cy + 42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Grumpy brows
      drawEyes(ctx, cx - 32, cx + 32, cy - 38, 13, 0, 2);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx - 50, cy - 58);
      ctx.lineTo(cx - 14, cy - 48);
      ctx.moveTo(cx + 50, cy - 58);
      ctx.lineTo(cx + 14, cy - 48);
      ctx.stroke();
      break;
    }

    case 'owl': {
      // Ear tufts
      ctx.fillStyle = '#7C3AED';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + dir * 28, cy - 58);
        ctx.lineTo(cx + dir * 68, cy - 92);
        ctx.lineTo(cx + dir * 64, cy - 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      // Round feathery body-head
      ctx.fillStyle = '#8B5CF6';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 76, 82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Belly patch
      ctx.fillStyle = '#EDE9FE';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 44, 48, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      // Huge round gold spectacles!
      drawEyes(ctx, cx - 30, cx + 30, cy - 12, 22, 0, 0);
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx - 30, cy - 12, 27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 30, cy - 12, 27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 3, cy - 12);
      ctx.lineTo(cx + 3, cy - 12);
      ctx.stroke();
      // Beak
      ctx.strokeStyle = '#1E1B18';
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 6);
      ctx.lineTo(cx + 14, cy + 6);
      ctx.lineTo(cx, cy + 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'giraffe': {
      // Ossicones (horns)
      for (const dir of [-1, 1]) {
        ctx.strokeStyle = '#1E1B18';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(cx + dir * 24, cy - 58);
        ctx.lineTo(cx + dir * 32, cy - 92);
        ctx.stroke();
        ctx.fillStyle = '#92400E';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx + dir * 32, cy - 96, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Ears
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.ellipse(cx + dir * 64, cy - 42, 26, 14, dir * -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Long neck
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(cx - 28, cy + 36, 56, 72);
      ctx.strokeRect(cx - 28, cy + 36, 56, 72);
      // Spots on neck
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.arc(cx - 10, cy + 68, 10, 0, Math.PI * 2);
      ctx.arc(cx + 14, cy + 88, 11, 0, Math.PI * 2);
      ctx.fill();
      // Head
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 12, 58, 66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Muzzle
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 28, 44, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + 30, 16, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      drawEyes(ctx, cx - 24, cx + 24, cy - 16, 12);
      // Dapper green bowtie
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.moveTo(cx, cy + 68);
      ctx.lineTo(cx - 26, cy + 56);
      ctx.lineTo(cx - 26, cy + 80);
      ctx.closePath();
      ctx.moveTo(cx, cy + 68);
      ctx.lineTo(cx + 26, cy + 56);
      ctx.lineTo(cx + 26, cy + 80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'panda': {
      // Black ears
      ctx.fillStyle = '#1E1B18';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + dir * 56, cy - 58, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      // White chubby head
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 78, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Eye patches
      ctx.fillStyle = '#1E1B18';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + dir * 30, cy - 8, 22, 28, dir * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      drawEyes(ctx, cx - 28, cx + 28, cy - 10, 10);
      drawCheeks(ctx, cx - 48, cx + 48, cy + 20);
      // Cute nose & smile
      ctx.fillStyle = '#1E1B18';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, 14, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - 10, cy + 28, 10, 0, Math.PI);
      ctx.arc(cx + 10, cy + 28, 10, 0, Math.PI);
      ctx.stroke();
      // Tiny gold crown
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 68);
      ctx.lineTo(cx - 20, cy - 96);
      ctx.lineTo(cx - 6, cy - 80);
      ctx.lineTo(cx, cy - 100);
      ctx.lineTo(cx + 6, cy - 80);
      ctx.lineTo(cx + 20, cy - 96);
      ctx.lineTo(cx + 24, cy - 68);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'otter': {
      // Round ears
      ctx.fillStyle = '#78350F';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + dir * 64, cy - 28, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Head
      ctx.fillStyle = '#A16207';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 74, 68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cream muzzle
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 22, 48, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Whiskers
      ctx.lineWidth = 3.5;
      for (const dir of [-1, 1]) {
        for (const dy of [-4, 8]) {
          ctx.beginPath();
          ctx.moveTo(cx + dir * 34, cy + 22 + dy);
          ctx.lineTo(cx + dir * 72, cy + 18 + dy * 1.4);
          ctx.stroke();
        }
      }
      ctx.lineWidth = 5;
      ctx.fillStyle = '#1E1B18';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, 16, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy + 26, 14, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      drawEyes(ctx, cx - 26, cx + 26, cy - 16, 12);
      break;
    }

    case 'toucan': {
      // Glossy black head
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(cx - 18, cy + 4, 64, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Bright yellow bib
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(cx - 24, cy + 42, 44, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Huge colorful tropical beak!
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(cx + 6, cy - 30);
      ctx.quadraticCurveTo(cx + 106, cy - 28, cx + 100, cy + 22);
      ctx.quadraticCurveTo(cx + 50, cy + 24, cx + 6, cy + 16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Red tip
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(cx + 90, cy + 4, 15, -0.7, 1.8);
      ctx.fill();
      // Eye ring
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(cx - 12, cy - 14, 22, 0, Math.PI * 2);
      ctx.fill();
      drawEyes(ctx, cx - 12, cx - 12, cy - 14, 13, 3, 0);
      break;
    }

    case 'hippo': {
      // Little ears
      ctx.fillStyle = '#9333EA';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + dir * 48, cy - 64, 16, 22, dir * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Upper head
      ctx.fillStyle = '#A855F7';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 22, 64, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Huge chubby snout!
      ctx.fillStyle = '#C084FC';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 32, 82, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Nostrils
      ctx.fillStyle = '#581C87';
      ctx.beginPath();
      ctx.ellipse(cx - 28, cy + 18, 10, 7, -0.2, 0, Math.PI * 2);
      ctx.ellipse(cx + 28, cy + 18, 10, 7, 0.2, 0, Math.PI * 2);
      ctx.fill();
      // Two cute bottom teeth
      ctx.fillStyle = '#FFFFFF';
      for (const dx of [-34, 20]) {
        ctx.fillRect(cx + dx, cy + 56, 14, 14);
        ctx.strokeRect(cx + dx, cy + 56, 14, 14);
      }
      drawCheeks(ctx, cx - 56, cx + 56, cy + 34);
      drawEyes(ctx, cx - 26, cx + 26, cy - 28, 12);
      break;
    }

    case 'fox': {
      // Pointy ears
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#EA580C';
        ctx.beginPath();
        ctx.moveTo(cx + dir * 18, cy - 48);
        ctx.lineTo(cx + dir * 72, cy - 96);
        ctx.lineTo(cx + dir * 72, cy - 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#1E1B18';
        ctx.beginPath();
        ctx.moveTo(cx + dir * 50, cy - 77);
        ctx.lineTo(cx + dir * 72, cy - 96);
        ctx.lineTo(cx + dir * 72, cy - 62);
        ctx.closePath();
        ctx.fill();
      }
      // Pointed cheek head
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 64);
      ctx.quadraticCurveTo(cx + 90, cy - 20, cx + 76, cy + 16);
      ctx.quadraticCurveTo(cx + 38, cy + 66, cx, cy + 70);
      ctx.quadraticCurveTo(cx - 38, cy + 66, cx - 76, cy + 16);
      ctx.quadraticCurveTo(cx - 90, cy - 20, cx, cy - 64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cream cheeks
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.moveTo(cx - 74, cy + 14);
      ctx.quadraticCurveTo(cx - 24, cy + 2, cx, cy + 68);
      ctx.quadraticCurveTo(cx - 40, cy + 64, cx - 74, cy + 14);
      ctx.moveTo(cx + 74, cy + 14);
      ctx.quadraticCurveTo(cx + 24, cy + 2, cx, cy + 68);
      ctx.quadraticCurveTo(cx + 40, cy + 64, cx + 74, cy + 14);
      ctx.fill();
      // Sly nose & grin
      ctx.fillStyle = '#1E1B18';
      ctx.beginPath();
      ctx.arc(cx, cy + 44, 11, 0, Math.PI * 2);
      ctx.fill();
      drawEyes(ctx, cx - 26, cx + 26, cy - 4, 12, 3, 0);
      break;
    }

    case 'koala': {
      // Big fluffy grey ears
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(cx + dir * 72, cy - 24, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(cx + dir * 70, cy - 22, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      // Head
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 68, 66, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Big oval koala nose
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 16, 20, 30, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Sleepy half-closed eyes!
      drawEyes(ctx, cx - 32, cx + 32, cy - 12, 12);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(cx - 46, cy - 26, 28, 12);
      ctx.fillRect(cx + 18, cy - 26, 28, 12);
      ctx.beginPath();
      ctx.moveTo(cx - 44, cy - 14);
      ctx.lineTo(cx - 20, cy - 14);
      ctx.moveTo(cx + 20, cy - 14);
      ctx.lineTo(cx + 44, cy - 14);
      ctx.stroke();
      drawCheeks(ctx, cx - 44, cx + 44, cy + 20);
      break;
    }

    case 'penguin': {
      // Navy tuxedo head
      ctx.fillStyle = '#1E3A8A';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 72, 80, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // White face mask
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx - 22, cy - 4, 34, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy - 4, 34, 0, Math.PI * 2);
      ctx.ellipse(cx, cy + 38, 52, 42, 0, 0, Math.PI * 2);
      ctx.fill();
      // Orange diamond beak
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy + 12);
      ctx.lineTo(cx + 20, cy + 12);
      ctx.lineTo(cx, cy + 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawCheeks(ctx, cx - 40, cx + 40, cy + 16);
      drawEyes(ctx, cx - 24, cx + 24, cy - 12, 12);
      // Tiny top hat
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(cx - 32, cy - 76, 64, 10);
      ctx.fillRect(cx - 22, cy - 108, 44, 34);
      ctx.strokeRect(cx - 22, cy - 108, 44, 34);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(cx - 22, cy - 84, 44, 8);
      break;
    }

    case 'cat': {
      // Oyen cat! Pointy ears + orange tabby stripes + cheeky whiskers
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.moveTo(cx + dir * 20, cy - 54);
        ctx.lineTo(cx + dir * 64, cy - 96);
        ctx.lineTo(cx + dir * 68, cy - 22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FBCFE8';
        ctx.beginPath();
        ctx.moveTo(cx + dir * 32, cy - 50);
        ctx.lineTo(cx + dir * 56, cy - 80);
        ctx.lineTo(cx + dir * 58, cy - 34);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#FBBF24';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 4, 76, 68, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Forehead tabby M stripes
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 6;
      for (const dx of [-16, 0, 16]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx, cy - 60);
        ctx.lineTo(cx + dx, cy - 36);
        ctx.stroke();
      }
      ctx.strokeStyle = '#1E1B18';
      ctx.lineWidth = 4;
      // Whiskers
      for (const dir of [-1, 1]) {
        for (const dy of [-4, 10]) {
          ctx.beginPath();
          ctx.moveTo(cx + dir * 42, cy + 20 + dy);
          ctx.lineTo(cx + dir * 82, cy + 16 + dy * 1.4);
          ctx.stroke();
        }
      }
      // Pink triangle nose & ':3' mouth
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.moveTo(cx - 10, cy + 12);
      ctx.lineTo(cx + 10, cy + 12);
      ctx.lineTo(cx, cy + 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 10, cy + 28, 10, 0, Math.PI);
      ctx.arc(cx + 10, cy + 28, 10, 0, Math.PI);
      ctx.stroke();
      drawEyes(ctx, cx - 28, cx + 28, cy - 10, 13, 2, 0);
      break;
    }

    case 'frog': {
      // Big bulging top eyes!
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(cx + dir * 42, cy - 48, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Wide happy green head
      ctx.fillStyle = '#4ADE80';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 14, 84, 60, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Cream chin
      ctx.fillStyle = '#DCFCE7';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 40, 62, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      // Big grin
      ctx.beginPath();
      ctx.arc(cx, cy + 14, 46, 0.12 * Math.PI, 0.88 * Math.PI);
      ctx.stroke();
      drawCheeks(ctx, cx - 54, cx + 54, cy + 16, 15);
      drawEyes(ctx, cx - 42, cx + 42, cy - 48, 16);
      break;
    }

    case 'bear': {
      // Round ears
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.arc(cx + dir * 56, cy - 56, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(cx + dir * 56, cy - 56, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      // Head
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 76, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Honey snout
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 22, 42, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1E1B18';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 10, 15, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy + 24, 16, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      drawCheeks(ctx, cx - 46, cx + 46, cy + 16);
      drawEyes(ctx, cx - 28, cx + 28, cy - 14, 12);
      break;
    }

    case 'peacock': {
      // Fan of teal feathers behind head
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.34 - Math.PI / 2;
        const fx = cx + Math.cos(a) * 86;
        const fy = cy + 10 + Math.sin(a) * 86;
        ctx.fillStyle = '#0D9488';
        ctx.beginPath();
        ctx.ellipse(fx, fy, 18, 28, a + Math.PI / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(fx, fy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1D4ED8';
        ctx.beginPath();
        ctx.arc(fx, fy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Royal blue head
      ctx.fillStyle = '#0284C7';
      ctx.beginPath();
      ctx.arc(cx, cy + 16, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Crest plumes
      for (const dx of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * 0.5, cy - 36);
        ctx.lineTo(cx + dx, cy - 64);
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(cx + dx, cy - 66, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Beak
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy + 26);
      ctx.lineTo(cx + 12, cy + 26);
      ctx.lineTo(cx, cy + 48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawEyes(ctx, cx - 20, cx + 20, cy + 8, 12);
      break;
    }

    default: {
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(cx, cy, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawEyes(ctx, cx - 22, cx + 22, cy - 8, 12);
    }
  }

  ctx.restore();
}

function renderCardFaceCanvas(animalId: string): HTMLCanvasElement {
  const def = ANIMALS_BY_ID[animalId] ?? DONKEY_CARD_DEF;
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;

  // 1. Warm cream vintage card base
  roundRectPath(ctx, 0, 0, CARD_W, CARD_H, 28);
  ctx.fillStyle = def.isDonkey ? '#FFF8DC' : '#FFFDF7';
  ctx.fill();

  // Outer crisp border
  ctx.lineWidth = 10;
  ctx.strokeStyle = def.isDonkey ? '#B45309' : '#292524';
  ctx.stroke();

  // 2. Inner decorative vintage frame
  roundRectPath(ctx, 20, 20, CARD_W - 40, CARD_H - 40, 18);
  ctx.fillStyle = def.bgTint;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = def.accent;
  ctx.stroke();

  // 3. Subtle vintage sunburst rays inside medallion
  ctx.save();
  roundRectPath(ctx, 22, 22, CARD_W - 44, CARD_H - 44, 16);
  ctx.clip();
  const cx = CARD_W / 2;
  const cy = 285;
  ctx.fillStyle = def.isDonkey
    ? 'rgba(245, 158, 11, 0.22)'
    : 'rgba(255, 255, 255, 0.55)';
  const rayCount = 16;
  for (let i = 0; i < rayCount; i++) {
    const a1 = (i * Math.PI * 2) / rayCount;
    const a2 = a1 + Math.PI / rayCount;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 340, a1, a2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 4. Medallion circle behind portrait
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.arc(cx, 285, 132, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = def.accent;
  ctx.stroke();

  // 5. Corner vintage number/star badges
  ctx.fillStyle = def.accent;
  ctx.font = '900 28px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(def.number, 38, 34);
  ctx.textAlign = 'right';
  ctx.fillText(def.number, CARD_W - 38, 34);

  // Top header ribbon for DONKEY or PAIR label
  if (def.isDonkey) {
    roundRectPath(ctx, 76, 36, CARD_W - 152, 46, 23);
    ctx.fillStyle = '#DC2626';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#7F1D1D';
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★ DONKEY CARD ★', cx, 60);
  } else {
    ctx.fillStyle = def.accent;
    ctx.font = '800 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SANTAI DONKEY DECK', cx, 52);
  }

  // 6. Bespoke vintage animal portrait!
  drawAnimalPortrait(ctx, def.animalId);

  // 7. Bottom vintage nameplate ribbon
  roundRectPath(ctx, 34, 448, CARD_W - 68, 114, 16);
  ctx.fillStyle = def.isDonkey ? '#B45309' : '#FFFDF7';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = def.isDonkey ? '#78350F' : def.accent;
  ctx.stroke();

  ctx.fillStyle = def.isDonkey ? '#FEF08A' : '#1C1917';
  ctx.font = '900 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(def.name, cx, 490);

  ctx.fillStyle = def.isDonkey ? '#FFFBEB' : def.accent;
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(def.subtitle.toUpperCase(), cx, 534);

  return canvas;
}

function renderCardBackCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_W;
  canvas.height = CARD_H;
  const ctx = canvas.getContext('2d')!;

  // Cream border
  roundRectPath(ctx, 0, 0, CARD_W, CARD_H, 28);
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#292524';
  ctx.stroke();

  // Deep crimson retro Kedai Buku back fill
  roundRectPath(ctx, 22, 22, CARD_W - 44, CARD_H - 44, 18);
  const grad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  grad.addColorStop(0, '#991B1B');
  grad.addColorStop(0.5, '#B91C1C');
  grad.addColorStop(1, '#7F1D1D');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#F59E0B';
  ctx.stroke();

  // Ornate gold diamond lattice pattern
  ctx.save();
  roundRectPath(ctx, 30, 30, CARD_W - 60, CARD_H - 60, 14);
  ctx.clip();
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 2.5;
  const step = 36;
  for (let x = -CARD_H; x < CARD_W + CARD_H; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + CARD_H, CARD_H);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + CARD_H, 0);
    ctx.lineTo(x, CARD_H);
    ctx.stroke();
  }
  ctx.restore();

  // Inner gold double border
  roundRectPath(ctx, 36, 36, CARD_W - 72, CARD_H - 72, 12);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#FBBF24';
  ctx.stroke();

  // Center emblem medallion
  const cx = CARD_W / 2;
  const cy = CARD_H / 2;
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 108, 140, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#F59E0B';
  ctx.stroke();

  ctx.fillStyle = '#991B1B';
  ctx.font = '900 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SANTAI', cx, cy - 42);

  ctx.font = '900 44px Georgia, serif';
  ctx.fillStyle = '#B45309';
  ctx.fillText('DONKEY', cx, cy + 4);

  ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillStyle = '#78350F';
  ctx.fillText('★ CLASSIC DECK ★', cx, cy + 52);

  // Corner stars
  ctx.fillStyle = '#FDE047';
  ctx.font = 'bold 26px serif';
  for (const [sx, sy] of [
    [60, 62],
    [CARD_W - 60, 62],
    [60, CARD_H - 62],
    [CARD_W - 60, CARD_H - 62],
  ]) {
    ctx.fillText('✦', sx, sy);
  }

  return canvas;
}

export function getDonkeyCardDataUrl(animalId: string): string {
  const key = `face:${animalId}`;
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const canvas = renderCardFaceCanvas(animalId);
  const url = canvas.toDataURL('image/png');
  dataUrlCache.set(key, url);
  return url;
}

export function getDonkeyCardBackDataUrl(): string {
  const key = 'back';
  const cached = dataUrlCache.get(key);
  if (cached) return cached;
  const canvas = renderCardBackCanvas();
  const url = canvas.toDataURL('image/png');
  dataUrlCache.set(key, url);
  return url;
}

export function getDonkeyCardTexture(animalId: string): THREE.CanvasTexture {
  const key = `face:${animalId}`;
  const cached = textureCache.get(key);
  if (cached) return cached;
  const canvas = renderCardFaceCanvas(animalId);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}

export function getDonkeyCardBackTexture(): THREE.CanvasTexture {
  const key = 'back';
  const cached = textureCache.get(key);
  if (cached) return cached;
  const canvas = renderCardBackCanvas();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  textureCache.set(key, tex);
  return tex;
}
