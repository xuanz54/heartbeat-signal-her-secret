import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { audio } from './audio/AudioEngine';
import { HERO_IDS } from './data/characters';
import { ENDING_MAP } from './data/endings';
import { getEngine, type SlotKey } from './engine/engine';
import type { AmbienceId, GameEvent, MusicTheme, WorldId } from './engine/types';
import type { ShotType } from './three/worlds';
import type { CollectionTab, OverlayKind, Screen } from './ui-types';
import { ThreeBackdrop } from './components/ThreeBackdrop';
import { MainMenu } from './components/MainMenu';
import { GameScreen } from './components/GameScreen';
import { EndingScreen } from './components/EndingScreen';
import { CollectionScreen } from './components/CollectionScreen';
import { NewGameModal } from './components/NewGameModal';
import { SavePanel } from './components/SavePanel';
import { SettingsPanel } from './components/SettingsPanel';
import { HistoryPanel } from './components/HistoryPanel';
import { RelationsPanel } from './components/RelationsPanel';
import { useToast } from './components/Toasts';

interface BackdropView {
  world: WorldId;
  accent: string;
  shot: ShotType;
  music: MusicTheme;
  ambience: AmbienceId;
}

export function App() {
  const engine = useMemo(() => getEngine(), []);
  const version = useSyncExternalStore(engine.subscribe, engine.getVersion, engine.getVersion);
  const pushToast = useToast();

  const [screen, setScreen] = useState<Screen>('menu');
  const [collectionTab, setCollectionTab] = useState<CollectionTab>('characters');
  const [collectionFrom, setCollectionFrom] = useState<'menu' | 'game'>('menu');
  const [overlay, setOverlay] = useState<OverlayKind | null>(null);
  const [endingUnlocked, setEndingUnlocked] = useState<{ endingId: string; isNew: boolean } | null>(null);

  // The engine mutates its state in place and bumps `version`, so read fresh values every render.
  void version;
  const state = engine.state;
  const meta = engine.meta;
  const settings = engine.settings;
  const ending = state.status === 'ended' && state.endingId ? ENDING_MAP[state.endingId] ?? null : null;

  // ── Events from engine actions ──────────────────────────────────────────────
  const handleEvents = useCallback(
    (events: GameEvent[]) => {
      for (const ev of events) {
        switch (ev.type) {
          case 'toast':
            pushToast(ev.message, ev.tone ?? 'info');
            break;
          case 'ending':
            setEndingUnlocked({ endingId: ev.endingId, isNew: ev.isNew });
            audio.playSfx('ending');
            break;
          case 'chapterSummary':
            audio.playSfx('chapter');
            break;
          case 'replayEnded':
            audio.playSfx('back');
            setOverlay(null);
            setScreen('collection');
            pushToast('回放结束，已回到回忆收藏馆。', 'info');
            break;
          case 'started':
            setEndingUnlocked(null);
            audio.playSfx('confirm');
            break;
          case 'saved':
            audio.playSfx('save');
            break;
          default:
            break;
        }
      }
    },
    [pushToast],
  );

  // ── Backdrop / music selection ──────────────────────────────────────────────
  const view = useMemo<BackdropView>(() => {
    if (screen === 'menu') {
      return { world: 'menu', accent: '#f3d6a2', shot: 'drift', music: 'main', ambience: 'rain' };
    }
    if (screen === 'collection') {
      const accent = collectionTab === 'endings' ? '#ff95b9' : collectionTab === 'characters' ? '#f2b66f' : '#73d5d1';
      return { world: 'gallery', accent, shot: 'drift', music: 'tender', ambience: 'night' };
    }
    if (ending) {
      return { world: ending.world, accent: ending.accent, shot: 'drift', music: ending.bgm, ambience: 'night' };
    }
    const scene = engine.getCurrentScene();
    const node = engine.getCurrentNode();
    const heroSpeaking = typeof node.speaker === 'string' && (HERO_IDS as string[]).includes(node.speaker);
    const shot: ShotType = node.shot ?? (heroSpeaking ? 'medium' : 'wide');
    return { world: scene.world, accent: scene.accent, shot, music: scene.bgm, ambience: scene.ambience };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, collectionTab, version, engine]);

  // Audio: first gesture unlocks Web Audio; volumes and themes follow settings / scene.
  useEffect(() => {
    const unlock = () => {
      audio.unlock();
      const s = engine.settings;
      audio.setVolumes({ music: s.musicVolume, sfx: s.sfxVolume, muted: s.muted });
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    return () => {
      window.removeEventListener('pointerdown', unlock, { capture: true });
      window.removeEventListener('keydown', unlock, { capture: true });
    };
  }, [engine]);

  useEffect(() => {
    audio.setVolumes({ music: settings.musicVolume, sfx: settings.sfxVolume, muted: settings.muted });
  }, [settings.musicVolume, settings.sfxVolume, settings.muted]);

  useEffect(() => {
    audio.setMusic(view.music);
    audio.setAmbience(view.ambience);
  }, [view.music, view.ambience]);

  // Record play time while a story is being played (not during replay or on the ending screen).
  useEffect(() => {
    if (screen !== 'game') return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      if (document.hidden) return;
      engine.tick(Math.min(delta, 5000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [screen, engine]);

  // ── Navigation / actions ────────────────────────────────────────────────────
  const openCollection = useCallback((tab: CollectionTab, from: 'menu' | 'game') => {
    setCollectionTab(tab);
    setCollectionFrom(from);
    setOverlay(null);
    setScreen('collection');
  }, []);

  const startNewGame = useCallback(
    (name: string) => {
      setOverlay(null);
      setEndingUnlocked(null);
      const events = engine.startNewGame(name);
      handleEvents(events);
      setScreen('game');
    },
    [engine, handleEvents],
  );

  const continueGame = useCallback(() => {
    const events = engine.continueGame();
    if (!events) {
      audio.playSfx('error');
      pushToast('还没有可以继续的存档。', 'info');
      return;
    }
    setOverlay(null);
    setEndingUnlocked(null);
    handleEvents(events);
    setScreen('game');
    pushToast('已回到上次离开的地方。', 'success');
  }, [engine, handleEvents, pushToast]);

  const loadSlot = useCallback(
    (key: SlotKey) => {
      const events = engine.loadSlot(key);
      if (!events) {
        audio.playSfx('error');
        pushToast('读取失败：这个存档位是空的。', 'danger');
        return;
      }
      setOverlay(null);
      setEndingUnlocked(null);
      handleEvents(events);
      setScreen('game');
      pushToast('读取存档成功。', 'success');
    },
    [engine, handleEvents, pushToast],
  );

  const replayScene = useCallback(
    (sceneId: string) => {
      const events = engine.startSceneReplay(sceneId);
      if (!events) {
        audio.playSfx('error');
        pushToast('这个场景还没有可以回放的记忆。', 'info');
        return;
      }
      setEndingUnlocked(null);
      handleEvents(events);
      setScreen('game');
    },
    [engine, handleEvents, pushToast],
  );

  const replayEnding = useCallback(
    (endingId: string) => {
      const events = engine.startEndingReplay(endingId);
      if (!events) {
        audio.playSfx('error');
        pushToast('这个结局暂时无法重温（缺少可用的结局快照）。', 'info');
        return;
      }
      setCollectionTab('endings');
      setCollectionFrom('game');
      setEndingUnlocked(null);
      handleEvents(events);
      setScreen('game');
    },
    [engine, handleEvents, pushToast],
  );

  const exitReplay = useCallback(() => {
    handleEvents(engine.exitReplay());
  }, [engine, handleEvents]);

  const exitToMenu = useCallback(() => {
    audio.playSfx('back');
    setOverlay(null);
    setEndingUnlocked(null);
    setScreen('menu');
  }, []);

  const backFromCollection = useCallback(() => {
    audio.playSfx('back');
    setScreen(collectionFrom === 'game' ? 'game' : 'menu');
  }, [collectionFrom]);

  const handleReset = useCallback(() => {
    engine.resetEverything();
    setOverlay(null);
    setEndingUnlocked(null);
    setCollectionTab('characters');
    setCollectionFrom('menu');
    setScreen('menu');
    audio.playSfx('back');
    pushToast('已清除全部存档、收藏与设置。', 'info');
  }, [engine, pushToast]);

  const openOverlay = useCallback((kind: OverlayKind) => setOverlay(kind), []);

  // ── Derived UI values ───────────────────────────────────────────────────────
  const latest = useMemo(() => engine.getLatestSave(), [engine, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasSave = useMemo(() => engine.hasAnySave(), [engine, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const collectionBackLabel =
    collectionFrom === 'game' ? (state.status === 'ended' ? '返回结局' : '返回剧情') : '返回主菜单';
  const isNewEnding = Boolean(
    ending && endingUnlocked && endingUnlocked.endingId === ending.id && endingUnlocked.isNew && !state.isReplay,
  );
  const gamePaused = overlay !== null;

  return (
    <div className={`app app-${screen} ${settings.reduceMotion ? 'reduce-motion' : ''}`} data-screen={screen}>
      <ThreeBackdrop
        world={view.world}
        accent={view.accent}
        shot={view.shot}
        reduceMotion={settings.reduceMotion}
      />

      <div className="app-layer">
        {screen === 'menu' && (
          <MainMenu
            engine={engine}
            meta={meta}
            latest={latest}
            hasSave={hasSave}
            onNewGame={() => openOverlay('newGame')}
            onContinue={continueGame}
            onLoad={() => openOverlay('load')}
            onOpenCollection={(tab) => openCollection(tab, 'menu')}
            onOpenSettings={() => openOverlay('settings')}
          />
        )}

        {screen === 'game' &&
          (ending ? (
            <EndingScreen
              engine={engine}
              state={state}
              ending={ending}
              isNew={isNewEnding}
              settings={settings}
              onBackToMenu={exitToMenu}
              onOpenEndings={() => openCollection('endings', 'game')}
              onReplay={replayEnding}
              onExitReplay={exitReplay}
              onNewGame={() => openOverlay('newGame')}
            />
          ) : (
            <GameScreen
              engine={engine}
              state={state}
              settings={settings}
              paused={gamePaused}
              onOpenOverlay={(kind) => openOverlay(kind)}
              onOpenCollection={() => openCollection('characters', 'game')}
              onExitToMenu={exitToMenu}
              onEvents={handleEvents}
            />
          ))}

        {screen === 'collection' && (
          <CollectionScreen
            engine={engine}
            meta={meta}
            tab={collectionTab}
            backLabel={collectionBackLabel}
            onTab={setCollectionTab}
            onBack={backFromCollection}
            onOpenSettings={() => openOverlay('settings')}
            onReplayScene={replayScene}
            onReplayEnding={replayEnding}
          />
        )}
      </div>

      {overlay === 'newGame' && (
        <NewGameModal open hasSave={hasSave} onClose={() => setOverlay(null)} onStart={startNewGame} />
      )}
      {overlay === 'save' && (
        <SavePanel
          key="save"
          engine={engine}
          mode="save"
          canSave={screen === 'game' && state.status === 'playing' && !state.isReplay}
          onLoad={loadSlot}
          onClose={() => setOverlay(null)}
        />
      )}
      {overlay === 'load' && (
        <SavePanel key="load" engine={engine} mode="load" canSave={false} onLoad={loadSlot} onClose={() => setOverlay(null)} />
      )}
      {overlay === 'settings' && (
        <SettingsPanel
          key="settings"
          engine={engine}
          settings={settings}
          onClose={() => setOverlay(null)}
          onReset={handleReset}
        />
      )}
      {overlay === 'history' && <HistoryPanel key="history" engine={engine} onClose={() => setOverlay(null)} />}
      {overlay === 'relations' && <RelationsPanel key="relations" engine={engine} onClose={() => setOverlay(null)} />}
    </div>
  );
}

export default App;
