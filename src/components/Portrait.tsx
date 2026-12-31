import { useId, type CSSProperties } from 'react';
import { CHARACTERS } from '../data/characters';
import type { Emotion, HeroId } from '../engine/types';

export const EMOTIONS: Emotion[] = [
  'neutral',
  'smile',
  'soft',
  'sad',
  'surprised',
  'serious',
  'blush',
  'playful',
  'determined',
];

export const EMOTION_LABELS: Record<Emotion, string> = {
  neutral: '平静',
  smile: '微笑',
  soft: '温柔',
  sad: '难过',
  surprised: '惊讶',
  serious: '认真',
  blush: '害羞',
  playful: '俏皮',
  determined: '坚定',
};

interface Expr {
  eyeOpen: number;
  wink?: boolean;
  browTilt: number;
  browY: number;
  mouth: 'neutral' | 'smile' | 'soft' | 'sad' | 'o' | 'flat' | 'smirk' | 'open' | 'firm' | 'wavy';
  blush: number;
  sparkle: number;
  tear?: boolean;
}

const EXPRESSIONS: Record<Emotion, Expr> = {
  neutral: { eyeOpen: 1, browTilt: 0, browY: 0, mouth: 'neutral', blush: 0.18, sparkle: 0.5 },
  smile: { eyeOpen: 0.92, browTilt: 3, browY: -1, mouth: 'smile', blush: 0.32, sparkle: 0.85 },
  soft: { eyeOpen: 0.78, browTilt: 6, browY: 1, mouth: 'soft', blush: 0.38, sparkle: 0.6 },
  sad: { eyeOpen: 0.84, browTilt: 15, browY: 2, mouth: 'sad', blush: 0.12, sparkle: 0.2, tear: true },
  surprised: { eyeOpen: 1.28, browTilt: -2, browY: -5, mouth: 'o', blush: 0.22, sparkle: 1 },
  serious: { eyeOpen: 0.86, browTilt: -9, browY: 3, mouth: 'flat', blush: 0.05, sparkle: 0.35 },
  blush: { eyeOpen: 0.86, browTilt: 11, browY: 1, mouth: 'wavy', blush: 1, sparkle: 0.7 },
  playful: { eyeOpen: 1, wink: true, browTilt: 4, browY: -2, mouth: 'smirk', blush: 0.34, sparkle: 0.95 },
  determined: { eyeOpen: 0.98, browTilt: -12, browY: 3, mouth: 'firm', blush: 0.08, sparkle: 1 },
};

interface Palette {
  hair: string;
  hairLight: string;
  hairShine: string;
  hairLine: string;
  lip: string;
  lash: string;
}

const PALETTES: Record<HeroId, Palette> = {
  lin: { hair: '#3A2327', hairLight: '#6B4140', hairShine: '#9A6253', hairLine: '#24141A', lip: '#C2505E', lash: '#2E1B20' },
  su: { hair: '#5A382C', hairLight: '#96603F', hairShine: '#C98F62', hairLine: '#38211A', lip: '#D1606C', lash: '#33201C' },
  gu: { hair: '#17141F', hairLight: '#3C324C', hairShine: '#7C4D68', hairLine: '#0C0A12', lip: '#BE2748', lash: '#0E0B14' },
  shen: { hair: '#2A2944', hairLight: '#57508F', hairShine: '#A095EA', hairLine: '#1A1930', lip: '#C46A7C', lash: '#232040' },
  tang: { hair: '#C9758F', hairLight: '#F0A4B8', hairShine: '#FFD6E0', hairLine: '#9C5069', lip: '#E0678B', lash: '#7C3D53' },
};

const TORSO_PATH =
  'M 210 300 C 178 300 148 312 116 330 C 82 350 60 392 50 452 L 32 640 L 388 640 L 370 452 C 360 392 338 350 304 330 C 272 312 242 300 210 300 Z';

const FACE_PATH =
  'M 210 82 C 258 82 292 116 291 168 C 290 205 278 236 255 260 C 240 276 224 286 210 286 C 196 286 180 276 165 260 C 142 236 130 205 129 168 C 128 116 162 82 210 82 Z';

function eyeShape(cx: number, open: number): string {
  const up = 196 - 20 * open;
  const lo = 196 + 13 * open;
  return `M ${cx - 23} 196 Q ${cx - 12} ${up} ${cx} ${up - 1} Q ${cx + 13} ${up} ${cx + 23} 196 Q ${cx + 12} ${lo} ${cx} ${lo} Q ${cx - 12} ${lo} ${cx - 23} 196 Z`;
}

function mouthPath(kind: Expr['mouth']): { d: string; fill?: boolean } {
  switch (kind) {
    case 'smile':
      return { d: 'M 190 246 Q 210 268 230 246 Q 210 256 190 246 Z', fill: true };
    case 'soft':
      return { d: 'M 197 250 Q 210 260 223 250' };
    case 'sad':
      return { d: 'M 196 259 Q 210 248 224 259' };
    case 'o':
      return { d: 'M 210 243 C 218 243 219 252 218 256 C 217 264 203 264 202 256 C 201 252 202 243 210 243 Z', fill: true };
    case 'flat':
      return { d: 'M 197 253 L 223 253' };
    case 'smirk':
      return { d: 'M 193 253 Q 211 263 229 245' };
    case 'open':
      return { d: 'M 190 245 Q 210 242 230 245 Q 226 270 210 270 Q 194 270 190 245 Z', fill: true };
    case 'firm':
      return { d: 'M 195 255 Q 210 249 225 255' };
    case 'wavy':
      return { d: 'M 196 253 Q 203 247 210 253 Q 217 259 224 251' };
    case 'neutral':
    default:
      return { d: 'M 198 252 Q 210 257 222 252' };
  }
}

