import { useEffect, useRef } from 'react';
import { History, Sparkles } from 'lucide-react';
import { HERO_IDS, SPEAKER_NAMES } from '../data/characters';
import { SCENE_MAP } from '../data/scenes';
import type { GameEngine } from '../engine/engine';
import type { HeroId } from '../engine/types';
import { Avatar } from './Portrait';
import { Modal } from './ui';

interface HistoryPanelProps {
  engine: GameEngine;
  onClose: () => void;
}

export function HistoryPanel({ engine, onClose }: HistoryPanelProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const entries = engine.state.history;
  const playerName = engine.state.playerName;
  const isReplay = engine.state.isReplay;

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  return (
    <Modal open onClose={onClose} size="lg" eyebrow="BACKLOG" title="历史回顾" className="history-panel">
      {isReplay && <p className="panel-notice">正在回放回忆 · 这里只显示本次回放中的对白。</p>}
      <div className="history-list" ref={listRef} data-testid="history-list">
        {entries.length === 0 && (
          <div className="history-empty">
            <History size={28} />
            <p>还没有可回顾的对白。故事开始后，每一句话都会留在这里。</p>
          </div>
        )}
        {entries.map((entry, index) => {
          const prev = entries[index - 1];
          const scene = SCENE_MAP[entry.sceneId];
          const showScene = !prev || prev.sceneId !== entry.sceneId;
          const isChoice = entry.speaker === 'choice';
          const narrator = entry.speaker === 'narrator';
          const isHero = (HERO_IDS as string[]).includes(entry.speaker);
          const name =
            entry.speaker === 'player' ? playerName : SPEAKER_NAMES[entry.speaker as keyof typeof SPEAKER_NAMES] ?? '';
          return (
            <div key={`${entry.nodeId}-${index}`} className="history-block">
              {showScene && scene && (
                <div className="history-divider">
                  <span>
                    第 {scene.chapter} 章 · {scene.title}
                  </span>
                  <small>
                    {scene.location} · {scene.time}
                  </small>
                </div>
              )}
              {isChoice ? (
                <div className="history-choice">
                  <span className="history-choice-tag">
                    <Sparkles size={12} /> 你的选择
                  </span>
                  <p>{entry.text}</p>
                </div>
              ) : narrator ? (
                <p className="history-narration">{entry.text}</p>
              ) : (
                <div className={`history-line ${isHero ? 'is-hero' : ''}`}>
                  {isHero ? <Avatar charId={entry.speaker as HeroId} size={30} ring={false} /> : <span className="history-bullet" />}
                  <div>
                    <strong>{name}</strong>
                    <p>{entry.text}</p>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <p className="history-footnote">最多保留最近 400 条对白与选择。</p>
    </Modal>
  );
}
