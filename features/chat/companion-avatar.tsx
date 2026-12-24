'use client';
import { useId } from 'react';

export const companions = [
  { id: 'owl', name: 'Owl', detail: 'A little wiser, together.', viewBox: '28 110 370 445' },
  { id: 'fox', name: 'Fox', detail: 'Curious about every detail.', viewBox: '432 110 370 445' },
  {
    id: 'bear',
    name: 'Bear',
    detail: 'Steady company for your money.',
    viewBox: '852 110 370 445',
  },
  {
    id: 'wizard',
    name: 'Wizard',
    detail: 'Less mystery. More clarity.',
    viewBox: '12 650 400 490',
  },
  {
    id: 'robot',
    name: 'Bot',
    detail: 'Small bot. Big-picture thinking.',
    viewBox: '440 650 360 490',
  },
  { id: 'dog', name: 'Dog', detail: 'Always in your corner.', viewBox: '822 680 410 460' },
] as const;
export type CompanionId = (typeof companions)[number]['id'];

export function CompanionAvatar({ id, className = '' }: { id: CompanionId; className?: string }) {
  const companion = companions.find((item) => item.id === id) ?? companions[0];
  const clipId = useId();
  const [x, y, width, height] = companion.viewBox.split(' ').map(Number);
  return (
    <svg viewBox={companion.viewBox} className={className} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={clipId}>
          <rect x={x} y={y} width={width} height={height} />
        </clipPath>
      </defs>
      <image
        href="/companions/moniq-sprites.png"
        width="1254"
        height="1254"
        clipPath={`url(#${clipId})`}
      />
    </svg>
  );
}