interface PortraitProps {
  charId: HeroId;
  emotion?: Emotion;
  talking?: boolean;
  dim?: boolean;
  className?: string;
  /** Set to false when the portrait carries its own accessible label. */
  decorative?: boolean;
  style?: CSSProperties;
}

/**
 * Original hand-built SVG portrait: five heroines, nine expressions, layered hair / outfit / eye art.
 * No external art or photos are used anywhere in the game.
 */
export function Portrait({
  charId,
  emotion = 'neutral',
  talking = false,
  dim = false,
  className = '',
  decorative = true,
  style,
}: PortraitProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const c = CHARACTERS[charId];
  const p = PALETTES[charId];
  const ex = EXPRESSIONS[emotion] ?? EXPRESSIONS.neutral;
  const mouth = mouthPath(ex.mouth);

  const id = (name: string) => `${uid}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;

  const renderEye = (cx: number, closed: 'none' | 'wink' | 'arc') => {
    if (closed !== 'none') {
      return (
        <g>
          <path
            d={`M ${cx - 22} 200 Q ${cx} 178 ${cx + 22} 200`}
            fill="none"
            stroke={p.lash}
            strokeWidth={4.6}
            strokeLinecap="round"
          />
          <path d={`M ${cx + (cx < 210 ? -22 : 22)} 200 l ${cx < 210 ? -5 : 5} 4`} stroke={p.lash} strokeWidth={3.4} strokeLinecap="round" />
        </g>
      );
    }
    const open = ex.eyeOpen;
    const clip = id(`eyeclip${cx}`);
    const top = 196 - 20 * open;
    const bot = 196 + 13 * open;
    return (
      <g>
        <clipPath id={clip}>
          <path d={eyeShape(cx, open)} />
        </clipPath>
        <path d={eyeShape(cx, open)} fill="#fffaf6" />
        <g clipPath={`url(#${clip})`}>
          {/* iris */}
          <circle cx={cx} cy={197} r={12.5} fill={url('iris')} />
          <circle cx={cx} cy={197} r={12.5} fill="none" stroke={c.colorDeep} strokeOpacity={0.55} strokeWidth={1.6} />
          <circle cx={cx} cy={198} r={5.4} fill="#1d1118" />
          {/* upper shadow on the eyeball */}
          <path d={`M ${cx - 26} ${top - 4} L ${cx + 26} ${top - 4} L ${cx + 26} ${top + 7} Q ${cx} ${top + 2} ${cx - 26} ${top + 7} Z`} fill="#3a1f2a" opacity={0.24} />
          {/* highlights */}
          <circle cx={cx + 4.5} cy={191.5} r={3.6} fill="#ffffff" opacity={0.92} />
          <circle cx={cx - 4.5} cy={203} r={1.7} fill="#ffffff" opacity={0.75} />
          {ex.sparkle > 0.7 && <circle cx={cx - 5} cy={189.5} r={1.5} fill="#ffffff" opacity={ex.sparkle} />}
        </g>
        {/* upper lash line */}
        <path
          d={`M ${cx - 24} 196 Q ${cx - 12} ${top - 3} ${cx} ${top - 4} Q ${cx + 12} ${top - 3} ${cx + 24} 196`}
          fill="none"
          stroke={p.lash}
          strokeWidth={4.8}
          strokeLinecap="round"
        />
        {/* outer lash flick */}
        <path
          d={cx < 210 ? `M ${cx - 23} 195 l -6 -4` : `M ${cx + 23} 195 l 6 -4`}
          stroke={p.lash}
          strokeWidth={3.2}
          strokeLinecap="round"
        />
        {/* lower lash hint */}
        <path
          d={`M ${cx - 12} ${bot + 1} Q ${cx} ${bot + 4} ${cx + 12} ${bot + 1}`}
          fill="none"
          stroke={p.lash}
          strokeOpacity={0.45}
          strokeWidth={2}
          strokeLinecap="round"
        />
      </g>
    );
  };

  const brow = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    const cx = isLeft ? 170 : 250;
    const rotate = isLeft ? -ex.browTilt : ex.browTilt;
    return (
      <g transform={`translate(0 ${ex.browY}) rotate(${rotate} ${cx} 160)`}>
        <path
          d={isLeft ? 'M 148 164 Q 168 155 191 161' : 'M 229 161 Q 252 155 272 164'}
          fill="none"
          stroke={p.hairLine}
          strokeWidth={charId === 'gu' ? 5 : 4.2}
          strokeLinecap="round"
          opacity={0.9}
        />
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 420 640"
      className={`portrait-svg portrait-${charId} emotion-${emotion} ${talking ? 'is-talking' : ''} ${dim ? 'is-dim' : ''} ${className}`.trim()}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : `${c.name} · ${EMOTION_LABELS[emotion]}`}
      aria-hidden={decorative ? true : undefined}
      style={style}
    >
      <defs>
        <linearGradient id={id('skin')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffeadb" />
          <stop offset="0.55" stopColor="#fcd9c6" />
          <stop offset="1" stopColor="#f1bfa9" />
        </linearGradient>
        <linearGradient id={id('neck')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e9ae9b" />
          <stop offset="0.5" stopColor="#f7cfbd" />
          <stop offset="1" stopColor="#f4c4b0" />
        </linearGradient>
        <linearGradient id={id('hair')} x1="0" y1="0" x2="0.3" y2="1">
          <stop offset="0" stopColor={p.hairLight} />
          <stop offset="0.45" stopColor={p.hair} />
          <stop offset="1" stopColor={p.hairLine} />
        </linearGradient>
        <linearGradient id={id('hairShine')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor={p.hairShine} stopOpacity="0" />
          <stop offset="0.5" stopColor={p.hairShine} stopOpacity="0.85" />
          <stop offset="1" stopColor={p.hairShine} stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('iris')} cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor={c.colorDeep} />
          <stop offset="0.4" stopColor={c.eyeColor} />
          <stop offset="1" stopColor={c.colorSoft} />
        </radialGradient>
        <radialGradient id={id('blush')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ff7d9c" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ff7d9c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('lip')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.lip} />
          <stop offset="1" stopColor="#7d2c3c" />
        </linearGradient>
        <linearGradient id={id('cloth')} x1="0" y1="0" x2="0.25" y2="1">
          <stop offset="0" stopColor={c.colorSoft} />
          <stop offset="0.35" stopColor={c.color} />
          <stop offset="1" stopColor={c.colorDeep} />
        </linearGradient>
        <linearGradient id={id('clothDeep')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c.colorDeep} />
          <stop offset="1" stopColor="#120d1c" />
        </linearGradient>
        <linearGradient id={id('cream')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fffaf2" />
          <stop offset="1" stopColor="#e9dccb" />
        </linearGradient>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe9b8" />
          <stop offset="0.5" stopColor="#e7b25f" />
          <stop offset="1" stopColor="#a8722d" />
        </linearGradient>
        <clipPath id={id('torsoClip')}>
          <path d={TORSO_PATH} />
        </clipPath>
        <clipPath id={id('faceClip')}>
          <path d={FACE_PATH} />
        </clipPath>
      </defs>

      {/* ── Back hair ─────────────────────────────────────────── */}
      <g className="p-hair-back">
        {charId === 'lin' && (
          <>
            <circle cx="316" cy="112" r="34" fill={url('hair')} />
            <path d="M 294 92 Q 322 84 344 112" fill="none" stroke={p.hairLine} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
            <path d="M 300 128 Q 328 142 346 124" fill="none" stroke={p.hairLine} strokeWidth="3" strokeLinecap="round" opacity="0.5" />
            <path
              d="M 128 150 C 116 108 154 74 210 74 C 266 74 304 108 296 150 C 300 196 298 236 286 268 C 270 286 244 292 230 286 L 190 286 C 174 292 150 286 136 268 C 122 236 122 196 128 150 Z"
              fill={url('hair')}
            />
            <path d="M 300 100 L 340 122" stroke={url('gold')} strokeWidth="5" strokeLinecap="round" />
            <circle cx="341" cy="122" r="5" fill="#ffe3a8" />
          </>
        )}
        {charId === 'su' && (
          <>
            <path
              d="M 210 56 C 148 56 110 100 106 160 C 102 198 94 228 90 266 C 86 302 96 334 116 356 C 110 322 114 294 126 272 C 118 308 122 346 146 370 C 142 338 150 306 164 282 L 256 282 C 270 306 278 338 274 370 C 298 346 302 308 294 272 C 306 294 310 322 304 356 C 324 334 334 302 330 266 C 326 228 318 198 314 160 C 310 100 272 56 210 56 Z"
              fill={url('hair')}
            />
            <path d="M 118 300 C 106 326 108 344 122 356" fill="none" stroke={p.hairLine} strokeWidth="3.4" strokeLinecap="round" opacity="0.55" />
            <path d="M 300 298 C 314 324 312 342 298 356" fill="none" stroke={p.hairLine} strokeWidth="3.4" strokeLinecap="round" opacity="0.55" />
          </>
        )}
        {charId === 'gu' && (
          <>
            <path
              d="M 210 66 C 156 66 116 102 112 160 C 108 204 102 254 102 302 C 102 324 110 338 124 346 C 126 322 130 302 136 288 L 148 288 C 152 276 158 270 166 266 L 254 266 C 262 270 268 276 272 288 L 284 288 C 290 302 294 322 296 346 C 310 338 318 324 318 302 C 318 254 312 204 308 160 C 304 102 264 66 210 66 Z"
              fill={url('hair')}
            />
            <path d="M 124 320 L 130 344" stroke={p.hairShine} strokeWidth="3" opacity="0.4" strokeLinecap="round" />
            <path d="M 296 320 L 290 344" stroke={p.hairShine} strokeWidth="3" opacity="0.4" strokeLinecap="round" />
          </>
        )}
        {charId === 'shen' && (
          <>
            <path
              d="M 210 58 C 150 58 110 98 106 160 C 100 240 84 360 76 470 C 72 522 74 568 86 600 L 134 604 C 122 562 122 520 126 470 L 136 316 L 284 316 L 294 470 C 298 520 298 562 286 604 L 334 600 C 346 568 348 522 344 470 C 336 360 320 240 314 160 C 310 98 270 58 210 58 Z"
              fill={url('hair')}
            />
            <path d="M 92 500 C 88 540 92 570 100 594" fill="none" stroke={p.hairShine} strokeWidth="3.6" opacity="0.35" strokeLinecap="round" />
            <path d="M 328 500 C 332 540 328 570 320 594" fill="none" stroke={p.hairShine} strokeWidth="3.6" opacity="0.35" strokeLinecap="round" />
          </>
        )}
        {charId === 'tang' && (
          <>
            <path
              d="M 130 94 C 90 82 54 108 42 156 C 30 206 40 270 60 318 C 64 350 84 374 110 388 C 96 358 96 330 108 300 C 88 262 76 210 84 164 C 90 136 106 116 132 112 Z"
              fill={url('hair')}
            />
            <path
              d="M 290 94 C 330 82 366 108 378 156 C 390 206 380 270 360 318 C 356 350 336 374 310 388 C 324 358 324 330 312 300 C 332 262 344 210 336 164 C 330 136 314 116 288 112 Z"
              fill={url('hair')}
            />
            <path d="M 78 170 C 64 220 70 270 88 318" fill="none" stroke={p.hairShine} strokeWidth="5" opacity="0.5" strokeLinecap="round" />
            <path d="M 342 170 C 356 220 350 270 332 318" fill="none" stroke={p.hairShine} strokeWidth="5" opacity="0.5" strokeLinecap="round" />
            <path
              d="M 130 142 C 126 98 164 72 210 72 C 256 72 294 98 290 142 C 298 190 294 236 278 268 L 142 268 C 126 236 122 190 130 142 Z"
              fill={url('hair')}
            />
          </>
        )}
      </g>

      {/* ── Outfit / torso ────────────────────────────────────── */}
      <g className="p-torso">
        <path d={TORSO_PATH} fill={url('cloth')} />
        <g clipPath={url('torsoClip')}>
          {charId === 'lin' && (
            <>
              <path d="M 186 308 L 210 404 L 234 308 Z" fill={url('cream')} />
              <path d="M 210 380 L 210 640" stroke="#d8c7b3" strokeWidth="2.4" />
              {/* lapels */}
              <path d="M 184 308 L 156 334 L 196 438 L 214 400 Z" fill={c.colorDeep} opacity="0.9" />
              <path d="M 236 308 L 264 334 L 224 438 L 206 400 Z" fill={c.colorDeep} opacity="0.9" />
              <path d="M 160 334 L 196 438" stroke={c.colorSoft} strokeWidth="3" opacity="0.6" />
              <path d="M 260 334 L 224 438" stroke={c.colorSoft} strokeWidth="3" opacity="0.6" />
              <path d="M 116 330 C 130 380 126 430 110 640" fill="none" stroke={c.colorDeep} strokeWidth="3" opacity="0.35" />
              <path d="M 304 330 C 290 380 294 430 310 640" fill="none" stroke={c.colorDeep} strokeWidth="3" opacity="0.35" />
              {/* necklace + pin */}
              <path d="M 192 318 Q 210 340 228 318" fill="none" stroke={url('gold')} strokeWidth="2.6" />
              <circle cx="210" cy="342" r="5" fill={url('gold')} stroke="#8f5a22" strokeWidth="1" />
              <circle cx="252" cy="384" r="6" fill={url('gold')} stroke="#8f5a22" strokeWidth="1" />
              <path d="M 246 392 L 258 392" stroke={url('gold')} strokeWidth="3" strokeLinecap="round" />
            </>
          )}

          {charId === 'su' && (
            <>
              {/* cream tee */}
              <path d="M 186 306 Q 210 328 234 306 L 228 360 L 236 640 L 184 640 L 192 360 Z" fill={url('cream')} />
              <path d="M 150 336 C 146 420 140 520 128 640" fill="none" stroke={c.colorDeep} strokeWidth="4" opacity="0.55" />
              <path d="M 270 336 C 274 420 280 520 292 640" fill="none" stroke={c.colorDeep} strokeWidth="4" opacity="0.55" />
              <path d="M 170 326 C 150 360 142 420 140 470" fill="none" stroke="#ffffff" strokeWidth="3" opacity="0.35" />
              {/* camera strap */}
              <path d="M 146 330 C 158 430 176 500 190 548" fill="none" stroke="#4d3327" strokeWidth="10" strokeLinecap="round" />
              <path d="M 274 330 C 262 430 244 500 230 548" fill="none" stroke="#4d3327" strokeWidth="10" strokeLinecap="round" />
              <path d="M 146 330 C 158 430 176 500 190 548" fill="none" stroke="#9a6b4c" strokeWidth="2.4" strokeDasharray="7 7" opacity="0.8" />
              <path d="M 274 330 C 262 430 244 500 230 548" fill="none" stroke="#9a6b4c" strokeWidth="2.4" strokeDasharray="7 7" opacity="0.8" />
              {/* camera */}
              <rect x="150" y="540" width="120" height="90" rx="14" fill="#221f29" stroke="#0e0c14" strokeWidth="3" />
              <rect x="150" y="540" width="120" height="24" rx="12" fill="#a9a4b4" />
              <rect x="172" y="542" width="26" height="12" rx="3" fill="#37323f" />
              <rect x="236" y="544" width="18" height="8" rx="3" fill="#e7b25f" />
              <circle cx="210" cy="592" r="34" fill="#0f0d15" stroke="#5e586b" strokeWidth="4" />
              <circle cx="210" cy="592" r="23" fill={url('clothDeep')} />
              <circle cx="210" cy="592" r="14" fill={c.colorSoft} opacity="0.75" />
              <circle cx="203" cy="584" r="4.5" fill="#ffffff" opacity="0.85" />
              <rect x="246" y="558" width="14" height="7" rx="3" fill="#ff9fb8" />
            </>
          )}

          {charId === 'gu' && (
            <>
              {/* décolletage + inner top */}
              <path d="M 188 306 Q 210 320 232 306 L 228 398 L 192 398 Z" fill={url('neck')} />
              <path d="M 192 398 L 210 384 L 228 398 L 236 640 L 184 640 Z" fill="#17131f" />
              {/* crimson satin lapels */}
              <path d="M 184 306 L 148 334 L 188 452 L 214 398 Z" fill={c.color} />
              <path d="M 236 306 L 272 334 L 232 452 L 206 398 Z" fill={c.color} />
              <path d="M 152 336 L 188 448 L 200 420" fill="none" stroke="#ffb3c7" strokeWidth="2.6" opacity="0.55" />
              <path d="M 268 336 L 232 448 L 220 420" fill="none" stroke="#ffb3c7" strokeWidth="2.6" opacity="0.55" />
              <path d="M 148 334 L 132 360 L 150 372 L 160 350 Z" fill={c.colorDeep} />
              <path d="M 272 334 L 288 360 L 270 372 L 260 350 Z" fill={c.colorDeep} />
              {/* seams + button */}
              <path d="M 118 334 C 132 392 128 450 112 640" fill="none" stroke="#000000" strokeWidth="4" opacity="0.35" />
              <path d="M 302 334 C 288 392 292 450 308 640" fill="none" stroke="#000000" strokeWidth="4" opacity="0.35" />
              <circle cx="210" cy="470" r="6" fill={url('gold')} />
              {/* necklace */}
              <path d="M 194 318 Q 210 344 226 318" fill="none" stroke={url('gold')} strokeWidth="2.4" />
              <path d="M 210 340 L 215 350 L 210 360 L 205 350 Z" fill="#ff5d7c" stroke="#ffe2b0" strokeWidth="1.4" />
            </>
          )}

          {charId === 'shen' && (
            <>
              {/* blouse */}
              <path d="M 184 306 Q 210 342 236 306 L 248 380 L 210 452 L 172 380 Z" fill={url('cream')} />
              <path d="M 210 340 L 210 452" stroke="#d9cdbd" strokeWidth="2.4" />
              {/* rounded collar */}
              <path d="M 186 306 Q 168 318 172 340 Q 196 342 208 320 Q 198 310 186 306 Z" fill="#fffdf8" stroke="#d9cdbd" strokeWidth="2" />
              <path d="M 234 306 Q 252 318 248 340 Q 224 342 212 320 Q 222 310 234 306 Z" fill="#fffdf8" stroke="#d9cdbd" strokeWidth="2" />
              {/* cardigan bands + buttons */}
              <path d="M 172 330 C 184 372 198 404 210 424 C 222 404 236 372 248 330" fill="none" stroke={c.colorSoft} strokeWidth="14" strokeLinecap="round" />
              <path d="M 172 330 C 184 372 198 404 210 424 C 222 404 236 372 248 330" fill="none" stroke={c.colorDeep} strokeWidth="2.6" strokeDasharray="4 7" opacity="0.55" />
              <circle cx="210" cy="458" r="7" fill="#fff7ec" stroke="#9b8a74" strokeWidth="1.6" />
              <circle cx="210" cy="506" r="7" fill="#fff7ec" stroke="#9b8a74" strokeWidth="1.6" />
              <circle cx="210" cy="554" r="7" fill="#fff7ec" stroke="#9b8a74" strokeWidth="1.6" />
              <path d="M 122 340 C 112 420 108 520 102 640" fill="none" stroke={c.colorDeep} strokeWidth="3" opacity="0.35" />
              <path d="M 298 340 C 308 420 312 520 318 640" fill="none" stroke={c.colorDeep} strokeWidth="3" opacity="0.35" />
              {/* music note pin */}
              <g transform="translate(258 378) rotate(12)">
                <circle cx="0" cy="14" r="6" fill={url('gold')} />
                <path d="M 6 14 L 6 -10 L 20 -14 L 20 -6 L 10 -3" fill="none" stroke={url('gold')} strokeWidth="3.4" strokeLinejoin="round" />
              </g>
            </>
          )}

          {charId === 'tang' && (
            <>
              {/* hood behind neck */}
              <path d="M 138 330 C 150 286 180 268 210 268 C 240 268 270 286 282 330 C 262 318 236 310 210 310 C 184 310 158 318 138 330 Z" fill={c.colorDeep} />
              <path d="M 162 316 C 172 288 192 278 210 278 C 228 278 248 288 258 316" fill="none" stroke={c.colorSoft} strokeWidth="3" opacity="0.6" />
              {/* drawstrings */}
              <path d="M 194 344 C 190 378 192 412 196 446" fill="none" stroke="#fff8fa" strokeWidth="6" strokeLinecap="round" />
              <path d="M 226 344 C 230 378 228 412 224 446" fill="none" stroke="#fff8fa" strokeWidth="6" strokeLinecap="round" />
              <rect x="191" y="444" width="10" height="16" rx="4" fill="#ffe08a" />
              <rect x="221" y="444" width="10" height="16" rx="4" fill="#ffe08a" />
              {/* pocket */}
              <path d="M 124 574 Q 210 530 296 574" fill="none" stroke={c.colorDeep} strokeWidth="5" opacity="0.5" strokeLinecap="round" />
              <path d="M 124 574 L 112 640" fill="none" stroke={c.colorDeep} strokeWidth="4" opacity="0.35" />
              <path d="M 296 574 L 308 640" fill="none" stroke={c.colorDeep} strokeWidth="4" opacity="0.35" />
              <path d="M 110 336 C 98 420 98 520 108 640" fill="none" stroke={c.colorDeep} strokeWidth="4" opacity="0.3" />
              <path d="M 310 336 C 322 420 322 520 312 640" fill="none" stroke={c.colorDeep} strokeWidth="4" opacity="0.3" />
              {/* star patch */}
              <path
                d="M 268 386 l 5 11 12 2 -9 8 2 12 -10 -6 -10 6 2 -12 -9 -8 12 -2 Z"
                fill="#ffe08a"
                stroke="#c98a2c"
                strokeWidth="1.6"
              />
              {/* small heart print */}
              <path d="M 142 430 c -6 -8 -18 -2 -12 8 l 12 12 12 -12 c 6 -10 -6 -16 -12 -8 Z" fill="#fff3f7" opacity="0.75" />
            </>
          )}

          {/* soft shading at the bottom & sides of the torso */}
          <rect x="0" y="560" width="420" height="90" fill="#080610" opacity="0.28" />
          <path d="M 32 640 L 120 320 L 60 320 Z" fill="#080610" opacity="0.18" />
          <path d="M 388 640 L 300 320 L 360 320 Z" fill="#080610" opacity="0.18" />
        </g>
        <path d={TORSO_PATH} fill="none" stroke={c.colorDeep} strokeWidth="2.4" opacity="0.55" />
      </g>

      {/* ── Neck ──────────────────────────────────────────────── */}
      <g className="p-neck">
        <path d="M 188 254 L 188 304 Q 210 324 232 304 L 232 254 Z" fill={url('neck')} />
        <path d="M 188 262 Q 210 296 232 262 L 232 254 L 188 254 Z" fill="#b56a5e" opacity="0.3" />
        {charId === 'tang' && (
          <>
            <rect x="186" y="290" width="48" height="11" rx="5.5" fill="#1c1622" />
            <path d="M 210 302 c -5 -6 -13 -2 -9 5 l 9 9 9 -9 c 4 -7 -4 -11 -9 -5 Z" fill={url('gold')} />
          </>
        )}
      </g>

      {/* ── Ears ──────────────────────────────────────────────── */}
      <ellipse cx="128" cy="194" rx="12" ry="21" fill="#f8cdb8" />
      <ellipse cx="292" cy="194" rx="12" ry="21" fill="#f8cdb8" />
      <path d="M 124 190 Q 129 196 125 203" fill="none" stroke="#d59a86" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M 296 190 Q 291 196 295 203" fill="none" stroke="#d59a86" strokeWidth="2.2" strokeLinecap="round" />

      {/* ── Face ──────────────────────────────────────────────── */}
      <g className="p-face">
        <path d={FACE_PATH} fill={url('skin')} />
        <g clipPath={url('faceClip')}>
          {/* forehead / cheek shading */}
          <path d="M 128 150 C 160 110 260 110 292 150 L 292 82 L 128 82 Z" fill="#c98a7c" opacity="0.12" />
          <path d="M 128 210 C 136 250 160 276 200 288 L 128 288 Z" fill="#d99383" opacity="0.16" />
          <path d="M 292 210 C 284 250 260 276 220 288 L 292 288 Z" fill="#d99383" opacity="0.16" />
        </g>

        {/* blush */}
        <g style={{ opacity: Math.min(1, ex.blush * 0.82) }}>
          <ellipse cx="154" cy="226" rx="26" ry="14" fill={url('blush')} />
          <ellipse cx="266" cy="226" rx="26" ry="14" fill={url('blush')} />
          {ex.blush > 0.6 && (
            <g stroke="#ff6f8f" strokeWidth="2.4" strokeLinecap="round" opacity="0.65">
              <path d="M 146 222 l 6 8 M 155 220 l 6 8 M 164 222 l 6 8" />
              <path d="M 250 222 l 6 8 M 259 220 l 6 8 M 268 222 l 6 8" />
            </g>
          )}
        </g>

        {brow('left')}
        {brow('right')}

        {renderEye(172, 'none')}
        {renderEye(248, ex.wink ? 'arc' : 'none')}

        {/* nose */}
        <path d="M 209 214 Q 205 222 211 225" fill="none" stroke="#cc8b7c" strokeWidth="2.6" strokeLinecap="round" />

        {/* mouth */}
        {mouth.fill ? (
          <>
            <path d={mouth.d} fill={url('lip')} stroke="#7d2c3c" strokeWidth="1.4" strokeLinejoin="round" />
            {ex.mouth === 'o' || ex.mouth === 'open' ? (
              <ellipse cx="210" cy={ex.mouth === 'o' ? 257 : 261} rx="6" ry="3.2" fill="#ff8fa3" opacity="0.7" />
            ) : (
              <path d="M 198 255 Q 210 262 222 255" fill="none" stroke="#ffb3c0" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
            )}
          </>
        ) : (
          <>
            <path d={mouth.d} fill="none" stroke={p.lip} strokeWidth="4" strokeLinecap="round" />
            <path d="M 203 260 Q 210 263 217 260" fill="none" stroke="#d48a90" strokeWidth="2.2" strokeLinecap="round" opacity="0.5" />
          </>
        )}

        {/* tear for sad */}
        {ex.tear && (
          <g>
            <path d="M 154 206 Q 149 216 154 221 Q 160 216 154 206 Z" fill="#bfe6ff" opacity="0.85" />
            <circle cx="153" cy="216" r="1.6" fill="#ffffff" opacity="0.9" />
          </g>
        )}
      </g>

      {/* ── Front hair & accessories ──────────────────────────── */}
      <g className="p-hair-front">
        {charId === 'lin' && (
          <>
            <path
              d="M 129 178 C 120 122 160 76 212 76 C 264 76 300 112 294 174 C 286 150 268 130 242 118 C 232 140 212 154 184 158 C 164 160 144 166 129 178 Z"
              fill={url('hair')}
            />
            <path d="M 130 170 C 124 208 132 246 148 270 C 140 238 142 204 152 176 Z" fill={url('hair')} />
            <path d="M 292 168 C 298 206 292 244 278 266 C 284 234 282 200 272 172 Z" fill={url('hair')} />
            <path d="M 158 124 C 178 100 216 92 252 100" fill="none" stroke={url('hairShine')} strokeWidth="9" strokeLinecap="round" />
            <path d="M 206 122 C 222 134 240 136 258 124" fill="none" stroke={p.hairLine} strokeWidth="2.6" strokeLinecap="round" opacity="0.55" />
            <circle cx="128" cy="222" r="5.5" fill={url('gold')} />
            <circle cx="292" cy="222" r="5.5" fill={url('gold')} />
          </>
        )}

        {charId === 'su' && (
          <>
            <path
              d="M 128 172 C 124 114 162 76 210 78 C 260 76 296 114 292 172 C 282 146 262 124 236 114 C 222 136 200 150 176 152 C 162 136 148 134 142 140 C 136 150 132 160 128 172 Z"
              fill={url('hair')}
            />
            <path d="M 130 168 C 116 214 112 264 124 310 C 128 334 144 350 158 352 C 142 330 138 300 142 268 C 146 236 150 202 152 176 Z" fill={url('hair')} />
            <path d="M 292 166 C 308 210 314 256 304 300 C 300 324 286 342 272 348 C 286 324 288 294 284 262 C 280 232 276 200 272 174 Z" fill={url('hair')} />
            <path d="M 168 128 C 190 104 230 98 262 112" fill="none" stroke={url('hairShine')} strokeWidth="9" strokeLinecap="round" />
            <path d="M 124 278 C 118 300 124 322 138 334" fill="none" stroke={p.hairLine} strokeWidth="2.6" strokeLinecap="round" opacity="0.5" />
            <path d="M 298 272 C 304 296 298 318 284 330" fill="none" stroke={p.hairLine} strokeWidth="2.6" strokeLinecap="round" opacity="0.5" />
            {/* hair clip */}
            <g transform="rotate(-24 146 150)">
              <rect x="132" y="144" width="30" height="7" rx="3.5" fill={c.color} stroke={c.colorDeep} strokeWidth="1.4" />
              <rect x="136" y="153" width="24" height="6" rx="3" fill={c.colorSoft} stroke={c.colorDeep} strokeWidth="1.2" />
            </g>
          </>
        )}

        {charId === 'gu' && (
          <>
            <path
              d="M 126 174 C 122 116 160 76 212 76 C 264 76 300 112 296 170 C 284 144 262 124 246 112 C 226 138 188 158 144 168 C 138 170 132 172 126 174 Z"
              fill={url('hair')}
            />
            <path d="M 126 170 C 118 216 122 270 134 316 C 138 276 146 230 154 190 C 146 182 136 176 126 170 Z" fill={url('hair')} />
            <path d="M 296 168 C 304 210 302 256 292 296 C 288 260 282 220 272 182 Z" fill={url('hair')} />
            <path d="M 170 130 C 198 104 236 96 270 112" fill="none" stroke={url('hairShine')} strokeWidth="8" strokeLinecap="round" />
            <path d="M 250 112 C 228 134 196 152 160 162" fill="none" stroke={p.hairLine} strokeWidth="2.6" strokeLinecap="round" opacity="0.6" />
            {/* geometric earrings */}
            <g fill="none" stroke={url('gold')} strokeWidth="3">
              <path d="M 126 226 L 126 244 L 136 252 L 126 260 L 116 252 L 126 244" />
              <path d="M 294 226 L 294 244 L 304 252 L 294 260 L 284 252 L 294 244" />
            </g>
            <circle cx="126" cy="252" r="3" fill="#ff5d7c" />
            <circle cx="294" cy="252" r="3" fill="#ff5d7c" />
          </>
        )}

        {charId === 'shen' && (
          <>
            <path
              d="M 129 172 C 124 114 162 76 210 76 C 258 76 296 114 291 172 C 280 148 264 130 242 120 C 230 140 218 150 208 152 C 204 138 192 122 176 116 C 154 130 140 148 129 172 Z"
              fill={url('hair')}
            />
            <path d="M 129 170 C 118 226 118 292 126 352 C 132 400 128 446 118 486 C 142 452 150 402 148 350 C 146 292 146 232 152 180 Z" fill={url('hair')} />
            <path d="M 291 170 C 302 226 302 292 294 352 C 288 400 292 446 302 486 C 278 452 270 402 272 350 C 274 292 274 232 268 180 Z" fill={url('hair')} />
            <path d="M 164 128 C 186 104 230 98 264 114" fill="none" stroke={url('hairShine')} strokeWidth="9" strokeLinecap="round" />
            {/* starry hair pin */}
            <g transform="translate(274 138) rotate(14)">
              <path d="M 0 -12 L 3.6 -3.6 L 12 0 L 3.6 3.6 L 0 12 L -3.6 3.6 L -12 0 L -3.6 -3.6 Z" fill="#f3efff" stroke={c.colorDeep} strokeWidth="1.6" />
              <circle cx="0" cy="0" r="2.6" fill="#ffe08a" />
            </g>
          </>
        )}

        {charId === 'tang' && (
          <>
            <path
              d="M 127 172 C 123 112 162 76 210 76 C 258 76 297 112 293 172 C 284 154 272 142 258 134 C 250 150 236 158 220 160 C 216 144 204 132 192 128 C 184 142 170 154 154 160 C 144 164 134 168 127 172 Z"
              fill={url('hair')}
            />
            <path d="M 128 170 C 120 204 124 238 136 262 C 136 232 142 200 152 178 Z" fill={url('hair')} />
            <path d="M 292 170 C 300 204 296 238 284 262 C 284 232 278 200 268 178 Z" fill={url('hair')} />
            <path d="M 162 128 C 184 104 228 96 262 112" fill="none" stroke={url('hairShine')} strokeWidth="9" strokeLinecap="round" />
            {/* hair ties */}
            <circle cx="126" cy="112" r="9" fill="#ffe08a" stroke={c.colorDeep} strokeWidth="1.6" />
            <circle cx="294" cy="112" r="9" fill="#ffe08a" stroke={c.colorDeep} strokeWidth="1.6" />
            {/* cat-ear headphones */}
            <path d="M 116 152 C 116 54 304 54 304 152" fill="none" stroke="#fff6f9" strokeWidth="17" strokeLinecap="round" />
            <path d="M 116 152 C 116 54 304 54 304 152" fill="none" stroke={c.color} strokeWidth="6" strokeLinecap="round" />
            <path d="M 146 80 L 154 28 L 190 58 Z" fill="#fff6f9" stroke={c.colorDeep} strokeWidth="3" strokeLinejoin="round" />
            <path d="M 156 66 L 160 42 L 178 58 Z" fill={c.colorSoft} />
            <path d="M 274 80 L 266 28 L 230 58 Z" fill="#fff6f9" stroke={c.colorDeep} strokeWidth="3" strokeLinejoin="round" />
            <path d="M 264 66 L 260 42 L 242 58 Z" fill={c.colorSoft} />
            <circle cx="116" cy="184" r="31" fill="#fff6f9" stroke={c.colorDeep} strokeWidth="3" />
            <circle cx="116" cy="184" r="20" fill={c.color} stroke={c.colorDeep} strokeWidth="2" />
            <circle cx="116" cy="184" r="9" fill="#fff6f9" opacity="0.9" />
            <circle cx="304" cy="184" r="31" fill="#fff6f9" stroke={c.colorDeep} strokeWidth="3" />
            <circle cx="304" cy="184" r="20" fill={c.color} stroke={c.colorDeep} strokeWidth="2" />
            <circle cx="304" cy="184" r="9" fill="#fff6f9" opacity="0.9" />
            {/* tiny sparkle */}
            <path d="M 76 108 l 3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 Z" fill="#ffe08a" opacity="0.9" />
          </>
        )}
      </g>
    </svg>
  );
}

interface AvatarProps {
  charId: HeroId;
  size?: number;
  emotion?: Emotion;
  className?: string;
  ring?: boolean;
}

/** Circular head-crop of a portrait, used in chips, lists and HUD badges. */
export function Avatar({ charId, size = 56, emotion = 'neutral', className = '', ring = true }: AvatarProps) {
  const c = CHARACTERS[charId];
  return (
    <span
      className={`avatar ${ring ? 'has-ring' : ''} ${className}`.trim()}
      style={{ width: size, height: size, '--avatar-accent': c.color, '--avatar-deep': c.colorDeep } as CSSProperties}
      title={c.name}
    >
      <Portrait charId={charId} emotion={emotion} decorative />
    </span>
  );
}
