import { useState, type CSSProperties } from 'react';
import { Clapperboard, Clock, Lock, PlayCircle, Quote, Sparkles, Unlock } from 'lucide-react';
import { CHARACTERS } from '../data/characters';
import { ROUTE_META } from '../data/chapters';
import { ENDINGS, ENDINGS_BY_ROUTE, ENDING_CATEGORY_LABEL, ENDING_MAP } from '../data/endings';
import type { GameEngine } from '../engine/engine';
import type { EndingDef, MetaProgress, RouteId } from '../engine/types';
import { Avatar } from './Portrait';
import { Modal, Ring } from './ui';

interface EndingsGalleryProps {
  engine: GameEngine;
  meta: MetaProgress;
  onReplayEnding: (endingId: string) => void;
}

const ROUTE_ORDER: RouteId[] = ['lin', 'su', 'gu', 'shen', 'tang', 'solo'];

function endingHint(e: EndingDef): string {
  if (e.id === 'solo_ensemble') {
    return '在独行线里，先让五位女主都愿意与你并肩（每人的好感 ≥ 10、信任 ≥ 8），收集至少 4 条线索，并在独行线的关键节点把大家重新聚到一起。';
  }
  if (e.id === 'solo_last') {
    return '选择独行的路，独自完成白塔的最后一场放映。如果没能把所有人聚齐，这就是独行线的答案。';
  }
  const name = ROUTE_META[e.route]?.name ?? '';
  if (e.category === 'true') {
    return `在「${name}」路线中，让好感、信任与亲密都足够深，并在关键时刻做出真正理解她的选择。只靠讨好，走不到这里。`;
  }
  if (e.category === 'good') {
    return `在「${name}」路线中让好感与信任稳步累积。你们会并肩，但还差一点足以改变一切的亲密与勇气。`;
  }
  return `在「${name}」路线中，如果彼此的心动没能抵达彼岸，故事会走向这个带着遗憾的结局。`;
}

