import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronRight,
  FastForward,
  Heart,
  HeartHandshake,
  History,
  Home,
  Play,
  Save,
  Settings,
  Sparkles,
  Undo2,
} from 'lucide-react';
import { audio } from '../audio/AudioEngine';
import { CHARACTERS, HERO_IDS, SPEAKER_NAMES, SPEAKER_ROLES } from '../data/characters';
import { CHAPTER_MAP } from '../data/chapters';
import { SCENE_MAP } from '../data/scenes';
import type { GameEngine } from '../engine/engine';
import type { ChoiceRecord, GameEvent, GameState, HeroId, Settings as GameSettings, SpeakerId, StatKey } from '../engine/types';
import { useToast } from './Toasts';
import { Avatar, Portrait } from './Portrait';
import { ChoicePanel } from './ChoicePanel';
import { ChapterSummaryModal, ChapterTitleCard } from './ChapterOverlays';
import { Modal, useCountdown } from './ui';

const TITLE_PREFIX = 'heartbeat-signal:titles:';

function readShownTitles(runId: string): number[] {
  try {
    const raw = sessionStorage.getItem(TITLE_PREFIX + runId);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((n) => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

function markTitleShown(runId: string, chapter: number): void {
  try {
    const list = readShownTitles(runId);
    if (!list.includes(chapter)) {
      list.push(chapter);
      sessionStorage.setItem(TITLE_PREFIX + runId, JSON.stringify(list));
    }
  } catch {
    // sessionStorage may be blocked; the title card is simply shown again on reload.
  }
}

const STAT_ORDER: StatKey[] = ['favor', 'trust', 'intimacy'];
const STAT_ICON: Record<StatKey, typeof Heart> = { favor: Heart, trust: Sparkles, intimacy: HeartHandshake };
const STAT_FULL: Record<StatKey, string> = { favor: '好感', trust: '信任', intimacy: '亲密' };

interface GameScreenProps {
  engine: GameEngine;
  state: GameState;
  settings: GameSettings;
  paused: boolean;
  onOpenOverlay: (kind: 'save' | 'settings' | 'history' | 'relations') => void;
  onOpenCollection: () => void;
  onExitToMenu: () => void;
  onEvents: (events: GameEvent[]) => void;
}

export function GameScreen({
  engine,
  state,
  settings,
  paused,
  onOpenOverlay,
  onOpenCollection,
  onExitToMenu,
  onEvents,
}: GameScreenProps) {
  const pushToast = useToast();
  const node = engine.getCurrentNode();
  const scene = engine.getCurrentScene();
  const chapter = scene.chapter;
  const chapterInfo = CHAPTER_MAP[chapter];
  const text = node.text ?? '';
  const speakerId: SpeakerId = node.speaker ?? 'narrator';
  const heroSpeaker = (HERO_IDS as string[]).includes(speakerId) ? (speakerId as HeroId) : null;
  const speakerName = speakerId === 'player' ? state.playerName : SPEAKER_NAMES[speakerId];
  const speakerRole = speakerId === 'player' ? '展陈顾问 · 你' : SPEAKER_ROLES[speakerId];
  const hasChoices = Boolean(node.choices?.length);
  const accent = scene.accent;

  // ── Typewriter ──────────────────────────────────────────────────────────────
  const [typed, setTyped] = useState(0);
  const [textDone, setTextDone] = useState(!text);
  const [auto, setAuto] = useState(false);
  const [skip, setSkip] = useState(false);
  const skipRef = useRef(skip);
  skipRef.current = skip;
  const charDelay = settings.textSpeed === 'slow' ? 46 : settings.textSpeed === 'fast' ? 12 : 26;

  const completeText = useCallback(() => {
    setTyped(text.length);
    setTextDone(true);
  }, [text.length]);

  // Reset + run the typewriter whenever the node changes.
  useEffect(() => {
    if (!text) {
      setTyped(0);
      setTextDone(true);
      return;
    }
    if (!settings.typewriter || settings.textSpeed === 'instant' || skipRef.current) {
      setTyped(text.length);
      setTextDone(true);
      return;
    }
    let i = 0;
    setTyped(0);
    setTextDone(false);
    const timer = window.setInterval(() => {
      i += 1;
      setTyped((prev) => Math.max(prev, Math.min(text.length, i)));
      if (i >= text.length) {
        window.clearInterval(timer);
        setTextDone(true);
      }
    }, charDelay);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.nodeId, state.runId, text, settings.typewriter, settings.textSpeed, charDelay]);

  // Turning skip on while text is still typing finishes the line immediately.
  useEffect(() => {
    if (skip && text && !textDone) {
      setTyped(text.length);
      setTextDone(true);
    }
  }, [skip, text, textDone]);

  // ── Scenes, title cards, chapter summary ────────────────────────────────────
  const [titleCard, setTitleCard] = useState<number | null>(null);
  const [sceneStamp, setSceneStamp] = useState(0);
  const [confirmMenu, setConfirmMenu] = useState(false);
  const [delta, setDelta] = useState<{ record: ChoiceRecord; key: number } | null>(null);
  const lastSceneRef = useRef('');
  const titleCheckedRef = useRef('');

  useEffect(() => {
    if (lastSceneRef.current === scene.id) return;
    lastSceneRef.current = scene.id;
    setSceneStamp(Date.now());
    const timer = window.setTimeout(() => setSceneStamp(0), 3200);
    return () => window.clearTimeout(timer);
  }, [scene.id]);

  useEffect(() => {
    const key = `${state.runId}:${node.id}`;
    if (titleCheckedRef.current === key) return;
    titleCheckedRef.current = key;
    if (state.isReplay || !node.chapterStart) return;
    if (readShownTitles(state.runId).includes(chapter)) return;
    markTitleShown(state.runId, chapter);
    setTitleCard(chapter);
  }, [state.runId, node.id, node.chapterStart, state.isReplay, chapter]);

  // Clear the relationship delta card after a few seconds.
  useEffect(() => {
    if (!delta) return;
    const timer = window.setTimeout(() => setDelta(null), 3600);
    return () => window.clearTimeout(timer);
  }, [delta]);

  const blocked = paused || confirmMenu;
  const choicesVisible = hasChoices && textDone && titleCard === null && !state.pendingSummary;
  const presentations = engine.getChoicePresentation();

  // ── Actions ────────────────────────────────────────────────────────────────
  const advance = useCallback(() => {
    if (blocked || titleCard !== null || state.pendingSummary) return;
    if (hasChoices) return;
    if (!textDone) {
      completeText();
      return;
    }
    const events = engine.advance();
    if (events.length) onEvents(events);
  }, [blocked, titleCard, state.pendingSummary, hasChoices, textDone, completeText, engine, onEvents]);

  const choose = useCallback(
    (optionId: string) => {
      if (blocked || titleCard !== null || state.pendingSummary) return;
      const events = engine.choose(optionId);
      if (events.length === 0) {
        audio.playSfx('error');
        return;
      }
      const rec = events.find((e): e is Extract<GameEvent, { type: 'choice' }> => e.type === 'choice')?.record;
      if (rec) {
        audio.playSfx('choice');
        const hasPositive = Object.values(rec.deltas).some((d) => Object.values(d).some((v) => (v ?? 0) > 0));
        if (rec.info.length > 0) window.setTimeout(() => audio.playSfx('clue'), 180);
        else if (hasPositive) window.setTimeout(() => audio.playSfx('affection'), 180);
        setDelta({ record: rec, key: Date.now() });
      }
      setAuto(false);
      setSkip(false);
      onEvents(events);
    },
    [blocked, titleCard, state.pendingSummary, engine, onEvents],
  );

  // Timed choice countdown.
  const handleTimeout = useCallback(() => {
    if (blocked || titleCard !== null || state.pendingSummary) return;
    setAuto(false);
    setSkip(false);
    const events = engine.timeout();
    if (events.length) {
      audio.playSfx('choice');
      onEvents(events);
    }
  }, [blocked, titleCard, state.pendingSummary, engine, onEvents]);

  const countdown = useCountdown({
    active: Boolean(node.timeLimit) && choicesVisible && !blocked,
    seconds: node.timeLimit ?? 0,
    resetKey: `${state.runId}:${state.nodeId}`,
    onExpire: handleTimeout,
  });

  const continueFromSummary = useCallback(() => {
    audio.playSfx('confirm');
    const events = engine.advance();
    onEvents(events);
  }, [engine, onEvents]);

  const toggleAuto = useCallback(() => {
    audio.playSfx('click');
    setSkip(false);
    setAuto((v) => !v);
  }, []);

  const toggleSkip = useCallback(() => {
    audio.playSfx('click');
    setAuto(false);
    setSkip((v) => !v);
  }, []);

  const handleLocked = useCallback(
    (hint: string) => {
      audio.playSfx('error');
      pushToast(`条件尚未满足：${hint}`, 'info');
    },
    [pushToast],
  );

  // ── Auto play ───────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!auto || skip || blocked || titleCard !== null || state.pendingSummary) return;
    if (!textDone || hasChoices || !node.next) return;
    const delay = Math.max(900, settings.autoDelay + text.length * 16);
    const timer = window.setTimeout(() => {
      const events = engine.advance();
      if (events.length) onEvents(events);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [auto, skip, blocked, titleCard, state.pendingSummary, textDone, hasChoices, node.next, node.id, text.length, settings.autoDelay, engine, onEvents]);

  // ── Skip (read text only, or everything when enabled in settings) ───────────
  useEffect(() => {
    if (!skip || blocked) return;
    if (titleCard !== null || state.pendingSummary) return;
    const allowed = settings.skipUnread || state.isReplay || engine.isNodeRead(node.id);
    if (!allowed) {
      setSkip(false);
      pushToast('前方是未读内容，已停止快进。可在设置中开启「快进未读」。', 'info');
      return;
    }
    if (hasChoices) {
      setSkip(false);
      return;
    }
    if (!textDone) return;
    const timer = window.setTimeout(() => {
      const events = engine.advance();
      if (events.length) onEvents(events);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [skip, blocked, titleCard, state.pendingSummary, settings.skipUnread, state.isReplay, engine, node.id, hasChoices, textDone, onEvents, pushToast]);

  // ── Keyboard shortcuts ──────────────────────────────────────────────────────
  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      if (confirmMenu) {
        if (e.key === 'Escape') setConfirmMenu(false);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const onButton = Boolean(target && (target.tagName === 'BUTTON' || target.tagName === 'A'));
      if (titleCard !== null) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setTitleCard(null);
        }
        return;
      }
      if (state.pendingSummary) {
        if ((e.key === 'Enter' || e.key === ' ') && !onButton) {
          e.preventDefault();
          continueFromSummary();
        }
        return;
      }
      if (e.key === ' ' || e.key === 'Enter') {
        if (onButton) return;
        e.preventDefault();
        advance();
        return;
      }
      if (/^[1-9]$/.test(e.key) && choicesVisible) {
        const available = presentations.filter((p) => p.visible && p.available);
        const pick = available[Number(e.key) - 1];
        if (pick) choose(pick.choice.id);
        else handleLocked('这个序号对应的选项尚未解锁。');
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'a') toggleAuto();
      else if (k === 's') toggleSkip();
      else if (k === 'h') {
        audio.playSfx('open');
        onOpenOverlay('history');
      } else if (k === 'escape') setConfirmMenu(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, confirmMenu, titleCard, state.pendingSummary, choicesVisible, presentations, advance, choose, handleLocked, toggleAuto, toggleSkip, continueFromSummary, onOpenOverlay]);

  // ── Portraits ───────────────────────────────────────────────────────────────
  const focus = node.focus ?? null;
  const primary = heroSpeaker ?? focus ?? scene.lead ?? null;
  const secondary = heroSpeaker && focus && focus !== heroSpeaker ? focus : null;
  const primaryEmotion = primary && (primary === heroSpeaker || primary === focus) ? node.emotion ?? 'neutral' : 'neutral';
  const secondaryEmotion = secondary && secondary === focus ? node.emotion ?? 'neutral' : 'neutral';
  const heroTalking = !textDone && heroSpeaker !== null;

  const typedText = textDone ? text : text.slice(0, typed);

  const handleStageClick = () => {
    if (blocked || titleCard !== null || state.pendingSummary || choicesVisible) return;
    advance();
  };

  const exitReplay = () => {
    audio.playSfx('back');
    const events = engine.exitReplay();
    onEvents(events);
  };

  const speakerIsNarrator = speakerId === 'narrator';

  return (
    <div
      className={`game-screen ${choicesVisible ? 'has-choices' : ''}`}
      data-testid="game-screen"
      data-node-id={node.id}
      data-scene-id={scene.id}
      style={{ ['--scene-accent' as string]: accent }}
    >
      <div className="scene-fade" key={`${scene.id}-${state.runId}`} />

      <header className="game-hud">
        <div className="hud-scene glass-panel">
          <span className="hud-chapter">
            第 {chapter} 章 · {chapterInfo?.title ?? ''}
          </span>
          <span className="hud-location">
            {scene.location} <i>·</i> {scene.time}
          </span>
        </div>
        <nav className="hud-actions" aria-label="游戏菜单">
          <button type="button" className="hud-btn" onClick={() => { audio.playSfx('open'); onOpenOverlay('relations'); }}>
            <HeartHandshake size={16} />
            <span>关系</span>
          </button>
          <button type="button" className="hud-btn" onClick={() => { audio.playSfx('open'); onOpenOverlay('history'); }}>
            <History size={16} />
            <span>历史</span>
          </button>
          <button type="button" className="hud-btn" onClick={() => { audio.playSfx('open'); onOpenOverlay('save'); }} disabled={state.isReplay} title={state.isReplay ? '回放中无法存档' : '存档 / 读档'}>
            <Save size={16} />
            <span>存档</span>
          </button>
          <button type="button" className="hud-btn" onClick={() => { audio.playSfx('open'); onOpenCollection(); }}>
            <BookOpen size={16} />
            <span>图鉴</span>
          </button>
          <button type="button" className="hud-btn" onClick={() => { audio.playSfx('open'); onOpenOverlay('settings'); }}>
            <Settings size={16} />
            <span>设置</span>
          </button>
          <button type="button" className="hud-btn hud-btn-quiet" onClick={() => setConfirmMenu(true)}>
            <Home size={16} />
            <span>主菜单</span>
          </button>
        </nav>
      </header>

      {state.isReplay && (
        <div className="replay-banner glass-panel" data-testid="replay-banner">
          <Undo2 size={15} />
          <span>
            回放模式{state.replaySceneId ? ` · ${SCENE_MAP[state.replaySceneId]?.title ?? ''}` : ' · 结局重温'}
            <small>回放不会写入存档，也不会改变收藏进度</small>
          </span>
          <button type="button" className="btn btn-small btn-ghost" onClick={exitReplay}>
            退出回放
          </button>
        </div>
      )}

      <div className="game-stage" onClick={handleStageClick}>
        {sceneStamp > 0 && titleCard === null && !delta && (
          <div className="scene-stamp" key={`${scene.id}-${sceneStamp}`} aria-hidden="true">
            <span className="eyebrow">{chapterInfo?.en}</span>
            <strong>{scene.title}</strong>
            <span>
              {scene.location} · {scene.time}
            </span>
          </div>
        )}

        <div className={`stage-portraits ${heroSpeaker ? 'has-speaker' : 'is-narrator'} ${secondary ? 'has-secondary' : ''}`}>
          {secondary && (
            <div className="portrait-slot portrait-secondary" key={`${scene.id}-${secondary}`}>
              <Portrait charId={secondary} emotion={secondaryEmotion} dim />
            </div>
          )}
          {primary && (
            <div className="portrait-slot portrait-primary" key={`${scene.id}-${primary}`}>
              <Portrait charId={primary} emotion={primaryEmotion} talking={heroTalking && primary === heroSpeaker} />
            </div>
          )}
        </div>

        {delta && (
          <div className="delta-notice glass-panel" key={delta.key} data-testid="delta-notice" onClick={(e) => e.stopPropagation()}>
            <span className="eyebrow">心跳的回应</span>
            {Object.entries(delta.record.deltas)
              .filter(([, d]) => STAT_ORDER.some((k) => (d[k] ?? 0) !== 0))
              .map(([hero, d]) => (
                <div className="delta-row" key={hero}>
                  <Avatar charId={hero as HeroId} size={36} />
                  <div className="delta-body">
                    <strong>{CHARACTERS[hero as HeroId].name}</strong>
                    <div className="delta-chips">
                      {STAT_ORDER.filter((k) => (d[k] ?? 0) !== 0).map((k) => {
                        const v = d[k] ?? 0;
                        const Icon = STAT_ICON[k];
                        return (
                          <span key={k} className={`delta-chip ${v > 0 ? 'is-up' : 'is-down'}`}>
                            <Icon size={11} /> {STAT_FULL[k]} {v > 0 ? `+${v}` : v}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            {Object.values(delta.record.deltas).every((d) => STAT_ORDER.every((k) => (d[k] ?? 0) === 0)) && (
              <p className="delta-neutral">有些选择不会立刻改变数字，但会被某个人记住。</p>
            )}
          </div>
        )}

        {choicesVisible && (
          <div className="choice-layer" onClick={(e) => e.stopPropagation()}>
            <ChoicePanel
              items={presentations}
              showHints={settings.showHints}
              timed={node.timeLimit ? { secondsLeft: countdown.secondsLeft, fraction: countdown.fraction, total: node.timeLimit } : null}
              onChoose={choose}
              onLocked={handleLocked}
            />
          </div>
        )}

        <div className={`dialogue-shell ${choicesVisible ? 'is-hidden' : ''}`}>
          <div
            className="dialogue-box glass-panel"
            onClick={(e) => {
              // Clicking the text box is the most natural "click to continue" target:
              // complete the typewriter first, then advance — same as clicking the stage.
              e.stopPropagation();
              handleStageClick();
            }}
          >
            <div className="dialogue-head">
              {speakerIsNarrator ? (
                <div className="narrator-tag">
                  <span className="narrator-line" />
                  <span>
                    {scene.location} · {scene.time}
                  </span>
                </div>
              ) : (
                <div className="speaker-plate" style={{ ['--sp-accent' as string]: heroSpeaker ? CHARACTERS[heroSpeaker].color : '#f3d6a2' }}>
                  {heroSpeaker && <Avatar charId={heroSpeaker} size={38} />}
                  <div className="speaker-names">
                    <strong>{speakerName}</strong>
                    {speakerRole && <span>{speakerRole}</span>}
                  </div>
                </div>
              )}
              {node.pivotal && settings.showHints && (
                <span className="pivotal-badge">
                  <Sparkles size={12} /> 关键剧情
                </span>
              )}
            </div>

            <p className={`dialogue-text ${speakerIsNarrator ? 'is-narration' : ''}`} data-testid="dialogue-text" data-done={textDone ? 'true' : 'false'}>
              {typedText}
              {!textDone && <span className="type-caret" />}
            </p>

            <div className="dialogue-foot">
              <div className="dialogue-controls">
                <button
                  type="button"
                  className={`ctrl-btn ${auto ? 'is-active' : ''}`}
                  aria-pressed={auto}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleAuto();
                  }}
                  title="自动播放（A）"
                >
                  <Play size={13} /> 自动
                </button>
                <button
                  type="button"
                  className={`ctrl-btn ${skip ? 'is-active' : ''}`}
                  aria-pressed={skip}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleSkip();
                  }}
                  title="快进已读内容（S）"
                >
                  <FastForward size={14} /> 快进
                </button>
              </div>
              <div className="dialogue-status">
                {skip && <span className="status-pill is-skip">快进中</span>}
                {auto && !skip && <span className="status-pill is-auto">自动播放中</span>}
                {textDone && !hasChoices && (
                  <button
                    type="button"
                    className="continue-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      advance();
                    }}
                    data-testid="continue-btn"
                  >
                    点击继续 <ChevronRight size={15} />
                  </button>
                )}
                {!textDone && <span className="status-hint">点击文字可立即显示全文</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {titleCard !== null && <ChapterTitleCard chapter={titleCard} onDone={() => setTitleCard(null)} />}
      {state.pendingSummary && <ChapterSummaryModal summary={state.pendingSummary} onContinue={continueFromSummary} />}

      <Modal
        open={confirmMenu}
        onClose={() => setConfirmMenu(false)}
        title="返回主菜单？"
        eyebrow="PAUSE"
        size="sm"
        footer={
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmMenu(false)}>
              继续游戏
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setConfirmMenu(false);
                onExitToMenu();
              }}
            >
              返回主菜单
            </button>
          </div>
        }
      >
        <p className="modal-text">
          {state.isReplay
            ? '退出回放会回到你进入回放前的进度，不会影响任何存档。'
            : '当前进度已经自动保存在「自动存档」中。回到主菜单后，可以随时点击「继续游戏」回到这里。'}
        </p>
        <p className="modal-text muted">场景：{scene.title} · {scene.location}</p>
      </Modal>
    </div>
  );
}
