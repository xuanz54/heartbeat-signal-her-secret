import { BookOpen, Clapperboard, FolderOpen, HeartPulse, Play, PlayCircle, Settings, Sparkles, Users } from 'lucide-react';
import { CHARACTERS, HERO_LIST } from '../data/characters';
import { CLUES } from '../data/clues';
import { ENDINGS } from '../data/endings';
import { ROUTE_META } from '../data/chapters';
import { SCENES } from '../data/scenes';
import type { GameEngine, SaveSlotEntry } from '../engine/engine';
import type { MetaProgress } from '../engine/types';
import type { CollectionTab } from '../ui-types';
import { Avatar } from './Portrait';
import { Ring, formatPlayTime, formatRelative } from './ui';

interface MainMenuProps {
  engine: GameEngine;
  meta: MetaProgress;
  latest: SaveSlotEntry | null;
  hasSave: boolean;
  onNewGame: () => void;
  onContinue: () => void;
  onLoad: () => void;
  onOpenCollection: (tab: CollectionTab) => void;
  onOpenSettings: () => void;
  onHover?: () => void;
}

export function MainMenu({
  meta,
  latest,
  hasSave,
  onNewGame,
  onContinue,
  onLoad,
  onOpenCollection,
  onOpenSettings,
}: MainMenuProps) {
  const endingsPct = meta.unlockedEndings.length / ENDINGS.length;
  const meta0 = latest?.save?.meta ?? null;
  const routeInfo = meta0?.route ? ROUTE_META[meta0.route] : null;

  return (
    <main className="menu-screen">
      <header className="menu-topbar">
        <div className="brand-mark">
          <HeartPulse size={18} />
          <span>心动信号</span>
          <i>互动影像</i>
        </div>
        <div className="menu-topbar-right">
          <span className="menu-version">v1.0 · 原创全手绘 SVG 立绘</span>
          <button type="button" className="icon-btn glass" onClick={onOpenSettings} aria-label="设置">
            <Settings size={19} />
          </button>
        </div>
      </header>

      <section className="menu-hero">
        <p className="menu-kicker">
          <span className="kicker-line" />
          ORIGINAL INTERACTIVE FMV · 原创互动恋爱影像
        </p>
        <h1 className="menu-logo" aria-label="心动信号：她的秘密">
          <span className="logo-main" data-text="心动信号">
            心动信号
          </span>
          <span className="logo-row">
            <svg className="logo-pulse" viewBox="0 0 120 24" aria-hidden="true">
              <polyline points="0,12 34,12 42,12 48,4 56,20 63,2 70,16 76,12 120,12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="logo-sub">她的秘密</span>
          </span>
        </h1>
        <p className="menu-en">HEARTBEAT SIGNAL · HER SECRET</p>
        <p className="menu-tagline">
          五段相遇，五个秘密，十七种回声。
          <br />
          在临江的雨夜，替自己的心做一次选择。
        </p>

        <div className="menu-actions">
          <button type="button" className="btn btn-primary btn-xl" onClick={onNewGame}>
            <Play size={20} fill="currentColor" />
            <span className="btn-stack">
              <strong>开始新游戏</strong>
              <small>NEW STORY · 八个章节，五个人的心跳</small>
            </span>
          </button>
          <button type="button" className="btn btn-ghost btn-xl" onClick={onContinue} disabled={!latest}>
            <PlayCircle size={20} />
            <span className="btn-stack">
              <strong>继续游戏</strong>
              <small>
                {meta0
                  ? `第 ${meta0.chapter} 章 · ${meta0.sceneTitle || '序章'}${routeInfo ? ` · ${routeInfo.name}线` : ''}`
                  : '还没有可以继续的旅程'}
              </small>
            </span>
          </button>
          <div className="menu-inline-actions">
            <button type="button" className="btn btn-text" onClick={onLoad} disabled={!hasSave}>
              <FolderOpen size={17} /> 读取存档
            </button>
            <span className="dot-sep" />
            <button type="button" className="btn btn-text" onClick={onOpenSettings}>
              <Settings size={17} /> 系统设置
            </button>
            {meta.playthroughs > 0 && (
              <>
                <span className="dot-sep" />
                <span className="menu-playcount">已游玩 {meta.playthroughs} 周目</span>
              </>
            )}
          </div>
        </div>
      </section>

      <aside className="menu-panel">
        {latest && meta0 ? (
          <div className="menu-savecard glass-panel">
            <div className="menu-savecard-head">
              <span className="eyebrow">LAST MEMORY · 最近的记忆</span>
              <span className="chip chip-soft">{meta0.slot.startsWith('slot') ? `存档 ${meta0.slot.replace('slot', '')}` : '自动存档'}</span>
            </div>
            <div className="menu-savecard-body">
              <div className="menu-savecard-title">
                <span className="chapter-no">第 {meta0.chapter} 章</span>
                <strong>{meta0.chapterTitle}</strong>
              </div>
              <p className="menu-savecard-scene">{meta0.sceneTitle}</p>
              <div className="menu-savecard-meta">
                <span>{meta0.playerName}</span>
                <span>·</span>
                <span>已选择 {meta0.totalChoices} 次</span>
                <span>·</span>
                <span>{formatPlayTime(meta0.playTimeMs)}</span>
                <span>·</span>
                <span>{formatRelative(meta0.savedAt)}</span>
              </div>
              {meta0.favorTop && (
                <div className="menu-savecard-fav">
                  <Avatar charId={meta0.favorTop.char} size={30} />
                  <span>
                    最在意的人：<strong>{CHARACTERS[meta0.favorTop.char].name}</strong> · 好感 {meta0.favorTop.value}
                  </span>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="menu-savecard glass-panel menu-savecard-empty">
            <span className="eyebrow">LAST MEMORY · 最近的记忆</span>
            <p>这里还空着。开始一段新的故事，第一个记得你的人会出现。</p>
          </div>
        )}

        <nav className="menu-nav" aria-label="收藏与回顾">
          <button type="button" className="menu-nav-card" onClick={() => onOpenCollection('characters')}>
            <span className="menu-nav-icon" style={{ color: '#F2B66F' }}>
              <Users size={22} />
            </span>
            <span className="menu-nav-text">
              <strong>角色图鉴</strong>
              <small>五位女主 · 档案、秘密与她们之间</small>
            </span>
            <span className="menu-nav-stat">
              {meta.completedRoutes.length}/6<small>路线</small>
            </span>
          </button>
          <button type="button" className="menu-nav-card" onClick={() => onOpenCollection('review')}>
            <span className="menu-nav-icon" style={{ color: '#73D5D1' }}>
              <BookOpen size={22} />
            </span>
            <span className="menu-nav-text">
              <strong>剧情回顾</strong>
              <small>已解锁场景回放 · 线索档案</small>
            </span>
            <span className="menu-nav-stat">
              {meta.unlockedScenes.length}/{SCENES.length}
              <small>场景</small>
            </span>
          </button>
          <button type="button" className="menu-nav-card" onClick={() => onOpenCollection('endings')}>
            <span className="menu-nav-icon" style={{ color: '#FF95B9' }}>
              <Clapperboard size={22} />
            </span>
            <span className="menu-nav-text">
              <strong>结局收藏</strong>
              <small>十七种回声 · 重温已经抵达的结局</small>
            </span>
            <span className="menu-nav-stat">
              {meta.unlockedEndings.length}/{ENDINGS.length}
              <small>结局</small>
            </span>
          </button>
        </nav>

        <div className="menu-heroines glass-panel">
          <span className="eyebrow">FIVE HEARTBEATS · 五位女主</span>
          <div className="menu-heroine-row">
            {HERO_LIST.map((c) => (
              <button
                key={c.id}
                type="button"
                className="menu-heroine"
                onClick={() => onOpenCollection('characters')}
                title={`${c.name} · ${c.role}`}
              >
                <Avatar charId={c.id} size={52} />
                <span>{c.name}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      <footer className="menu-footer">
        <div className="menu-progress">
          <Ring value={endingsPct} size={54} stroke={4} color="#f3d6a2">
            <Sparkles size={16} />
          </Ring>
          <div className="menu-progress-text">
            <strong>
              结局收集 {meta.unlockedEndings.length} / {ENDINGS.length}
            </strong>
            <small>
              线索 {meta.collectedClues.length}/{CLUES.length} · 场景 {meta.unlockedScenes.length}/{SCENES.length}
              {meta.bestEndingId ? ' · 已点亮最好的回声' : ''}
            </small>
          </div>
        </div>
        <p className="menu-credit">
          原创剧本与 SVG 立绘 · Three.js 实时电影场景 · Web Audio 合成配乐与环境音
          <br />
          <span>本作不含真人影像与语音配音；所有声音均为实时合成。</span>
        </p>
      </footer>
    </main>
  );
}
