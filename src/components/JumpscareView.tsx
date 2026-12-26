import { useEffect, useState } from 'react';
import { AnimatronicId, ANIMATRONIC_NAMES, SPRITE_COUNTS, getSpriteFrame } from '../game/types';

interface JumpscareViewProps {
  attackerId: AnimatronicId;
  onComplete: () => void;
}

export default function JumpscareView({ attackerId, onComplete }: JumpscareViewProps) {
  const [frame, setFrame] = useState(0);
  const totalFrames = SPRITE_COUNTS[attackerId].jump;

  useEffect(() => {
    const startIdx = Math.max(0, totalFrames - 5);
    setFrame(startIdx);
    const interval = window.setInterval(() => {
      setFrame((prev) => {
        const next = prev + 1;
        return next >= totalFrames ? totalFrames - 1 : next;
      });
    }, 85);

    const endTimer = window.setTimeout(() => {
      onComplete();
    }, 1450);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(endTimer);
    };
  }, [attackerId, totalFrames, onComplete]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black"
      role="alert"
      aria-label={`Jumpscare by ${ANIMATRONIC_NAMES[attackerId]}`}
    >
      {/* Rapid red strobe flash behind jumpscare */}
      <div
        className="absolute inset-0 animate-pulse"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(165, 22, 22, 0.55) 0%, rgba(0, 0, 0, 0.96) 72%)',
        }}
      />

      <img
        src={getSpriteFrame(attackerId, 'jump', frame)}
        alt={`${ANIMATRONIC_NAMES[attackerId]} jumpscare`}
        referrerPolicy="no-referrer"
        className="animate-jumpscare sprite-blend relative z-10 h-[108vh] w-auto max-w-none object-contain brightness-125 contrast-125"
      />

      <div className="vhs-static pointer-events-none absolute inset-0 z-20 opacity-65" />
      <div className="crt-scanlines pointer-events-none absolute inset-0 z-20 opacity-60" />
    </div>
  );
}
