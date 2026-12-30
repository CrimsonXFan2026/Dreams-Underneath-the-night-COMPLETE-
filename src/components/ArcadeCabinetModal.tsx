import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, RotateCcw, Trophy, X } from 'lucide-react';
import { User } from '../firebase';
import {
  ArcadeLeaderboardEntry,
  submitArcadeScore,
  subscribeArcadeLeaderboard,
} from '../game/arcadeLeaderboard';
import { unlockBadge } from '../game/progression';

type ArcadePhase = 'TITLE' | 'PLAYING' | 'GAME_OVER';
type ItemKind = 'pizza' | 'soda' | 'star' | 'hazard';

interface FallingItem {
  id: number;
  kind: ItemKind;
  x: number; // 0..W
  y: number;
  vy: number;
  vx: number;
  radius: number;
  spin: number;
  rot: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface ArcadeCabinetModalProps {
  open: boolean;
  locationLabel?: string;
  cash: number;
  user?: User | null;
  playerName?: string;
  onClose: () => void;
  onAwardCash: (amount: number, score: number) => void;
}

const CANVAS_W = 480;
const CANVAS_H = 360;
const HIGH_SCORE_KEY = 'dreams_arcade_highscore_v1';
const MAX_PAYOUT = 120;

function readHighScore(): number {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_KEY);
    const n = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

function saveHighScore(score: number): void {
  try {
    window.localStorage.setItem(HIGH_SCORE_KEY, String(Math.floor(score)));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

function computePayout(score: number): number {
  if (score < 10) return 0;
  return Math.min(MAX_PAYOUT, Math.floor(score / 10) * 2);
}

let sharedArcadeCtx: AudioContext | null = null;
function playTone(freq: number, endFreq: number, duration: number, type: OscillatorType, gain = 0.06): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedArcadeCtx) sharedArcadeCtx = new AudioCtx();
    if (sharedArcadeCtx.state === 'suspended') {
      sharedArcadeCtx.resume().catch(() => {});
    }
    const now = sharedArcadeCtx.currentTime;
    const osc = sharedArcadeCtx.createOscillator();
    const g = sharedArcadeCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(sharedArcadeCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Audio optional
  }
}

function drawPizza(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 1.15);
  ctx.lineTo(-r * 0.95, -r * 0.78);
  ctx.lineTo(r * 0.95, -r * 0.78);
  ctx.closePath();
  ctx.fillStyle = '#f59e0b';
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Crust arc
  ctx.fillStyle = '#b45309';
  ctx.fillRect(-r * 0.98, -r * 0.95, r * 1.96, r * 0.34);

