import { useId } from 'react';

/** Scalable ribbon mark based on the Moniq identity reference. */
export function BrandMark() {
  const id = useId();
  return (
    <svg viewBox="0 0 100 80" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient
          id={`${id}-green`}
          x1="15"
          y1="70"
          x2="39"
          y2="10"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#10b981" />
          <stop offset="1" stopColor="#00c992" />
        </linearGradient>
        <linearGradient
          id={`${id}-fold`}
          x1="33"
          y1="20"
          x2="64"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#006d65" />
          <stop offset="1" stopColor="#00516c" />
        </linearGradient>
        <linearGradient
          id={`${id}-blue`}
          x1="68"
          y1="16"
          x2="91"
          y2="70"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#0ac8ee" />
          <stop offset="1" stopColor="#1672ed" />
        </linearGradient>
      </defs>
      <path
        d="M65 34 75 15Q81 5 89 12Q94 15 94 26L96 65Q96 77 85 77Q74 77 74 65L73 44Z"
        fill="#1672ed"
      />
      <path d="m25 17 18-4 23 34-9 16Q49 70 41 60L22 33Z" fill={`url(#${id}-fold)`} />
      <path
        d="M5 62 20 19Q24 7 34 7Q42 7 47 17L33 48 25 68Q21 79 11 76Q1 73 5 62Z"
        fill={`url(#${id}-green)`}
      />
      <path
        d="M43 59Q51 67 60 50L76 18Q82 7 89 12Q94 16 91 26L74 60Q63 82 48 66Z"
        fill={`url(#${id}-blue)`}
      />
    </svg>
  );
}
