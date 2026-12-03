import { motion, useReducedMotion } from 'framer-motion';

export default function MatchRing({ value = 0, size = 44 }) {
  const reduceMotion = useReducedMotion();
  const strokeWidth = size > 50 ? 6 : 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const percentage = Math.max(0, Math.min(100, value));
  const color = percentage >= 60 ? 'var(--color-primary)' : 'var(--color-secondary)';

  return (
    <span className="match-ring" style={{ width: size, height: size }} aria-label={`${percentage}% match`}>
      <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-hidden="true">
        <circle className="match-ring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={strokeWidth} />
        <motion.circle
          className="match-ring-value"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          stroke={color}
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - percentage / 100) }}
          transition={{ duration: reduceMotion ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <span>{percentage}%</span>
    </span>
  );
}
