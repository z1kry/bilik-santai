import * as THREE from 'three';
import type { FamilyCard, FamilyMemberRole } from '@bilik-santai/shared';

export interface ClassicFamilyDef {
  familyId: string;
  surname: string;
  job: string;
  emoji: string;
  color: string;
}

export const CLASSIC_FAMILIES: ClassicFamilyDef[] = [
  { familyId: 'bun', surname: 'Bun', job: 'Baker', emoji: '🥖', color: '#F59E0B' },
  { familyId: 'pots', surname: 'Pots', job: 'Painter', emoji: '🎨', color: '#38BDF8' },
  { familyId: 'dose', surname: 'Dose', job: 'Doctor', emoji: '🩺', color: '#EF4444' },
  { familyId: 'chip', surname: 'Chip', job: 'Carpenter', emoji: '🪚', color: '#D97706' },
  { familyId: 'tape', surname: 'Tape', job: 'Tailor', emoji: '🧵', color: '#A855F7' },
  { familyId: 'grits', surname: 'Grits', job: 'Grocer', emoji: '🥬', color: '#22C55E' },
  { familyId: 'bones', surname: 'Bones', job: 'Butcher', emoji: '🥩', color: '#F43F5E' },
  { familyId: 'block', surname: 'Block', job: 'Barber', emoji: '✂️', color: '#2563EB' },
  { familyId: 'soot', surname: 'Soot', job: 'Sweep', emoji: '🧹', color: '#475569' },
  { familyId: 'dip', surname: 'Dip', job: 'Dyer', emoji: '🌈', color: '#EC4899' },
];

export const MEMBER_ROLES: {
  role: FamilyMemberRole;
  prefix: string;
  icon: string;
}[] = [
  { role: 'mr', prefix: 'Mr.', icon: '👨' },
  { role: 'mrs', prefix: 'Mrs.', icon: '👩' },
  { role: 'master', prefix: 'Master', icon: '👦' },
  { role: 'miss', prefix: 'Miss', icon: '👧' },
];

export function formatMemberLabel(
  surname: string,
  job: string,
  role: FamilyMemberRole,
): string {
  if (role === 'mr') return `Mr. ${surname} the ${job}`;
  if (role === 'mrs') return `Mrs. ${surname}`;
  if (role === 'master') return `Master ${surname}`;
  return `Miss ${surname}`;
}

export function createShuffledFamilyDeck(): FamilyCard[] {
  const deck: FamilyCard[] = [];
  for (const fam of CLASSIC_FAMILIES) {
    for (const m of MEMBER_ROLES) {
      deck.push({
        id: `hf_${fam.familyId}_${m.role}`,
        familyId: fam.familyId,
        surname: fam.surname,
        job: fam.job,
        emoji: fam.emoji,
        color: fam.color,
        role: m.role,
        label: formatMemberLabel(fam.surname, fam.job, m.role),
      });
    }
  }
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function sortFamilyHand(hand: FamilyCard[]): FamilyCard[] {
  const roleOrder: FamilyMemberRole[] = ['mr', 'mrs', 'master', 'miss'];
  return [...hand].sort((a, b) => {
    const fc = a.familyId.localeCompare(b.familyId);
    if (fc !== 0) return fc;
    return roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role);
  });
}

export function createFamilyCardFaceTexture(
  card: FamilyCard,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const roleMeta =
      MEMBER_ROLES.find((r) => r.role === card.role) ?? MEMBER_ROLES[0];

    // Vintage warm cream outer border
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 348, 26);
    ctx.fill();
    ctx.stroke();

    // Colored top header ribbon
    ctx.fillStyle = card.color;
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(22, 22, 212, 54, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 22px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`THE ${card.surname.toUpperCase()}S`, 128, 50);

    // Center portrait medallion
    ctx.fillStyle = '#F4F3E8';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(128, 168, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = '68px sans-serif';
    ctx.fillText(roleMeta.icon, 114, 174);
    ctx.font = '44px sans-serif';
    ctx.fillText(card.emoji, 168, 198);

    // Member Name Banner
    ctx.fillStyle = '#141413';
    ctx.font = '700 25px Fredoka, sans-serif';
    ctx.fillText(`${roleMeta.prefix} ${card.surname}`, 128, 272);

    // Job subtitle pill
    ctx.fillStyle = card.color;
    ctx.beginPath();
    ctx.roundRect(42, 294, 172, 38, 19);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`The ${card.job}`, 128, 314);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFamilyCardBackTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 348, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#D97706';
    ctx.beginPath();
    ctx.roundRect(20, 20, 216, 320, 18);
    ctx.fill();

    // Retro diamond lattice
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 4;
    for (let y = 30; y < 340; y += 34) {
      for (let x = 30; x < 230; x += 34) {
        ctx.strokeRect(x, y, 20, 20);
      }
    }

    ctx.fillStyle = '#FFD84D';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(34, 118, 188, 124, 24);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#141413';
    ctx.font = '700 34px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HAPPY', 128, 160);
    ctx.fillStyle = '#EF4444';
    ctx.font = '700 36px Fredoka, sans-serif';
    ctx.fillText('FAMILY', 128, 206);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
