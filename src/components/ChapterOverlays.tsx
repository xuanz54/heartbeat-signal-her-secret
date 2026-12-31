import { useEffect } from 'react';
import { ArrowRight, BookOpen, Heart, Lock, Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';
import { CHARACTERS, HERO_IDS } from '../data/characters';
import { CHAPTER_MAP } from '../data/chapters';
import { SCENE_MAP } from '../data/scenes';
import { STORY_NODE_MAP } from '../data/story';
import type { ChapterSummaryData } from '../engine/types';
import { Avatar } from './Portrait';
import { Modal } from './ui';

interface ChapterTitleCardProps {
  chapter: number;
  onDone: () => void;
}

export function ChapterTitleCard({ chapter, onDone }: ChapterTitleCardProps) {
  const info = CHAPTER_MAP[chapter];
  useEffect(() => {
    const timer = window.setTimeout(onDone, 3600);
    return () => window.clearTimeout(timer);
  }, [chapter, onDone]);

  if (!info) return null;
  return (
    <div
      className="chapter-card"
      style={{ '--ch-accent': info.accent } as CSSProperties}
      role="button"
      tabIndex={0}
      data-testid="chapter-title-card"
      onClick={onDone}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onDone();
      }}
    >
      <div className="chapter-card-inner">
        <span className="chapter-card-en">{info.en}</span>
        <span className="chapter-card-no">第 {info.number} 章</span>
        <h2 className="chapter-card-title">{info.title}</h2>
        <span className="chapter-card-rule" />
        <p className="chapter-card-tagline">{info.tagline}</p>
        <p className="chapter-card-quote">{info.quote}</p>
      </div>
      <span className="chapter-card-skip">点击任意处继续</span>
    </div>
  );
}

interface ChapterSummaryModalProps {
  summary: ChapterSummaryData;
  onContinue: () => void;
}

export function ChapterSummaryModal({ summary, onContinue }: ChapterSummaryModalProps) {
  const info = CHAPTER_MAP[summary.chapter];
  const nextNode = summary.nextNode ? STORY_NODE_MAP[summary.nextNode] : null;
  const nextScene = nextNode ? SCENE_MAP[nextNode.scene] : null;
  const nextChapter = nextScene ? CHAPTER_MAP[nextScene.chapter] : null;
  const p = summary.progress;

  const gains = HERO_IDS.map((id) => ({
    id,
    favor: p.favorGained[id] ?? 0,
    trust: p.trustGained[id] ?? 0,
    intimacy: p.intimacyGained[id] ?? 0,
  })).filter((g) => g.favor || g.trust || g.intimacy);

  return (
    <Modal
      open
      onClose={onContinue}
      dismissible={false}
      size="lg"
      eyebrow={`CHAPTER ${String(summary.chapter).padStart(2, '0')} · COMPLETE`}
      title={`第 ${summary.chapter} 章 · ${info?.title ?? ''} 完`}
      className="summary-modal"
    >
      <div className="summary-quote">
        <BookOpen size={18} />
        <p>{info?.quote}</p>
      </div>

      <div className="summary-stats">
        <div className="summary-stat">
          <strong>{p.choices}</strong>
          <span>本章选择</span>
        </div>
        <div className="summary-stat">
          <strong>{p.clues}</strong>
          <span>新增线索</span>
        </div>
        <div className="summary-stat">
          <strong>{gains.length}</strong>
          <span>关系发生变化的人</span>
        </div>
      </div>

      {gains.length > 0 ? (
        <div className="summary-gains">
          <span className="eyebrow">HEARTS MOVED · 本章心动增量</span>
          <div className="summary-gain-list">
            {gains.map((g) => (
              <div key={g.id} className="summary-gain" style={{ '--gain-accent': CHARACTERS[g.id].color } as CSSProperties}>
                <Avatar charId={g.id} size={40} />
                <div className="summary-gain-text">
                  <strong>{CHARACTERS[g.id].name}</strong>
                  <div className="summary-chips">
                    {g.favor > 0 && (
                      <span className="delta-chip delta-favor">
                        <Heart size={11} /> 好感 +{g.favor}
                      </span>
                    )}
                    {g.trust > 0 && (
                      <span className="delta-chip delta-trust">
                        <Sparkles size={11} /> 信任 +{g.trust}
                      </span>
                    )}
                    {g.intimacy > 0 && (
                      <span className="delta-chip delta-intimacy">
                        <Lock size={11} /> 亲密 +{g.intimacy}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="summary-hint">
            好感让她愿意靠近，信任让她敢于把秘密交给你，亲密让两颗心靠得更近。只靠讨好，走不到最远的地方。
          </p>
        </div>
      ) : (
        <p className="summary-empty">这一章里，你更多是在观察。下一次，试着更靠近一点。</p>
      )}

      {nextChapter ? (
        <div className="summary-next">
          <span className="eyebrow">NEXT · 下一章</span>
          <p>
            <strong>
              第 {nextChapter.number} 章 · {nextChapter.title}
            </strong>
            <span>{nextScene?.title}</span>
          </p>
        </div>
      ) : (
        <div className="summary-next">
          <span className="eyebrow">FINALE · 终章</span>
          <p>
            <strong>所有章节已抵达尾声</strong>
            <span>故事的答案，即将揭晓。</span>
          </p>
        </div>
      )}

      <div className="summary-actions">
        <button type="button" className="btn btn-primary btn-lg" onClick={onContinue} data-testid="summary-continue">
          {nextChapter ? `继续 · 第 ${nextChapter.number} 章` : '迎接结局'}
          <ArrowRight size={18} />
        </button>
      </div>
    </Modal>
  );
}