export function EndingsGallery({ engine, meta, onReplayEnding }: EndingsGalleryProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = selectedId ? ENDING_MAP[selectedId] : null;
  const unlockedCount = meta.unlockedEndings.length;
  const selectedUnlocked = selected ? meta.unlockedEndings.includes(selected.id) : false;
  const canReplay = selected ? engine.canReplayEnding(selected.id) : false;
  const selectedHero = selected?.charId ? CHARACTERS[selected.charId] : null;

  return (
    <div className="endings-gallery" data-testid="endings-gallery">
      <div className="endings-progress glass-panel">
        <Ring value={unlockedCount / ENDINGS.length} size={84} stroke={6} color="#f3d6a2">
          <div className="endings-progress-ring">
            <strong>{unlockedCount}</strong>
            <span>/ {ENDINGS.length}</span>
          </div>
        </Ring>
        <div className="endings-progress-text">
          <span className="eyebrow">SEVENTEEN ECHOES · 十七种回声</span>
          <h2>
            {unlockedCount === 0 && '还没有结局被点亮'}
            {unlockedCount > 0 && unlockedCount < ENDINGS.length && `已经点亮 ${unlockedCount} 种回声，还有 ${ENDINGS.length - unlockedCount} 种在等你`}
            {unlockedCount === ENDINGS.length && '十七种回声，全部被你听见'}
          </h2>
          <p>
            每位女主都有真结局、温柔结局与遗憾结局三条归处；独行线则藏着一种群像的可能。点击已解锁的卡片可以重温结局，未解锁的卡片会告诉你方向。
          </p>
          <div className="endings-route-counts">
            {ROUTE_ORDER.map((r) => {
              const list = ENDINGS_BY_ROUTE[r] ?? [];
              const n = list.filter((e) => meta.unlockedEndings.includes(e.id)).length;
              return (
                <span key={r} className="ending-count-chip" style={{ '--rc-accent': ROUTE_META[r].accent } as CSSProperties}>
                  {ROUTE_META[r].name} <strong>{n}/{list.length}</strong>
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {ROUTE_ORDER.map((routeId) => {
        const info = ROUTE_META[routeId];
        const list = ENDINGS_BY_ROUTE[routeId] ?? [];
        const heroId = info.charId;
        return (
          <section key={routeId} className="ending-group" style={{ '--route-accent': info.accent } as CSSProperties} data-route={routeId}>
            <header className="ending-group-head">
              {heroId ? <Avatar charId={heroId} size={44} /> : <span className="ending-group-solo"><Sparkles size={20} /></span>}
              <div className="ending-group-title">
                <span className="eyebrow">{routeId === 'solo' ? 'SOLO ROUTE' : `${CHARACTERS[heroId!].en} ROUTE`}</span>
                <h3>
                  {info.name}线 <small>· {info.title}</small>
                </h3>
                <p>{info.subtitle}</p>
              </div>
              <span className="ending-group-count">
                {list.filter((e) => meta.unlockedEndings.includes(e.id)).length}/{list.length}
              </span>
            </header>
            <div className={`ending-cards ${routeId === 'solo' ? 'ending-cards-2' : ''}`}>
              {list.map((e) => {
                const unlocked = meta.unlockedEndings.includes(e.id);
                return (
                  <button
                    key={e.id}
                    type="button"
                    className={`ending-card ${unlocked ? 'is-unlocked' : 'is-locked'} cat-${e.category}`}
                    style={{ '--ending-accent': e.accent } as CSSProperties}
                    onClick={() => setSelectedId(e.id)}
                    data-testid={`ending-card-${e.id}`}
                    data-unlocked={unlocked ? 'true' : 'false'}
                  >
                    <span className="ending-card-glow" aria-hidden="true" />
                    <span className="ending-card-top">
                      <span className="ending-cat">{ENDING_CATEGORY_LABEL[e.category]}</span>
                      <span className="ending-card-state">{unlocked ? <Unlock size={14} /> : <Lock size={14} />}</span>
                    </span>
                    <span className="ending-card-en">{unlocked ? e.en : 'LOCKED MEMORY'}</span>
                    <strong className="ending-card-title">{unlocked ? e.title : '？？？'}</strong>
                    <span className="ending-card-quote">
                      {unlocked ? (
                        <>
                          <Quote size={13} /> {e.quote}
                        </>
                      ) : (
                        endingHint(e).slice(0, 46) + '……'
                      )}
                    </span>
                    <span className="ending-card-foot">
                      {unlocked ? (
                        <>
                          <PlayCircle size={15} /> 查看与重温
                        </>
                      ) : (
                        <>
                          <Lock size={13} /> 尚未抵达
                        </>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelectedId(null)}
        size="lg"
        eyebrow={selected ? `${selected.en} · ${ENDING_CATEGORY_LABEL[selected.category]}` : undefined}
        title={selected ? (selectedUnlocked ? selected.title : '尚未抵达的结局') : ''}
        className="ending-detail-modal"
        footer={
          selected && selectedUnlocked ? (
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setSelectedId(null)}>
                关闭
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!canReplay}
                onClick={() => {
                  onReplayEnding(selected.id);
                  setSelectedId(null);
                }}
                data-testid="replay-ending"
              >
                <PlayCircle size={17} /> 重温这个结局
              </button>
            </div>
          ) : (
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setSelectedId(null)}>
                知道了
              </button>
            </div>
          )
        }
      >
        {selected && (
          <div className="ending-detail" style={{ '--ending-accent': selected.accent } as CSSProperties}>
            <div className="ending-detail-banner">
              {selectedHero ? <Avatar charId={selectedHero.id} size={56} emotion="soft" /> : <span className="ending-group-solo"><Sparkles size={22} /></span>}
              <div>
                <span className="eyebrow">
                  {selected.kicker} · {ROUTE_META[selected.route]?.name}线
                </span>
                <strong style={{ color: selected.accent }}>{selectedUnlocked ? selected.title : '？？？'}</strong>
              </div>
              {selectedUnlocked ? (
                <span className="chip chip-gold">
                  <Sparkles size={12} /> 已解锁
                </span>
              ) : (
                <span className="chip chip-soft">
                  <Lock size={12} /> 未解锁
                </span>
              )}
            </div>

            {selectedUnlocked ? (
              <>
                <blockquote className="ending-detail-quote">{selected.quote}</blockquote>
                <p className="ending-detail-desc">{selected.description}</p>
                <div className="ending-detail-epilogue">
                  {selected.epilogue.map((p, i) => (
                    <p key={i}>
                      <span>0{i + 1}</span>
                      {p}
                    </p>
                  ))}
                </div>
              </>
            ) : (
              <p className="ending-detail-locked-desc">
                这段回声还没有被你听见。它就在那里，等着某个不一样的选择把你带到它面前。
              </p>
            )}

            <div className="ending-detail-hint">
              <Clapperboard size={16} />
              <div>
                <strong>{selectedUnlocked ? '如何抵达' : '解锁提示'}</strong>
                <p>{endingHint(selected)}</p>
                {selectedUnlocked && !canReplay && (
                  <p className="ending-detail-warn">
                    <Clock size={13} /> 这个结局来自旧版本或特殊回放，暂时没有保存可重温的快照。
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
