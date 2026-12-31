import { useState, type CSSProperties } from 'react';
import {
  BookOpen,
  Camera,
  CassetteTape,
  Clock,
  FileText,
  Lightbulb,
  Lock,
  Mail,
  MapPin,
  Music,
  PlayCircle,
  Ticket,
} from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { CHAPTERS, CHAPTER_MAP } from '../data/chapters';
import { CLUES } from '../data/clues';
import { SCENE_MAP } from '../data/scenes';
import type { GameEngine } from '../engine/engine';
import type { ClueDef, HeroId, MetaProgress } from '../engine/types';
import { Avatar } from './Portrait';

interface ReviewScreenProps {
  engine: GameEngine;
  meta: MetaProgress;
  onReplayScene: (sceneId: string) => void;
}

const CLUE_ICONS: Record<ClueDef['icon'], typeof Mail> = {
  tape: CassetteTape,
  letter: Mail,
  ticket: Ticket,
  score: Music,
  contract: FileText,
  photo: Camera,
};

export function ReviewScreen({ engine, meta, onReplayScene }: ReviewScreenProps) {
  const initialChapter = engine.hasAutosave() ? engine.getCurrentScene()?.chapter ?? 1 : 1;
  const [view, setView] = useState<'scenes' | 'clues'>('scenes');
  const [chapter, setChapter] = useState(Math.min(8, Math.max(1, initialChapter)));
  const chapterInfo = CHAPTER_MAP[chapter];
  const sceneIds = chapterInfo?.scenes ?? [];

  return (
    <div className="review" data-testid="review-screen">
      <div className="review-toolbar">
        <div className="segmented" role="tablist" aria-label="回顾类型">
          <button type="button" role="tab" aria-selected={view === 'scenes'} className={view === 'scenes' ? 'is-active' : ''} onClick={() => setView('scenes')}>
            <PlayCircle size={15} /> 场景回放
          </button>
          <button type="button" role="tab" aria-selected={view === 'clues'} className={view === 'clues' ? 'is-active' : ''} onClick={() => setView('clues')}>
            <Lightbulb size={15} /> 线索档案
          </button>
        </div>
        <div className="review-summary">
          {view === 'scenes' ? (
            <span>
              已解锁 <strong>{meta.unlockedScenes.length}</strong> / {CHAPTERS.reduce((n, c) => n + c.scenes.length, 0)} 个场景
            </span>
          ) : (
            <span>
              已收集 <strong>{meta.collectedClues.length}</strong> / {CLUES.length} 条线索
            </span>
          )}
        </div>
      </div>

      {view === 'scenes' && (
        <>
          <div className="chapter-pills" role="tablist" aria-label="章节">
            {CHAPTERS.map((c) => {
              const unlocked = c.scenes.filter((id) => meta.unlockedScenes.includes(id)).length;
              return (
                <button
                  key={c.number}
                  type="button"
                  role="tab"
                  aria-selected={chapter === c.number}
                  className={`chapter-pill ${chapter === c.number ? 'is-active' : ''}`}
                  style={{ '--ch-accent': c.accent } as CSSProperties}
                  onClick={() => setChapter(c.number)}
                  data-testid={`chapter-pill-${c.number}`}
                >
                  <span className="chapter-pill-no">0{c.number}</span>
                  <span className="chapter-pill-text">
                    <strong>{c.title}</strong>
                    <small>
                      {unlocked}/{c.scenes.length} 幕 · {c.tagline}
                    </small>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="chapter-banner glass-panel" style={{ '--ch-accent': chapterInfo?.accent ?? '#f3d6a2' } as CSSProperties}>
            <div>
              <span className="eyebrow">{chapterInfo?.en}</span>
              <h2>
                第 {chapter} 章 · {chapterInfo?.title}
              </h2>
              <p>{chapterInfo?.summary}</p>
            </div>
            <blockquote>{chapterInfo?.quote}</blockquote>
          </div>

          <div className="scene-list">
            {sceneIds.map((id) => {
              const s = SCENE_MAP[id];
              if (!s) return null;
              const unlocked = meta.unlockedScenes.includes(id);
              const canReplay = engine.canReplayScene(id);
              const lead = s.lead ? CHARACTERS[s.lead] : null;
              return (
                <article
                  key={id}
                  className={`scene-row glass-panel ${unlocked ? 'is-unlocked' : 'is-locked'}`}
                  style={{ '--scene-accent': s.accent } as CSSProperties}
                  data-scene-id={id}
                >
                  <div className="scene-row-order">
                    <span>{String(s.order).padStart(2, '0')}</span>
                    <i />
                  </div>
                  <div className="scene-row-main">
                    <div className="scene-row-head">
                      <h3>{s.title}</h3>
                      {lead && (
                        <span className="scene-lead">
                          <Avatar charId={lead.id} size={24} ring={false} />
                          {lead.name}
                        </span>
                      )}
                      {!lead && <span className="scene-lead scene-lead-solo">群像 / 独行</span>}
                    </div>
                    <p className="scene-sub">{s.subtitle}</p>
                    <div className="scene-meta">
                      <span>
                        <MapPin size={13} /> {s.location}
                      </span>
                      <span>
                        <Clock size={13} /> {s.time}
                      </span>
                    </div>
                    {unlocked ? (
                      <p className="scene-summary">{s.summary}</p>
                    ) : (
                      <p className="scene-summary scene-summary-locked">
                        <Lock size={13} /> 尚未解锁。在第 {s.chapter} 章抵达「{s.title}」后，可以在这里重温这一幕。
                      </p>
                    )}
                  </div>
                  <div className="scene-row-action">
                    {unlocked && canReplay ? (
                      <button
                        type="button"
                        className="btn btn-small btn-primary"
                        onClick={() => onReplayScene(id)}
                        data-testid={`review-replay-${id}`}
                      >
                        <PlayCircle size={15} /> 回放
                      </button>
                    ) : unlocked ? (
                      <span className="scene-row-note">此场景暂时无法回放</span>
                    ) : (
                      <span className="scene-row-lock">
                        <Lock size={15} />
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {view === 'clues' && (
        <>
          <div className="clue-banner glass-panel">
            <BookOpen size={20} />
            <p>
              十二件散落在临江的小东西，拼出五个秘密的轮廓。有些线索藏在不起眼的选择里——它们会改变你在第六章能走向谁，也会影响独行线的隐藏结局。
            </p>
          </div>
          <div className="clue-grid">
            {CLUES.map((clue) => {
              const unlocked = meta.collectedClues.includes(clue.id);
              const Icon = CLUE_ICONS[clue.icon];
              const hero = clue.hero ? CHARACTERS[clue.hero as HeroId] : null;
              return (
                <article
                  key={clue.id}
                  className={`clue-card glass-panel ${unlocked ? 'is-unlocked' : 'is-locked'}`}
                  style={{ '--clue-accent': hero?.color ?? '#f3d6a2' } as CSSProperties}
                  data-clue-id={clue.id}
                >
                  <header className="clue-head">
                    <span className="clue-icon">
                      {unlocked ? <Icon size={20} /> : <Lock size={18} />}
                    </span>
                    <div>
                      <span className="eyebrow">{clue.source}</span>
                      <h3>{unlocked ? clue.title : '未发现的线索'}</h3>
                    </div>
                    <span className="clue-chapter">第 {clue.chapter} 章</span>
                  </header>
                  {unlocked ? (
                    <>
                      <p className="clue-summary">{clue.summary}</p>
                      <p className="clue-detail">{clue.detail}</p>
                    </>
                  ) : (
                    <p className="clue-summary clue-locked-text">
                      这条线索还没有被你发现。回到第 {clue.chapter} 章，留意那些看似无关紧要的细节，或者在二周目里做出不同的选择。
                    </p>
                  )}
                </article>
              );
            })}
          </div>
          <p className="gallery-footnote">
            线索会在获得时自动收录。读档回到更早的进度不会丢失已经收集的线索。
          </p>
        </>
      )}
    </div>
  );
}