  // Pepperoni
  ctx.fillStyle = '#b91c1c';
  [
    [-0.32, -0.25],
    [0.28, -0.2],
    [0.02, 0.34],
  ].forEach(([px, py]) => {
    ctx.beginPath();
    ctx.arc(px * r, py * r, r * 0.21, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawSoda(ctx: CanvasRenderingContext2D, r: number) {
  const w = r * 1.25;
  const h = r * 1.85;
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2;
  ctx.strokeRect(-w / 2, -h / 2, w, h);
  // Stripe
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-w / 2 + 2, -h * 0.12, w - 4, h * 0.3);
  // Can top rim
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-w * 0.42, -h / 2 - 2, w * 0.84, 4);
}

function drawStar(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r * 1.15 : r * 0.5;
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#facc15';
  ctx.fill();
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawHazardMask(ctx: CanvasRenderingContext2D, r: number) {
  // Angular red hazard mask — distinct silhouette for color-blind safety
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, -r * 0.95);
  ctx.lineTo(-r * 0.35, -r * 0.5);
  ctx.lineTo(r * 0.35, -r * 0.5);
  ctx.lineTo(r * 0.85, -r * 0.95);
  ctx.lineTo(r * 1.0, r * 0.1);
  ctx.lineTo(0, r * 1.05);
  ctx.lineTo(-r * 1.0, r * 0.1);
  ctx.closePath();
  ctx.fillStyle = '#dc2626';
  ctx.fill();
  ctx.strokeStyle = '#fecaca';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Sharp X eyes
  ctx.strokeStyle = '#0b0e14';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.52, -r * 0.15);
  ctx.lineTo(-r * 0.16, r * 0.18);
  ctx.moveTo(-r * 0.16, -r * 0.15);
  ctx.lineTo(-r * 0.52, r * 0.18);
  ctx.moveTo(r * 0.16, -r * 0.15);
  ctx.lineTo(r * 0.52, r * 0.18);
  ctx.moveTo(r * 0.52, -r * 0.15);
  ctx.lineTo(r * 0.16, r * 0.18);
  ctx.stroke();
}

export default function ArcadeCabinetModal({
  open,
  locationLabel = "Joe's 24/7 Diner",
  cash,
  user = null,
  playerName = 'Player',
  onClose,
  onAwardCash,
}: ArcadeCabinetModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<ArcadePhase>('TITLE');
  const [hudScore, setHudScore] = useState(0);
  const [hudBest, setHudBest] = useState(() => readHighScore());
  const [hudWave, setHudWave] = useState(1);
  const [hudLives, setHudLives] = useState(3);
  const [hudCombo, setHudCombo] = useState(1);
  const [lastPayout, setLastPayout] = useState(0);
  const [boostActive, setBoostActive] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [leaderboard, setLeaderboard] = useState<ArcadeLeaderboardEntry[]>([]);
  const [newGlobalBest, setNewGlobalBest] = useState(false);
  const [overdriveMode, setOverdriveMode] = useState(false);
  const overdriveRef = useRef(false);
  overdriveRef.current = overdriveMode;

  const phaseRef = useRef<ArcadePhase>('TITLE');
  const awardedThisRunRef = useRef(false);
  const inputLeftRef = useRef(false);
  const inputRightRef = useRef(false);
  const pointerTargetXRef = useRef<number | null>(null);
  const onAwardCashRef = useRef(onAwardCash);
  const onCloseRef = useRef(onClose);
  const userRef = useRef(user);
  const playerNameRef = useRef(playerName);

  useEffect(() => {
    onAwardCashRef.current = onAwardCash;
    onCloseRef.current = onClose;
    userRef.current = user;
    playerNameRef.current = playerName;
  }, [onAwardCash, onClose, user, playerName]);

  useEffect(() => {
    if (!open || !user) return;
    return subscribeArcadeLeaderboard(setLeaderboard);
  }, [open, user]);

  const gameRef = useRef({
    playerX: CANVAS_W / 2,
    playerW: 72,
    baseW: 72,
    score: 0,
    best: readHighScore(),
    wave: 1,
    lives: 3,
    combo: 1,
    comboHits: 0,
    spawnTimer: 0.35,
    nextId: 1,
    boostTimer: 0,
    shakeTimer: 0,
    flashTimer: 0,
    items: [] as FallingItem[],
    particles: [] as BurstParticle[],
    floats: [] as FloatingText[],
    bgTime: 0,
  });

  const payoutIfNeeded = useCallback((finalScore: number, wave = 1) => {
    if (finalScore >= 50) unlockBadge('arcade_rookie');
    if (finalScore >= 200) unlockBadge('arcade_pro');
    if (userRef.current && finalScore >= 10) {
      void submitArcadeScore(userRef.current, playerNameRef.current, finalScore, wave)
        .then((isBest) => {
          if (isBest) setNewGlobalBest(true);
        })
        .catch(() => {});
    }
    if (awardedThisRunRef.current) return 0;
    const payout = computePayout(finalScore);
    if (payout > 0) {
      awardedThisRunRef.current = true;
      setLastPayout(payout);
      onAwardCashRef.current(payout, finalScore);
    }
    return payout;
  }, []);

  const resetAndStart = useCallback(() => {
    const best = Math.max(gameRef.current.best, readHighScore());
    awardedThisRunRef.current = false;
    setLastPayout(0);
    setNewGlobalBest(false);
    setShowLeaderboard(false);
    setBoostActive(false);
    inputLeftRef.current = false;
    inputRightRef.current = false;
    pointerTargetXRef.current = null;
    gameRef.current = {
      playerX: CANVAS_W / 2,
      playerW: 72,
      baseW: 72,
      score: 0,
      best,
      wave: 1,
      lives: 3,
      combo: 1,
      comboHits: 0,
      spawnTimer: 0.3,
      nextId: 1,
      boostTimer: 0,
      shakeTimer: 0,
      flashTimer: 0,
      items: [],
      particles: [],
      floats: [],
      bgTime: 0,
    };
    setHudScore(0);
    setHudBest(best);
    setHudWave(1);
    setHudLives(3);
    setHudCombo(1);
    phaseRef.current = 'PLAYING';
    setPhase('PLAYING');
    playTone(330, 660, 0.14, 'square', 0.05);
  }, []);

  const handleClose = useCallback(() => {
    if (phaseRef.current === 'PLAYING' && gameRef.current.score >= 10) {
      payoutIfNeeded(gameRef.current.score, gameRef.current.wave);
    }
    phaseRef.current = 'TITLE';
    setPhase('TITLE');
    inputLeftRef.current = false;
    inputRightRef.current = false;
    pointerTargetXRef.current = null;
    onCloseRef.current();
  }, [payoutIfNeeded]);

  // Reset to title cleanly whenever reopened
  useEffect(() => {
    if (!open) return;
    const best = readHighScore();
    gameRef.current.best = best;
    setHudBest(best);
    setLastPayout(0);
    setBoostActive(false);
    phaseRef.current = 'TITLE';
    setPhase('TITLE');
    awardedThisRunRef.current = false;
    inputLeftRef.current = false;
    inputRightRef.current = false;
    pointerTargetXRef.current = null;
  }, [open]);

  // Keyboard controls scoped to the arcade modal
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        e.preventDefault();
        handleClose();
        return;
      }
      if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        inputLeftRef.current = true;
        pointerTargetXRef.current = null;
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        inputRightRef.current = true;
        pointerTargetXRef.current = null;
      } else if (e.code === 'Space' || k === 'enter') {
        if (phaseRef.current !== 'PLAYING') {
          e.preventDefault();
          resetAndStart();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') inputLeftRef.current = false;
      if (k === 'arrowright' || k === 'd') inputRightRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleClose, open, resetAndStart]);

  // Main Canvas loop
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();

    const spawnBurst = (x: number, y: number, color: string, count: number) => {
      const g = gameRef.current;
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 65 + Math.random() * 145;
        g.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          life: 0,
          maxLife: 0.34 + Math.random() * 0.24,
          color,
          size: 3 + Math.random() * 3,
        });
      }
    };

    const addFloat = (x: number, y: number, text: string, color: string) => {
      gameRef.current.floats.push({ x, y, text, color, life: 0, maxLife: 0.72 });
    };

    const spawnItem = () => {
      const g = gameRef.current;
      const roll = Math.random();
      const hazardChance = Math.min(0.42, 0.22 + (g.wave - 1) * 0.032);
      let kind: ItemKind = 'pizza';
      if (roll < hazardChance) kind = 'hazard';
      else if (roll < hazardChance + 0.14) kind = 'soda';
      else if (roll < hazardChance + 0.23) kind = 'star';

      const odMult = overdriveRef.current ? 1.45 : 1.0;
      const baseSpeed = (122 + (g.wave - 1) * 20) * odMult;
      const speed =
        kind === 'star'
          ? baseSpeed * 1.18
          : kind === 'hazard'
          ? baseSpeed * (1.02 + Math.random() * 0.25)
          : baseSpeed * (0.9 + Math.random() * 0.2);

      const drift = (g.wave >= 2 || overdriveRef.current) && kind === 'hazard' ? (Math.random() - 0.5) * (35 + g.wave * 8) * odMult : 0;

      g.items.push({
        id: g.nextId++,
        kind,
        x: 28 + Math.random() * (CANVAS_W - 56),
        y: -24,
        vy: speed,
        vx: drift,
        radius: kind === 'star' ? 14 : kind === 'hazard' ? 15 : 14,
        spin: (Math.random() - 0.5) * (kind === 'pizza' ? 1.8 : 2.8),
        rot: (Math.random() - 0.5) * 0.5,
      });
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const g = gameRef.current;
      g.bgTime += dt;

      if (phaseRef.current === 'PLAYING') {
        // Tray boost timer
        if (g.boostTimer > 0) {
          g.boostTimer = Math.max(0, g.boostTimer - dt);
          g.playerW = g.baseW + 30;
          if (g.boostTimer === 0) setBoostActive(false);
        } else {
          g.playerW = g.baseW;
        }

        const speed = g.boostTimer > 0 ? 440 : 350;
        if (pointerTargetXRef.current !== null) {
          const dx = pointerTargetXRef.current - g.playerX;
          const step = Math.sign(dx) * Math.min(Math.abs(dx), speed * 1.4 * dt);
          g.playerX += step;
        } else {
          if (inputLeftRef.current) g.playerX -= speed * dt;
          if (inputRightRef.current) g.playerX += speed * dt;
        }
        const halfW = g.playerW / 2;
        g.playerX = Math.max(halfW + 10, Math.min(CANVAS_W - halfW - 10, g.playerX));

        // Spawn logic
        g.spawnTimer -= dt;
        if (g.spawnTimer <= 0) {
          spawnItem();
          const minInterval = Math.max(0.24, (0.78 - (g.wave - 1) * 0.065) / (overdriveRef.current ? 1.38 : 1));
          g.spawnTimer = minInterval * (0.8 + Math.random() * 0.4);
        }

        // Update falling items
        const trayY = CANVAS_H - 34;
        const kept: FallingItem[] = [];
        let hudDirty = false;

        for (let i = 0; i < g.items.length; i++) {
          const it = g.items[i];
          it.y += it.vy * dt;
          it.x += it.vx * dt;
          if (it.x < 22 || it.x > CANVAS_W - 22) {
            it.vx *= -1;
            it.x = Math.max(22, Math.min(CANVAS_W - 22, it.x));
          }
          it.rot += it.spin * dt;

          const hitY = it.y + it.radius >= trayY - 8 && it.y - it.radius <= trayY + 14;
          const hitX = Math.abs(it.x - g.playerX) <= halfW + it.radius * 0.72;

          if (hitY && hitX) {
            if (it.kind === 'hazard') {
              g.lives -= 1;
              g.combo = 1;
              g.comboHits = 0;
              g.shakeTimer = prefersReducedMotion ? 0 : 0.24;
              g.flashTimer = prefersReducedMotion ? 0 : 0.18;
              spawnBurst(it.x, it.y, '#ef4444', 12);
              addFloat(it.x, trayY - 18, '-1 LIFE', '#fca5a5');
              playTone(170, 68, 0.22, 'sawtooth', 0.08);
              hudDirty = true;
              if (g.lives <= 0) {
                if (g.score > g.best) {
                  g.best = g.score;
                  saveHighScore(g.best);
                }
                setHudScore(g.score);
                setHudBest(g.best);
                setHudWave(g.wave);
                setHudLives(0);
                setHudCombo(1);
                payoutIfNeeded(g.score, g.wave);
                phaseRef.current = 'GAME_OVER';
                setPhase('GAME_OVER');
                playTone(220, 82, 0.36, 'triangle', 0.08);
              }
            } else {
              const basePts = it.kind === 'star' ? 50 : it.kind === 'soda' ? 20 : 10;
              if (it.kind === 'star') {
                g.combo = Math.min(4, g.combo + 1);
                g.comboHits = 0;
              } else {
                g.comboHits += 1;
                if (g.comboHits >= 4) {
                  g.combo = Math.min(4, g.combo + 1);
                  g.comboHits = 0;
                }
              }
              const pts = Math.round(basePts * g.combo * (overdriveRef.current ? 1.5 : 1));
              g.score += pts;
              const nextWave = Math.floor(g.score / 150) + 1;
              if (nextWave > g.wave) {
                g.wave = nextWave;
                addFloat(CANVAS_W / 2, 110, `WAVE ${g.wave}`, '#fde68a');
                playTone(440, 880, 0.22, 'square', 0.05);
              }
              if (it.kind === 'soda') {
                g.boostTimer = 4.5;
                setBoostActive(true);
                spawnBurst(it.x, it.y, '#38bdf8', 10);
                addFloat(it.x, trayY - 18, `+${pts} WIDE`, '#7dd3fc');
                playTone(520, 920, 0.14, 'triangle', 0.06);
              } else if (it.kind === 'star') {
                spawnBurst(it.x, it.y, '#facc15', 14);
                addFloat(it.x, trayY - 18, `+${pts} STAR`, '#fef08a');
                playTone(620, 1180, 0.18, 'square', 0.055);
              } else {
                spawnBurst(it.x, it.y, '#f59e0b', 8);
                addFloat(it.x, trayY - 18, `+${pts}`, '#fde68a');
                playTone(440, 660, 0.09, 'square', 0.045);
              }
              if (g.score > g.best) {
                g.best = g.score;
                saveHighScore(g.best);
              }
              hudDirty = true;
            }
          } else if (it.y > CANVAS_H + 28) {
            if (it.kind !== 'hazard' && g.combo > 1) {
              g.combo = 1;
              g.comboHits = 0;
              hudDirty = true;
            }
          } else {
            kept.push(it);
          }
        }
        g.items = kept;

        if (hudDirty) {
          setHudScore(g.score);
          setHudBest(g.best);
          setHudWave(g.wave);
          setHudLives(g.lives);
          setHudCombo(g.combo);
        }
      }

      if (g.shakeTimer > 0) g.shakeTimer = Math.max(0, g.shakeTimer - dt);
      if (g.flashTimer > 0) g.flashTimer = Math.max(0, g.flashTimer - dt);

      g.particles = g.particles.filter((p) => {
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        return p.life < p.maxLife;
      });
      g.floats = g.floats.filter((f) => {
        f.life += dt;
        f.y -= 36 * dt;
        return f.life < f.maxLife;
      });

      // Render CRT backdrop
      ctx.save();
      if (g.shakeTimer > 0) {
        const amp = g.shakeTimer * 24;
        ctx.translate((Math.random() - 0.5) * amp, (Math.random() - 0.5) * amp);
      }

      // Diner cabinet night slate background
      ctx.fillStyle = '#090c12';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Subtle scrolling retro floor grid lines
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 40; gx < CANVAS_W; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, CANVAS_H);
        ctx.stroke();
      }
      const gridOff = (g.bgTime * 28) % 40;
      for (let gy = gridOff; gy < CANVAS_H; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(CANVAS_W, gy);
        ctx.stroke();
      }

      // Horizon shelf line under tray
      ctx.fillStyle = '#18140f';
      ctx.fillRect(0, CANVAS_H - 18, CANVAS_W, 18);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.fillRect(0, CANVAS_H - 19, CANVAS_W, 2);

      // Draw falling items
      for (let i = 0; i < g.items.length; i++) {
        const it = g.items[i];
        ctx.save();
        ctx.translate(it.x, it.y);
        ctx.rotate(it.rot);
        if (it.kind === 'pizza') drawPizza(ctx, it.radius);
        else if (it.kind === 'soda') drawSoda(ctx, it.radius);
        else if (it.kind === 'star') drawStar(ctx, it.radius);
        else drawHazardMask(ctx, it.radius);
        ctx.restore();
      }

      // Draw player diner tray
      const trayY = CANVAS_H - 34;
      const halfW = g.playerW / 2;
      const trayLeft = g.playerX - halfW;
      ctx.fillStyle = g.boostTimer > 0 ? '#38bdf8' : '#f59e0b';
      ctx.fillRect(trayLeft, trayY, g.playerW, 10);
      // Raised rim lips
      ctx.fillStyle = g.boostTimer > 0 ? '#e0f2fe' : '#fef3c7';
      ctx.fillRect(trayLeft - 3, trayY - 5, 6, 15);
      ctx.fillRect(trayLeft + g.playerW - 3, trayY - 5, 6, 15);
      ctx.fillRect(trayLeft + 4, trayY + 2, g.playerW - 8, 3);
      // Base shadow line
      ctx.fillStyle = '#111827';
      ctx.fillRect(trayLeft + 8, trayY + 10, g.playerW - 16, 4);

      // Particles
      for (let i = 0; i < g.particles.length; i++) {
        const p = g.particles[i];
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // Floating score text
      ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      for (let i = 0; i < g.floats.length; i++) {
        const f = g.floats[i];
        ctx.globalAlpha = Math.max(0, 1 - f.life / f.maxLife);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;

      // Brief red damage flash
      if (g.flashTimer > 0) {
        ctx.fillStyle = `rgba(220, 38, 38, ${Math.min(0.32, g.flashTimer * 1.6)})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // Subtle CRT scanlines
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      for (let sy = 0; sy < CANVAS_H; sy += 4) {
        ctx.fillRect(0, sy, CANVAS_W, 1);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [open, payoutIfNeeded]);

  if (!open) return null;

  const updatePointerX = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const rel = ((clientX - rect.left) / rect.width) * CANVAS_W;
    pointerTargetXRef.current = Math.max(0, Math.min(CANVAS_W, rel));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Midnight Arcade Cabinet"
      className="fixed inset-0 z-70 flex items-center justify-center bg-black/90 p-2 sm:p-4"
    >
      <div className="flex max-h-[calc(var(--app-h)*0.96)] w-full max-w-[540px] flex-col overflow-hidden border border-stone-700 bg-[#0b0e14] text-stone-100 shadow-2xl">
        {/* Cabinet Marquee Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-[#14100a] px-4 py-2.5">
          <div className="min-w-0">
            <h2 className="truncate font-display text-lg font-bold tracking-wider text-amber-300 uppercase sm:text-xl">
              Pizza Rush Arcade
            </h2>
            <div className="flex items-center gap-2 text-[11px] text-stone-400">
              <span>{locationLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-emerald-300">Cash ${Math.round(cash)}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={() => setShowLeaderboard((v) => !v)}
                className={`flex h-9 cursor-pointer items-center gap-1.5 border px-2.5 text-[11px] font-bold uppercase ${
                  showLeaderboard
                    ? 'border-amber-300 bg-amber-500/30 text-amber-100'
                    : 'border-stone-700 bg-stone-900 text-amber-300 hover:border-amber-300'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Top 10</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-400 hover:text-white"
              aria-label="Close arcade"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Unboxed Tabular HUD Strip */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-black/70 px-4 py-2 font-mono text-xs tabular-nums">
          <div className="flex items-center gap-3">
            <span className="text-amber-200">Score {hudScore}</span>
            <span aria-hidden="true" className="text-stone-600">·</span>
            <span className="text-stone-300">Wave {hudWave}</span>
            <span aria-hidden="true" className="text-stone-600">·</span>
            <span className={hudCombo > 1 ? 'font-bold text-emerald-300' : 'text-stone-400'}>
              {hudCombo}x
            </span>
          </div>
          <div className="flex items-center gap-3">
            {overdriveMode && (
              <span className="text-[11px] font-bold text-red-300">OVERDRIVE 1.5x</span>
            )}
            {boostActive && (
              <span className="text-[11px] font-bold text-sky-300">Wide Tray</span>
            )}
            <span className="flex items-center gap-1 text-red-400" aria-label={`Lives ${hudLives}`}>
              {Array.from({ length: 3 }).map((_, idx) => (
                <Heart
                  key={idx}
                  className={`h-3.5 w-3.5 ${idx < hudLives ? 'fill-red-500 text-red-400' : 'text-stone-700'}`}
                />
              ))}
            </span>
          </div>
        </div>

        {/* CRT Screen */}
        <div className="relative bg-black px-2 pt-2 sm:px-3 sm:pt-3">
          <div className="relative mx-auto overflow-hidden border border-stone-700 bg-[#090c12]">
            <canvas
              ref={canvasRef}
              width={CANVAS_W}
              height={CANVAS_H}
              className="block aspect-[4/3] w-full cursor-crosshair touch-none select-none"
              onPointerDown={(e) => {
                if (phaseRef.current !== 'PLAYING') return;
                updatePointerX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (phaseRef.current !== 'PLAYING') return;
                if (e.buttons === 1 || e.pointerType === 'touch') {
                  updatePointerX(e.clientX);
                }
              }}
              onPointerUp={() => {
                pointerTargetXRef.current = null;
              }}
            />

            {phase === 'TITLE' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090c12]/88 px-6 text-center">
                <h3 className="font-display text-3xl font-bold tracking-wider text-amber-300 uppercase sm:text-4xl">
                  Pizza Rush
                </h3>
                <p className="mt-2 max-w-xs text-xs leading-relaxed text-stone-300">
                  Catch falling pizza (+10), soda (+20 wide tray), and stars (+50). Dodge the red masks. Every 10 points pays out $2 cash.
                </p>
                <div className="mt-3 flex items-center gap-2 text-xs text-stone-400 tabular-nums">
                  <Trophy className="h-3.5 w-3.5 text-amber-400" />
                  <span>Best Score {hudBest}</span>
                  <span aria-hidden="true">·</span>
                  <span>Keys A/D or Drag</span>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOverdriveMode((v) => !v)}
                    className={`min-h-[44px] cursor-pointer border px-4 font-display text-xs font-bold tracking-wider uppercase whitespace-nowrap ${
                      overdriveMode
                        ? 'border-red-300 bg-red-600/30 text-red-100'
                        : 'border-stone-700 bg-stone-900 text-stone-300 hover:border-stone-400'
                    }`}
                  >
                    {overdriveMode ? 'Overdrive: ON (1.5x)' : 'Normal Speed'}
                  </button>
                  <button
                    type="button"
                    onClick={resetAndStart}
                    className="min-h-[44px] cursor-pointer border border-amber-300 bg-amber-500/25 px-7 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/40 whitespace-nowrap"
                  >
                    Start Game
                  </button>
                </div>
              </div>
            )}

            {phase === 'GAME_OVER' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090c12]/90 px-6 text-center">
                <h3 className="font-display text-3xl font-bold tracking-wider text-white uppercase">
                  Game Over
                </h3>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-3 font-mono text-xs tabular-nums">
                  <span className="text-amber-200">Score {hudScore}</span>
                  <span aria-hidden="true" className="text-stone-600">·</span>
                  <span className="text-stone-300">Best {hudBest}</span>
                  <span aria-hidden="true" className="text-stone-600">·</span>
                  <span className="text-stone-300">Wave {hudWave}</span>
                </div>
                <div className="mt-2 text-sm font-bold tabular-nums text-emerald-300">
                  {lastPayout > 0 ? `Earned +$${lastPayout} Cash` : 'Score 10+ points to earn cash'}
                </div>
                {newGlobalBest && (
                  <div className="mt-1 text-xs font-bold text-amber-300">
                    New Global High Score Saved!
                  </div>
                )}
                <div className="mt-5 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={resetAndStart}
                    className="flex min-h-[44px] cursor-pointer items-center gap-2 border border-amber-300 bg-amber-500/25 px-5 font-display text-sm font-bold tracking-wider text-amber-100 uppercase hover:bg-amber-500/40 whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="min-h-[44px] cursor-pointer border border-stone-600 bg-stone-900 px-5 font-display text-sm font-bold tracking-wider text-stone-200 uppercase hover:border-stone-400 whitespace-nowrap"
                  >
                    Exit
                  </button>
                </div>
              </div>
            )}

            {showLeaderboard && (
              <div className="absolute inset-0 flex flex-col bg-[#090c12]/96 p-4">
                <div className="mb-2 flex items-center justify-between border-b border-stone-800 pb-2">
                  <div className="flex items-center gap-2 font-display text-lg font-bold tracking-wider text-amber-300 uppercase">
                    <Trophy className="h-4 w-4" />
                    <span>Global Top 10</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLeaderboard(false)}
                    className="cursor-pointer border border-stone-700 px-2 py-0.5 text-[10px] font-bold text-stone-300 uppercase hover:border-stone-400"
                  >
                    Close
                  </button>
                </div>
                <div className="flex-1 space-y-1 overflow-y-auto font-mono text-xs tabular-nums">
                  {leaderboard.length === 0 ? (
                    <p className="py-8 text-center text-stone-400">
                      No global scores yet. Play a round to claim #1!
                    </p>
                  ) : (
                    leaderboard.map((row, idx) => {
                      const isMe = user?.uid === row.uid;
                      return (
                        <div
                          key={row.uid}
                          className={`flex items-center justify-between border px-2.5 py-1.5 ${
                            isMe
                              ? 'border-amber-400/70 bg-amber-950/30 text-amber-100'
                              : 'border-stone-800 bg-black/50 text-stone-200'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="w-5 text-amber-300">#{idx + 1}</span>
                            <span className="truncate font-semibold">{row.playerName}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-3">
                            <span className="text-[10px] text-stone-400">W{row.bestWave}</span>
                            <span className="font-bold text-emerald-300">{row.highScore}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Tactile Cabinet Controls Deck */}
        <div className="flex items-center justify-between gap-2 bg-[#14100a] px-3 py-2.5 sm:px-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                inputLeftRef.current = true;
                pointerTargetXRef.current = null;
              }}
              onPointerUp={() => {
                inputLeftRef.current = false;
              }}
              onPointerLeave={() => {
                inputLeftRef.current = false;
              }}
              onPointerCancel={() => {
                inputLeftRef.current = false;
              }}
              aria-label="Move tray left"
              className="flex h-11 w-14 cursor-pointer touch-manipulation select-none items-center justify-center border border-stone-700 bg-stone-900 text-stone-100 active:border-amber-400 active:bg-amber-950/60"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                inputRightRef.current = true;
                pointerTargetXRef.current = null;
              }}
              onPointerUp={() => {
                inputRightRef.current = false;
              }}
              onPointerLeave={() => {
                inputRightRef.current = false;
              }}
              onPointerCancel={() => {
                inputRightRef.current = false;
              }}
              aria-label="Move tray right"
              className="flex h-11 w-14 cursor-pointer touch-manipulation select-none items-center justify-center border border-stone-700 bg-stone-900 text-stone-100 active:border-amber-400 active:bg-amber-950/60"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-stone-400">
            <span className="hidden sm:inline tabular-nums">Best {hudBest}</span>
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[40px] cursor-pointer border border-stone-700 bg-stone-900 px-4 font-display text-xs font-bold tracking-wider text-stone-200 uppercase hover:border-stone-400 whitespace-nowrap"
            >
              Exit Arcade
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
