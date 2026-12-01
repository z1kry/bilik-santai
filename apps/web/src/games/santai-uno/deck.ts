import * as THREE from 'three';
import type { UnoCard, UnoCardValue, UnoColor } from '@bilik-santai/shared';

export const UNO_COLORS: UnoColor[] = ['red', 'blue', 'green', 'yellow'];

export const UNO_COLOR_HEX: Record<UnoColor, string> = {
  red: '#EF4444',
  blue: '#2563EB',
  green: '#16A34A',
  yellow: '#FACC15',
};

export function createShuffledDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  let uid = 1;
  const push = (color: UnoCard['color'], value: UnoCardValue) => {
    deck.push({ id: `c_${uid++}_${color}_${value}`, color, value });
  };

  for (const color of UNO_COLORS) {
    push(color, '0');
    const pairs: UnoCardValue[] = [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      'skip',
      'reverse',
      'draw2',
    ];
    for (const val of pairs) {
      push(color, val);
      push(color, val);
    }
  }

  for (let i = 0; i < 4; i += 1) {
    push('wild', 'wild');
    push('wild', 'wild4');
  }

  return shuffleDeck(deck);
}

export function shuffleDeck<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * House Rules Playability:
 * - If pendingDraw > 0:
 *   - On +2 stack: any +2 or Wild +4 can stack!
 *   - On +4 stack: any Wild +4 can stack!
 * - Otherwise: match activeColor, match topCard.value, or play any Wild.
 */
export function isCardPlayable(
  card: UnoCard,
  topCard: UnoCard,
  activeColor: UnoColor,
  pendingDraw: number,
): boolean {
  if (pendingDraw > 0) {
    if (topCard.value === 'draw2') {
      return card.value === 'draw2' || card.value === 'wild4';
    }
    if (topCard.value === 'wild4') {
      return card.value === 'wild4';
    }
    return false;
  }

  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.value === topCard.value) return true;
  return false;
}

export function cardPointValue(card: UnoCard): number {
  if (card.value === 'wild' || card.value === 'wild4') return 40;
  if (
    card.value === 'skip' ||
    card.value === 'reverse' ||
    card.value === 'draw2'
  ) {
    return 20;
  }
  return Number(card.value) || 5;
}

export function cardDisplaySymbol(val: UnoCardValue): string {
  switch (val) {
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return 'W';
    case 'wild4':
      return '+4';
    default:
      return val;
  }
}

export function createCardFaceTexture(
  card: UnoCard,
  overrideWildColor?: UnoColor,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const isWild = card.color === 'wild';
    const bg = isWild
      ? '#18181B'
      : UNO_COLOR_HEX[card.color as UnoColor];

    // White rounded card border
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 348, 28);
    ctx.fill();
    ctx.stroke();

    // Inner colored card face
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(20, 20, 216, 320, 20);
    ctx.fill();

    // Classic tilted inner oval
    ctx.save();
    ctx.translate(128, 180);
    ctx.rotate(-0.35);
    ctx.fillStyle = isWild && overrideWildColor
      ? UNO_COLOR_HEX[overrideWildColor]
      : 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 112, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Wild 4-color dots if wild
    if (isWild) {
      const dots = ['#EF4444', '#2563EB', '#16A34A', '#FACC15'];
      dots.forEach((hex, idx) => {
        ctx.fillStyle = hex;
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(74 + idx * 36, 304, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
    }

    const sym = cardDisplaySymbol(card.value);
    const inkColor =
      isWild
        ? overrideWildColor === 'yellow'
          ? '#141413'
          : '#FFFFFF'
        : card.color === 'yellow'
          ? '#141413'
          : bg;

    // Big Center Symbol
    ctx.fillStyle = inkColor;
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 8;
    ctx.font = '700 108px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(sym, 128, 184);
    ctx.fillText(sym, 128, 184);

    // Corner pips
    ctx.fillStyle = card.color === 'yellow' ? '#141413' : '#FFFFFF';
    ctx.font = '700 38px Fredoka, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(sym, 32, 30);

    ctx.save();
    ctx.translate(224, 330);
    ctx.rotate(Math.PI);
    ctx.fillText(sym, 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCardBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 348, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#141413';
    ctx.beginPath();
    ctx.roundRect(20, 20, 216, 320, 20);
    ctx.fill();

    // Lime Neo-Brutalist tilted oval
    ctx.save();
    ctx.translate(128, 180);
    ctx.rotate(-0.35);
    ctx.fillStyle = '#B8F83B';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 114, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#141413';
    ctx.font = '700 42px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SANTAI', 128, 158);
    ctx.fillStyle = '#FF5D5D';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 6;
    ctx.font = '700 56px Fredoka, sans-serif';
    ctx.strokeText('UNO!', 128, 212);
    ctx.fillText('UNO!', 128, 212);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
