import { HeartHandshake, Info, Link2, Route } from 'lucide-react';
import type { CSSProperties } from 'react';
import { CHARACTERS, HERO_IDS, HERO_LIST, RELATION_EDGES } from '../data/characters';
import { ROUTE_META } from '../data/chapters';
import type { GameEngine } from '../engine/engine';
import { Modal } from './ui';
import { Avatar } from './Portrait';

interface RelationsPanelProps {
  engine: GameEngine;
  onClose: () => void;
}

const STAT_ROWS = [
  { key: 'favor', label: '好感', hint: '她是否愿意让你靠近' },
  { key: 'trust', label: '信任', hint: '她是否敢把秘密交给你' },
  { key: 'intimacy', label: '亲密', hint: '你们之间可以走多近' },
] as const;

export function RelationsPanel({ engine, onClose }: RelationsPanelProps) {
  const state = engine.state;
  const routeInfo = state.route ? ROUTE_META[state.route] : null;

  return (
    <Modal open onClose={onClose} size="lg" eyebrow="RELATIONS" title="关系图谱" className="relations-panel">
      <div className={`route-status glass-panel ${routeInfo ? 'is-set' : ''}`} style={{ '--route-accent': routeInfo?.accent ?? 'var(--gold)' } as CSSProperties}>
        <span className="route-status-icon">
          <Route size={20} />
        </span>
        <div>
          <span className="eyebrow">{routeInfo ? 'ROUTE LOCKED · 心动方向已定' : 'ROUTE OPEN · 心动尚未定向'}</span>
          {routeInfo ? (
            <>
              <strong style={{ color: routeInfo.accent }}>
                {routeInfo.name}线 · {routeInfo.title}
              </strong>
              <p>{routeInfo.subtitle}</p>
            </>
          ) : (
            <>
              <strong>五条路都还敞开着</strong>
              <p>
                第六章「心动的岔路」会同时亮起五盏灯。只有好感、信任足够，并且曾真正读懂她的人，那盏灯才会为你亮起。独行的路永远可选。
              </p>
            </>
          )}
        </div>
      </div>

      <div className="relations-heroes">
        {HERO_LIST.map((hero) => {
          const st = state.stats[hero.id];
          const isRoute = state.route === hero.id;
          return (
            <div
              key={hero.id}
              className={`relation-hero ${isRoute ? 'is-route' : ''}`}
              style={{ '--hero-accent': hero.color, '--hero-deep': hero.colorDeep } as CSSProperties}
            >
              <div className="relation-hero-head">
                <Avatar charId={hero.id} size={54} />
                <div className="relation-hero-name">
                  <strong>{hero.name}</strong>
                  <span>{hero.role}</span>
                </div>
                {isRoute && <span className="chip chip-pink">当前路线</span>}
              </div>
              <div className="relation-stats">
                {STAT_ROWS.map(({ key, label, hint }) => (
                  <div className="relation-stat" key={key} title={hint}>
                    <span className="relation-stat-label">
                      {label}
                      <small>{hint}</small>
                    </span>
                    <div className="stat-bar">
                      <i style={{ width: `${Math.min(100, st[key])}%`, background: hero.color }} />
                    </div>
                    <em>{st[key]}</em>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="relations-bonds">
        <div className="section-heading">
          <Link2 size={17} />
          <div>
            <strong>她们之间</strong>
            <small>你的选择不只影响你和她，也会改变她们彼此的关系。</small>
          </div>
        </div>
        <div className="bond-list">
          {RELATION_EDGES.map((edge) => {
            const value = state.bonds[edge.id] ?? edge.initial;
            const pos = ((Math.max(-100, Math.min(100, value)) + 100) / 200) * 100;
            const left = Math.min(50, pos);
            const width = Math.abs(pos - 50);
            const positive = value >= 0;
            return (
              <div className="bond-row" key={edge.id}>
                <div className="bond-head">
                  <span className="bond-pair">
                    <Avatar charId={edge.from} size={24} ring={false} />
                    {CHARACTERS[edge.from].name}
                    <HeartHandshake size={13} />
                    {CHARACTERS[edge.to].name}
                    <Avatar charId={edge.to} size={24} ring={false} />
                  </span>
                  <span className="bond-label">{edge.label}</span>
                  <strong className={positive ? 'is-pos' : 'is-neg'}>
                    {value > 0 ? `+${value}` : value}
                  </strong>
                </div>
                <div className="bond-bar" aria-hidden="true">
                  <span className="bond-zero" />
                  <i className={positive ? 'is-pos' : 'is-neg'} style={{ left: `${left}%`, width: `${width}%` }} />
                </div>
                <p className="bond-desc">{edge.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      <p className="panel-footnote">
        <Info size={14} />
        好感、信任、亲密各自独立，上限 100。只靠讨好拿不到最高的好感——她们更在意你是否看见了真正的她。
      </p>
    </Modal>
  );
}
