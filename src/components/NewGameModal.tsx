import { useEffect, useState } from 'react';
import { Play, Sparkles } from 'lucide-react';
import { HERO_LIST } from '../data/characters';
import { Avatar } from './Portrait';
import { Modal } from './ui';

interface NewGameModalProps {
  open: boolean;
  hasSave: boolean;
  onClose: () => void;
  onStart: (name: string) => void;
}

export function NewGameModal({ open, hasSave, onClose, onStart }: NewGameModalProps) {
  const [name, setName] = useState('');
  useEffect(() => {
    if (open) setName('');
  }, [open]);

  const displayName = name.trim().slice(0, 12) || '顾言';
  const submit = () => onStart(name.trim().slice(0, 12) || '顾言');

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="md"
      eyebrow="NEW STORY"
      title="开始新游戏"
      className="newgame-modal"
      footer={
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary btn-lg" onClick={submit} data-testid="start-story">
            <Play size={18} fill="currentColor" /> 走进临江的雨夜
          </button>
        </div>
      }
    >
      <label className="newgame-field">
        <span className="eyebrow">YOUR NAME · 她们会这样称呼你</span>
        <input
          type="text"
          value={name}
          maxLength={12}
          placeholder="顾言"
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
          data-autofocus
          data-testid="player-name-input"
          aria-label="你的名字"
        />
        <small>
          留空则使用默认名「顾言」。对白中的称呼会随你的名字改变（旁白文字仍保留原名）。
        </small>
      </label>

      <div className="newgame-heroes">
        {HERO_LIST.map((c) => (
          <div className="newgame-hero" key={c.id} title={`${c.name} · ${c.role}`}>
            <Avatar charId={c.id} size={48} />
            <span>{c.name}</span>
          </div>
        ))}
      </div>

      <div className="newgame-preview glass-panel">
        <Sparkles size={16} />
        <p>
          {displayName === '顾言' ? '顾言' : displayName}，展陈顾问。回到临江，接手白塔艺术中心「心跳信号」重开项目。
          <br />
          五个女人，五段秘密，十七种可能的回声。
        </p>
      </div>

      <p className="newgame-note">
        {hasSave
          ? '开始新游戏后，当前的「自动存档」会被新故事覆盖；手动存档、结局收藏、线索图鉴与已读记录会保留。'
          : '已解锁的结局、线索图鉴与已读记录会在多周目之间保留。'}
      </p>
    </Modal>
  );
}
