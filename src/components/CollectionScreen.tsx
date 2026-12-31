import { ArrowLeft, BookOpen, Clapperboard, Settings, Users } from 'lucide-react';
import { CLUES } from '../data/clues';
import { ENDINGS } from '../data/endings';
import { SCENES } from '../data/scenes';
import type { GameEngine } from '../engine/engine';
import type { MetaProgress } from '../engine/types';
import type { CollectionTab } from '../ui-types';
import { CharacterGallery } from './CharacterGallery';
import { EndingsGallery } from './EndingsGallery';
import { ReviewScreen } from './ReviewScreen';

interface CollectionScreenProps {
  engine: GameEngine;
  meta: MetaProgress;
  tab: CollectionTab;
  backLabel: string;
  onTab: (tab: CollectionTab) => void;
  onBack: () => void;
  onOpenSettings: () => void;
  onReplayScene: (sceneId: string) => void;
  onReplayEnding: (endingId: string) => void;
}

const TABS: { id: CollectionTab; label: string; icon: typeof Users }[] = [
  { id: 'characters', label: '角色图鉴', icon: Users },
  { id: 'review', label: '剧情回顾', icon: BookOpen },
  { id: 'endings', label: '结局收藏', icon: Clapperboard },
];

export function CollectionScreen({
  engine,
  meta,
  tab,
  backLabel,
  onTab,
  onBack,
  onOpenSettings,
  onReplayScene,
  onReplayEnding,
}: CollectionScreenProps) {
  const counts: Record<CollectionTab, string> = {
    characters: `${meta.completedRoutes.length}/6 路线`,
    review: `${meta.unlockedScenes.length}/${SCENES.length} 场景 · ${meta.collectedClues.length}/${CLUES.length} 线索`,
    endings: `${meta.unlockedEndings.length}/${ENDINGS.length} 结局`,
  };

  return (
    <div className="collection-screen" data-testid="collection-screen" data-tab={tab}>
      <header className="collection-head">
        <div className="collection-head-row">
          <button type="button" className="btn btn-ghost collection-back" onClick={onBack} data-testid="collection-back">
            <ArrowLeft size={17} /> {backLabel}
          </button>
          <div className="collection-title">
            <span className="eyebrow">COLLECTION · 回忆收藏馆</span>
            <h1>她的秘密，与你听过的回声</h1>
          </div>
          <button type="button" className="icon-btn glass" onClick={onOpenSettings} aria-label="设置">
            <Settings size={18} />
          </button>
        </div>
        <nav className="collection-tabs" role="tablist" aria-label="收藏分类">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={`collection-tab ${tab === id ? 'is-active' : ''}`}
              onClick={() => onTab(id)}
              data-testid={`collection-tab-${id}`}
            >
              <Icon size={18} />
              <span className="collection-tab-text">
                <strong>{label}</strong>
                <small>{counts[id]}</small>
              </span>
            </button>
          ))}
        </nav>
      </header>

      <div className="collection-scroll">
        <div className="collection-inner" key={tab}>
          {tab === 'characters' && <CharacterGallery engine={engine} meta={meta} onReplayScene={onReplayScene} />}
          {tab === 'review' && <ReviewScreen engine={engine} meta={meta} onReplayScene={onReplayScene} />}
          {tab === 'endings' && <EndingsGallery engine={engine} meta={meta} onReplayEnding={onReplayEnding} />}
        </div>
      </div>
    </div>
  );
}
