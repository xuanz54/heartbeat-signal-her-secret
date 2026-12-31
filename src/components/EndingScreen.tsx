import { useMemo, type CSSProperties } from 'react';
import { ArrowLeft, Clapperboard, Home, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { audio } from '../audio/AudioEngine';
import { CHARACTERS, HERO_IDS } from '../data/characters';
import { CLUES } from '../data/clues';
import { ENDINGS } from '../data/endings';
import { ROUTE_META } from '../data/chapters';
import type { GameEngine } from '../engine/engine';
import type { EndingDef, GameState, Settings } from '../engine/types';
import { Avatar } from './Portrait';
import { formatPlayTime } from './ui';

interface EndingScreenProps {
  engine: GameEngine;
  state: GameState;
  ending: EndingDef;
  isNew: boolean;
  settings: Settings;
  onBackToMenu: () => void;
  onOpenEndings: () => void;
  onReplay: (endingId: string) => void;
  onExitReplay: () => void;
  onNewGame: () => void;
}

const CONFETTI_COLORS = ['#f3d6a2', '#ff95b9', '#73d5d1', '#b9adff', '#f07187', '#fff3df'];

export function EndingScreen({
  engine,
  state,
  ending,
  isNew,
  settings,
  onBackToMenu,
  onOpenEndings,
  onReplay,
  onExitReplay,
  onNewGame,
}: EndingScreenProps) {
  const replay = state.isReplay;
  const routeInfo = ROUTE_META[ending.route];
  const heroId = ending.charId;
  const hero = heroId ? CHARACTERS[heroId] : null;
  const heroStats = heroId ? state.stats[heroId] : null;
  const unlockedCount = engine.meta.unlockedEndings.length;

  const confetti = useMemo(() => {
    if (!isNew || settings.reduceMotion) return [];
    return Array.from({ length: 36 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 1.8,
      duration: 3.2 + Math.random() * 2.6,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      rotate: Math.random() * 360,
      size: 6 + Math.random() * 7,
      round: i % 3 === 0,
    }));
  }, [isNew, settings.reduceMotion]);

  const wrapClass = (delay: number) => ({ '--d': `${delay}ms` }) as CSSProperties;

  return (
    <div
      className={`ending-screen ${isNew ? 'is-new' : ''} ${replay ? 'is-replay' : ''} ${settings.reduceMotion ? 'reduce-motion' : ''}`}
      style={{ '--ending-accent': ending.accent } as CSSProperties}
      data-testid="ending-screen"
      data-ending-id={ending.id}
    >
      <div className="ending-veil" aria-hidden="true" />
      {confetti.length > 0 && (
        <div className="ending-confetti" aria-hidden="true">
          {confetti.map((c) => (
            <span
              key={c.id}
              style={
                {
                  left: `${c.left}%`,
                  width: c.size,
                  height: c.round ? c.size : c.size * 0.45,
                  background: c.color,
                  borderRadius: c.round ? '50%' : 2,
                  animationDelay: `${c.delay}s`,
                  animationDuration: `${c.duration}s`,
                  transform: `rotate(${c.rotate}deg)`,
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div className="ending-scroll">
        <div className="ending-content">
          <div className="ending-banner" style={wrapClass(0)} data-testid="ending-banner">
            {replay ? (
              <>
                <Undo2 size={15} /> 结局回放 · REPLAY
              </>
            ) : isNew ? (
              <>
                <Sparkles size={15} /> 新结局解锁 · NEW ENDING UNLOCKED
              </>
            ) : (
              <>
                <Clapperboard size={15} /> 结局达成 · ENDING REACHED
              </>
            )}
          </div>

          <p className="ending-kicker" style={wrapClass(120)}>
            {ending.kicker} · {routeInfo?.title}
          </p>
          <p className="ending-en" style={wrapClass(180)}>
            {ending.en}
          </p>
          <h1 className="ending-title" style={wrapClass(240)} data-testid="ending-title">
            {ending.title}
          </h1>

          <blockquote className="ending-quote" style={wrapClass(360)}>
            {ending.quote}
          </blockquote>

          <div className="ending-card glass-panel" style={wrapClass(460)}>
            <p className="ending-desc">{ending.description}</p>
            <div className="ending-epilogue">
              {ending.epilogue.map((paragraph, index) => (
                <p key={index} style={wrapClass(560 + index * 110)}>
                  {paragraph}
                </p>
              ))}
            </div>
          </div>

          <div className="ending-meta" style={wrapClass(760)}>
            <div className="ending-meta-card glass-panel">
              <span className="eyebrow">YOUR STORY · 这一周目</span>
              <div className="ending-meta-grid">
                <div>
                  <strong>{state.playerName}</strong>
                  <span>展陈顾问</span>
                </div>
                <div>
                  <strong>{state.totalChoices}</strong>
                  <span>做出的选择</span>
                </div>
                <div>
                  <strong>{formatPlayTime(state.playTimeMs)}</strong>
                  <span>本周目游玩时长</span>
                </div>
                <div>
                  <strong>
                    {state.clues.length}/{CLUES.length}
                  </strong>
                  <span>本周目线索</span>
                </div>
                <div>
                  <strong>
                    {unlockedCount}/{ENDINGS.length}
                  </strong>
                  <span>结局收藏进度</span>
                </div>
              </div>
            </div>

            {hero && heroStats && (
              <div className="ending-hero glass-panel">
                <Avatar charId={hero.id} size={64} emotion="soft" />
                <div className="ending-hero-body">
                  <span className="eyebrow">HEARTBEAT · 最后的心跳</span>
                  <strong style={{ color: hero.color }}>{hero.name}</strong>
                  <div className="ending-stat-bars">
                    {(['favor', 'trust', 'intimacy'] as const).map((key) => (
                      <div className="stat-bar-row" key={key}>
                        <span>{key === 'favor' ? '好感' : key === 'trust' ? '信任' : '亲密'}</span>
                        <div className="stat-bar">
                          <i style={{ width: `${Math.min(100, heroStats[key])}%`, background: hero.color }} />
                        </div>
                        <em>{heroStats[key]}</em>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {!hero && (
              <div className="ending-hero glass-panel">
                <div className="ending-hero-body">
                  <span className="eyebrow">YOUR OWN WAY · 一个人的答案</span>
                  <strong style={{ color: ending.accent }}>{routeInfo?.name ?? '独行'}</strong>
                  <p className="ending-hero-note">
                    没有谁的名字被写在结局的第一行。但那些被你认真对待过的人，都记得你留在白塔的灯。
                  </p>
                  <div className="ending-hero-avatars">
                    {HERO_IDS.map((id) => (
                      <Avatar key={id} charId={id} size={34} />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="ending-actions" style={wrapClass(860)}>
            {replay ? (
              <>
                <button type="button" className="btn btn-primary btn-lg" onClick={onExitReplay}>
                  <Undo2 size={18} /> 结束回放
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    audio.playSfx('click');
                    onOpenEndings();
                  }}
                >
                  <Clapperboard size={17} /> 结局收藏
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => {
                    audio.playSfx('confirm');
                    onBackToMenu();
                  }}
                >
                  <Home size={18} /> 返回主菜单
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    audio.playSfx('open');
                    onOpenEndings();
                  }}
                >
                  <Clapperboard size={17} /> 结局收藏
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    audio.playSfx('click');
                    onReplay(ending.id);
                  }}
                >
                  <RotateCcw size={16} /> 重温这个结局
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    audio.playSfx('confirm');
                    onNewGame();
                  }}
                >
                  <ArrowLeft size={16} /> 开启新周目
                </button>
              </>
            )}
          </div>

          <p className="ending-footnote" style={wrapClass(980)}>
            收藏进度会在新的周目中保留 · 还有 {ENDINGS.length - unlockedCount} 个结局等你去抵达
          </p>
        </div>
      </div>
    </div>
  );
}
