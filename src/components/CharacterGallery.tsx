import { useMemo, useState, type CSSProperties } from 'react';
import { CalendarDays, Camera, Heart, HeartHandshake, Lock, PlayCircle, Quote, Ruler, Sparkles, Star, Unlock } from 'lucide-react';
import { CHARACTERS, HERO_IDS, HERO_LIST, RELATION_EDGES } from '../data/characters';
import { ENDINGS_BY_ROUTE } from '../data/endings';
import { ROUTE_META } from '../data/chapters';
import { SCENES } from '../data/scenes';
import type { GameEngine } from '../engine/engine';
import type { Emotion, HeroId, MetaProgress } from '../engine/types';
import { Avatar, EMOTIONS, EMOTION_LABELS, Portrait } from './Portrait';

interface CharacterGalleryProps {
  engine: GameEngine;
  meta: MetaProgress;
  onReplayScene: (sceneId: string) => void;
}

const STAT_ROWS = [
  { key: 'favor', label: '好感', hint: '愿意靠近你的程度' },
  { key: 'trust', label: '信任', hint: '敢把秘密交给你的程度' },
  { key: 'intimacy', label: '亲密', hint: '你们之间可以走多近' },
] as const;

export function CharacterGallery({ engine, meta, onReplayScene }: CharacterGalleryProps) {
  const [selected, setSelected] = useState<HeroId>('lin');
  const [emotion, setEmotion] = useState<Emotion>('soft');
  const hero = CHARACTERS[selected];
  const route = ROUTE_META[selected];
  const stats = engine.state.stats[selected];

  const secretUnlocked =
    (Boolean(hero.secretClue) && meta.collectedClues.includes(hero.secretClue!)) ||
    meta.completedRoutes.includes(selected) ||
    engine.state.flags[hero.secretFlag] === true ||
    (ENDINGS_BY_ROUTE[selected] ?? []).some((e) => meta.unlockedEndings.includes(e.id));

  const heroScenes = useMemo(() => SCENES.filter((s) => s.lead === selected), [selected]);
  const heroEndings = ENDINGS_BY_ROUTE[selected] ?? [];

  return (
    <div className="gallery" data-testid="character-gallery">
      <div className="hero-switch" role="tablist" aria-label="选择角色">
        {HERO_LIST.map((c) => {
          const active = c.id === selected;
          const unlockedScenes = SCENES.filter((s) => s.lead === c.id && meta.unlockedScenes.includes(s.id)).length;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`hero-chip ${active ? 'is-active' : ''}`}
              style={{ '--chip-accent': c.color, '--chip-deep': c.colorDeep } as CSSProperties}
              onClick={() => {
                setSelected(c.id);
                setEmotion('soft');
              }}
              data-testid={`hero-chip-${c.id}`}
            >
              <Avatar charId={c.id} size={54} emotion={active ? 'smile' : 'neutral'} />
              <span className="hero-chip-text">
                <strong>{c.name}</strong>
                <small>{c.role.split(' · ')[0]}</small>
                <em>
                  {ROUTE_META[c.id].title} · 已回放 {unlockedScenes} 幕
                </em>
              </span>
            </button>
          );
        })}
      </div>

      <div className="gallery-grid">
        <section className="gallery-portrait glass-panel" style={{ '--hero-accent': hero.color, '--hero-deep': hero.colorDeep, '--hero-soft': hero.colorSoft } as CSSProperties}>
          <div className="gallery-portrait-stage">
            <div className="gallery-portrait-halo" aria-hidden="true" />
            <div className="gallery-portrait-art" key={`${selected}-${emotion}`}>
              <Portrait charId={selected} emotion={emotion} decorative={false} />
            </div>
            <span className="gallery-en">{hero.en}</span>
          </div>
          <div className="gallery-emotions" role="radiogroup" aria-label="表情预览">
            {EMOTIONS.map((em) => (
              <button
                key={em}
                type="button"
                role="radio"
                aria-checked={emotion === em}
                className={`emotion-chip ${emotion === em ? 'is-active' : ''}`}
                onClick={() => setEmotion(em)}
              >
                {EMOTION_LABELS[em]}
              </button>
            ))}
          </div>
          <p className="gallery-portrait-label">
            <Quote size={14} /> {hero.portraitLabel}
          </p>
        </section>

        <section className="gallery-info glass-panel" style={{ '--hero-accent': hero.color } as CSSProperties}>
          <header className="gallery-head">
            <div>
              <span className="eyebrow">{hero.en} · {route.title}</span>
              <h2>
                {hero.name}
                <small>{hero.role}</small>
              </h2>
            </div>
            <span className="gallery-age">{hero.age}<small>岁</small></span>
          </header>

          <p className="gallery-tagline">{hero.tagline}</p>
          <blockquote className="gallery-quote">{hero.quote}</blockquote>
          <p className="gallery-bio">{hero.bio}</p>

          <div className="fact-grid">
            <div className="fact">
              <CalendarDays size={16} />
              <span>生日</span>
              <strong>{hero.birthday}</strong>
            </div>
            <div className="fact">
              <Ruler size={16} />
              <span>身高</span>
              <strong>{hero.height}</strong>
            </div>
            <div className="fact fact-wide">
              <Sparkles size={16} />
              <span>性格画像</span>
              <strong>{hero.mbti}</strong>
            </div>
          </div>

          <div className="trait-grid">
            <div className="trait-block">
              <span className="eyebrow">性格</span>
              <div className="tag-row">
                {hero.personality.map((t) => (
                  <span className="tag" key={t}>{t}</span>
                ))}
              </div>
            </div>
            <div className="trait-block">
              <span className="eyebrow">她看重的</span>
              <div className="tag-row">
                {hero.values.map((t) => (
                  <span className="tag tag-gold" key={t}>{t}</span>
                ))}
              </div>
            </div>
            <div className="trait-block">
              <span className="eyebrow">喜欢</span>
              <div className="tag-row">
                {hero.likes.map((t) => (
                  <span className="tag tag-soft" key={t}>{t}</span>
                ))}
              </div>
            </div>
            <div className="trait-block">
              <span className="eyebrow">不喜欢</span>
              <div className="tag-row">
                {hero.dislikes.map((t) => (
                  <span className="tag tag-muted" key={t}>{t}</span>
                ))}
              </div>
            </div>
          </div>

          <div className="gallery-route-hint">
            <Star size={15} />
            <p>
              <strong>路线提示：</strong>
              {hero.routeUnlockHint}
            </p>
          </div>
        </section>
      </div>

      <div className="gallery-lower">
        <section className={`secret-card glass-panel ${secretUnlocked ? 'is-unlocked' : 'is-locked'}`} style={{ '--hero-accent': hero.color } as CSSProperties}>
          <span className="eyebrow">HER SECRET · 她的秘密</span>
          <div className="secret-head">
            <span className="secret-icon">{secretUnlocked ? <Unlock size={20} /> : <Lock size={20} />}</span>
            <h3>{secretUnlocked ? hero.secretTitle : '？？？ · 尚未解锁的秘密'}</h3>
          </div>
          {secretUnlocked ? (
            <>
              <p className="secret-summary">{hero.secretSummary}</p>
              <p className="secret-detail">{hero.secretDetail}</p>
              <span className="secret-badge">
                <Sparkles size={13} /> 秘密已解锁
              </span>
            </>
          ) : (
            <>
              <p className="secret-summary">
                她把这件事藏得很深。也许是一封没发出的信，也许是一张没写地址的明信片。
              </p>
              <p className="secret-detail secret-locked-detail">
                解锁方式：在故事中找到与她有关的关键线索，或在任意周目抵达她的一个结局。当前路线提示——「{hero.secretTitle}」。
              </p>
            </>
          )}
        </section>

        <section className="stats-card glass-panel" style={{ '--hero-accent': hero.color } as CSSProperties}>
          <span className="eyebrow">YOUR BOND · 最近存档中的关系值</span>
          <div className="stats-hero-line">
            <Avatar charId={selected} size={40} emotion="neutral" />
            <div>
              <strong>{hero.name}</strong>
              <small>{engine.hasAutosave() ? '来自当前自动存档' : '尚未开始故事 · 初始值'}</small>
            </div>
          </div>
          <div className="stat-bars">
            {STAT_ROWS.map(({ key, label, hint }) => (
              <div className="stat-bar-row" key={key} title={hint}>
                <span>{label}</span>
                <div className="stat-bar">
                  <i style={{ width: `${Math.min(100, stats[key])}%`, background: hero.color }} />
                </div>
                <em>{stats[key]}</em>
              </div>
            ))}
          </div>
          <div className="stats-endings">
            {heroEndings.map((e) => {
              const unlocked = meta.unlockedEndings.includes(e.id);
              return (
                <span key={e.id} className={`ending-dot ${unlocked ? 'is-on' : ''}`}>
                  {unlocked ? e.title : '？？？'}
                </span>
              );
            })}
          </div>
        </section>
      </div>

      <section className="scenes-card glass-panel">
        <div className="section-heading">
          <Camera size={18} />
          <div>
            <strong>她的场景回放</strong>
            <small>已解锁 {heroScenes.filter((s) => meta.unlockedScenes.includes(s.id)).length} / {heroScenes.length} 幕 · 回放不会写入存档或改变数值</small>
          </div>
        </div>
        <div className="scene-replay-grid">
          {heroScenes.map((s) => {
            const unlocked = meta.unlockedScenes.includes(s.id);
            return (
              <div key={s.id} className={`scene-replay-card ${unlocked ? 'is-unlocked' : 'is-locked'}`}>
                <div className="scene-replay-top">
                  <span className="chip chip-soft">第 {s.chapter} 章</span>
                  <span className="scene-replay-order">#{String(s.order).padStart(2, '0')}</span>
                </div>
                <strong>{s.title}</strong>
                <p>{unlocked ? s.subtitle : '尚未抵达这一幕'}</p>
                <span className="scene-replay-loc">{s.location} · {s.time}</span>
                {unlocked ? (
                  <button
                    type="button"
                    className="btn btn-small btn-ghost"
                    onClick={() => onReplayScene(s.id)}
                    data-testid={`replay-scene-${s.id}`}
                  >
                    <PlayCircle size={14} /> 回放本场景
                  </button>
                ) : (
                  <span className="scene-replay-lock">
                    <Lock size={13} /> 在第 {s.chapter} 章解锁
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="relations-card glass-panel">
        <div className="section-heading">
          <HeartHandshake size={18} />
          <div>
            <strong>她们之间</strong>
            <small>五位女主彼此也有自己的羁绊与裂痕。你的选择会悄悄改变她们之间的关系。</small>
          </div>
        </div>
        <div className="relations-mini-grid">
          {RELATION_EDGES.map((edge) => (
            <div className="relation-mini" key={edge.id}>
              <div className="relation-mini-pair">
                <Avatar charId={edge.from} size={30} />
                <span>{CHARACTERS[edge.from].name}</span>
                <Heart size={13} />
                <span>{CHARACTERS[edge.to].name}</span>
                <Avatar charId={edge.to} size={30} />
              </div>
              <strong>{edge.label}</strong>
              <p>{edge.description}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="gallery-footnote">
        {HERO_IDS.map((id) => CHARACTERS[id].name).join(' · ')} —— 五位原创角色，五段独立的人物弧光。你无法靠一味讨好抵达她们最深的秘密。
      </p>
    </div>
  );
}
