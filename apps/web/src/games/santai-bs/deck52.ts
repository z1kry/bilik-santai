import * as THREE from 'three';
import type { PlayingCard, PlayingRank, PlayingSuit } from '@bilik-santai/shared';

export const RANK_ORDER: PlayingRank[] = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
];

const SUITS: PlayingSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

const SUIT_GLYPH: Record<PlayingSuit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

export function createShuffled52Deck(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  let idx = 1;
  for (const suit of SUITS) {
    for (const rank of RANK_ORDER) {
      deck.push({ id: `pc_${idx++}_${rank}_${suit}`, suit, rank });
    }
  }
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function sortPlayingHand(hand: PlayingCard[]): PlayingCard[] {
  return [...hand].sort((a, b) => {
    const rd = RANK_ORDER.indexOf(a.rank) - RANK_ORDER.indexOf(b.rank);
    if (rd !== 0) return rd;
    return SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit);
  });
}

export function createPlayingCardFaceTexture(
  card: PlayingCard,
  verdict?: 'truth' | 'lie',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
    const glyph = SUIT_GLYPH[card.suit];
    const ink = isRed ? '#DC2626' : '#141413';

    // Card outer frame (tinted green/red during BS flip reveal!)
    ctx.fillStyle =
      verdict === 'truth'
        ? '#B8F83B'
        : verdict === 'lie'
          ? '#FF5D5D'
          : '#FFFFFF';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 348, 26);
    ctx.fill();
    ctx.stroke();

    // Inner clean white face
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(22, 22, 212, 316, 18);
    ctx.fill();

    // Top-left & bottom-right indices
    ctx.fillStyle = ink;
    ctx.font = '700 40px Fredoka, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(card.rank, 34, 30);
    ctx.font = '36px sans-serif';
    ctx.fillText(glyph, 34, 72);

    ctx.save();
    ctx.translate(222, 330);
    ctx.rotate(Math.PI);
    ctx.font = '700 40px Fredoka, sans-serif';
    ctx.fillText(card.rank, 0, 0);
    ctx.font = '36px sans-serif';
    ctx.fillText(glyph, 0, 42);
    ctx.restore();

    // Big Center Rank + Suit
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 96px Fredoka, sans-serif';
    ctx.fillText(card.rank, 128, 156);
    ctx.font = '74px sans-serif';
    ctx.fillText(glyph, 128, 244);

    if (verdict) {
      ctx.fillStyle = verdict === 'truth' ? '#16A34A' : '#DC2626';
      ctx.font = '700 28px Fredoka, sans-serif';
      ctx.fillText(verdict === 'truth' ? 'TRUTH ✓' : 'BLUFF ✕', 128, 308);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBsCardBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 348, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4C1D95';
    ctx.beginPath();
    ctx.roundRect(20, 20, 216, 320, 18);
    ctx.fill();

    // Bold diagonal stripes
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 14;
    for (let x = -180; x < 420; x += 38) {
      ctx.beginPath();
      ctx.moveTo(x, 20);
      ctx.lineTo(x + 180, 340);
      ctx.stroke();
    }

    // Center badge
    ctx.fillStyle = '#B8F83B';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(38, 124, 180, 112, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#141413';
    ctx.font = '700 34px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SANTAI', 128, 160);
    ctx.fillStyle = '#FF5D5D';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 5;
    ctx.font = '700 50px Fredoka, sans-serif';
    ctx.strokeText('BS!', 128, 206);
    ctx.fillText('BS!', 128, 206);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
