import type { AccessoryId } from '@bilik-santai/shared';

interface AvatarProps {
  color: string;
  accessory: AccessoryId;
  size?: number;
  isBot?: boolean;
  className?: string;
}

export function Avatar({
  color,
  accessory,
  size = 56,
  isBot = false,
  className = '',
}: AvatarProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Bot antenna */}
      {isBot && (
        <g>
          <line
            x1="40"
            y1="14"
            x2="40"
            y2="4"
            stroke="#141413"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <circle
            cx="40"
            cy="4"
            r="3.5"
            fill="#B8F83B"
            stroke="#141413"
            strokeWidth="2.5"
          />
        </g>
      )}

      {/* Body blob */}
      <rect
        x="14"
        y="18"
        width="52"
        height="52"
        rx="22"
        fill={color}
        stroke="#141413"
        strokeWidth="4"
      />
      {/* Highlight */}
      <ellipse
        cx="28"
        cy="30"
        rx="7"
        ry="4"
        fill="rgba(255,255,255,0.35)"
        transform="rotate(-22 28 30)"
      />

      {/* Eyes */}
      <circle cx="31" cy="43" r="4.5" fill="#141413" />
      <circle cx="49" cy="43" r="4.5" fill="#141413" />
      <circle cx="32.5" cy="41.5" r="1.4" fill="#FFFFFF" />
      <circle cx="50.5" cy="41.5" r="1.4" fill="#FFFFFF" />

      {/* Cute smile */}
      <path
        d="M33 54c3.5 4 10.5 4 14 0"
        fill="none"
        stroke="#141413"
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Accessories */}
      {accessory === 'cap' && (
        <g>
          <path
            d="M17 26c4-12 42-12 46 0Z"
            fill="#2563EB"
            stroke="#141413"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <rect
            x="38"
            y="21"
            width="30"
            height="7"
            rx="3.5"
            fill="#1D4ED8"
            stroke="#141413"
            strokeWidth="3"
          />
        </g>
      )}

      {accessory === 'crown' && (
        <path
          d="M20 22 L24 8 L34 16 L40 6 L46 16 L56 8 L60 22 Z"
          fill="#FFD84D"
          stroke="#141413"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      )}

      {accessory === 'glasses' && (
        <g>
          <rect
            x="20"
            y="36"
            width="18"
            height="12"
            rx="4"
            fill="#141413"
            stroke="#141413"
            strokeWidth="2.5"
          />
          <rect
            x="42"
            y="36"
            width="18"
            height="12"
            rx="4"
            fill="#141413"
            stroke="#141413"
            strokeWidth="2.5"
          />
          <line
            x1="38"
            y1="41"
            x2="42"
            y2="41"
            stroke="#141413"
            strokeWidth="3.5"
          />
          <line
            x1="24"
            y1="40"
            x2="29"
            y2="40"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="46"
            y1="40"
            x2="51"
            y2="40"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      )}

      {accessory === 'headband' && (
        <g>
          <rect
            x="14"
            y="25"
            width="52"
            height="9"
            rx="3"
            fill="#FF5D5D"
            stroke="#141413"
            strokeWidth="3"
          />
          <circle
            cx="40"
            cy="29.5"
            r="3"
            fill="#FFD84D"
            stroke="#141413"
            strokeWidth="2"
          />
        </g>
      )}

      {accessory === 'peci' && (
        <path
          d="M20 24 L23 10 Q40 6 57 10 L60 24 Z"
          fill="#1F2937"
          stroke="#141413"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      )}

      {accessory === 'helmet' && (
        <g>
          <path
            d="M15 29 C16 8 64 8 65 29 Z"
            fill="#84CC16"
            stroke="#141413"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <path
            d="M27 17 L53 17"
            stroke="#141413"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      )}
    </svg>
  );
}

/**
 * Draw the exact same Neo-Brutalist character blob on an HTML5 2D Canvas.
 */
export function drawCanvasAvatar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  accessory: AccessoryId,
  facingAngle = 0,
  chargeRatio = 0,
  shielded = false,
) {
  ctx.save();
  ctx.translate(x, y);

  // Soft ground shadow
  ctx.fillStyle = 'rgba(20, 20, 19, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, radius * 0.85, radius * 0.95, radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Charge ring
  if (chargeRatio > 0.05) {
    ctx.strokeStyle = '#FFD84D';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * chargeRatio);
    ctx.stroke();
  }

  // Shield bubble
  if (shielded) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Main round blob
  ctx.fillStyle = color;
  ctx.strokeStyle = '#141413';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Shine highlight
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.34, -radius * 0.34, radius * 0.26, radius * 0.14, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Eyes shifted slightly toward facing direction
  const lookX = Math.cos(facingAngle) * radius * 0.22;
  const lookY = Math.sin(facingAngle) * radius * 0.18;
  const eyeOffset = radius * 0.28;
  const eyeR = Math.max(2.6, radius * 0.14);

  ctx.fillStyle = '#141413';
  ctx.beginPath();
  ctx.arc(lookX - eyeOffset, lookY - radius * 0.05, eyeR, 0, Math.PI * 2);
  ctx.arc(lookX + eyeOffset, lookY - radius * 0.05, eyeR, 0, Math.PI * 2);
  ctx.fill();

  // Accessories on top
  if (accessory === 'crown') {
    ctx.fillStyle = '#FFD84D';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-radius * 0.55, -radius * 0.72);
    ctx.lineTo(-radius * 0.42, -radius * 1.25);
    ctx.lineTo(-radius * 0.14, -radius * 0.94);
    ctx.lineTo(0, -radius * 1.32);
    ctx.lineTo(radius * 0.14, -radius * 0.94);
    ctx.lineTo(radius * 0.42, -radius * 1.25);
    ctx.lineTo(radius * 0.55, -radius * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'cap') {
    ctx.fillStyle = '#2563EB';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -radius * 0.55, radius * 0.72, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(0, -radius * 0.72, radius * 0.92, radius * 0.22);
    ctx.strokeRect(0, -radius * 0.72, radius * 0.92, radius * 0.22);
  } else if (accessory === 'glasses') {
    ctx.fillStyle = '#141413';
    ctx.fillRect(lookX - radius * 0.56, lookY - radius * 0.22, radius * 0.48, radius * 0.34);
    ctx.fillRect(lookX + radius * 0.08, lookY - radius * 0.22, radius * 0.48, radius * 0.34);
    ctx.fillRect(lookX - radius * 0.1, lookY - radius * 0.1, radius * 0.2, radius * 0.1);
  } else if (accessory === 'headband') {
    ctx.fillStyle = '#FF5D5D';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 2;
    ctx.fillRect(-radius * 0.92, -radius * 0.52, radius * 1.84, radius * 0.26);
    ctx.strokeRect(-radius * 0.92, -radius * 0.52, radius * 1.84, radius * 0.26);
  } else if (accessory === 'peci') {
    ctx.fillStyle = '#1F2937';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 2.2;
    ctx.fillRect(-radius * 0.56, -radius * 1.18, radius * 1.12, radius * 0.52);
    ctx.strokeRect(-radius * 0.56, -radius * 1.18, radius * 1.12, radius * 0.52);
  } else if (accessory === 'helmet') {
    ctx.fillStyle = '#84CC16';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, -radius * 0.35, radius * 0.94, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}
