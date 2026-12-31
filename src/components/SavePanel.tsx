import { useState } from 'react';
import { Clock, Download, FolderOpen, HardDrive, Lock, Save, Trash2, Upload } from 'lucide-react';
import { audio } from '../audio/AudioEngine';
import { CHARACTERS } from '../data/characters';
import { ROUTE_META } from '../data/chapters';
import { slotDisplayName, type GameEngine, type SlotKey } from '../engine/engine';
import type { SaveSlot } from '../engine/types';
import { useToast } from './Toasts';
import { Avatar } from './Portrait';
import { Modal, formatDateTime, formatPlayTime, formatRelative } from './ui';

interface SavePanelProps {
  engine: GameEngine;
  mode: 'save' | 'load';
  canSave: boolean;
  onLoad: (key: SlotKey) => void;
  onClose: () => void;
}

export function SavePanel({ engine, mode, canSave, onLoad, onClose }: SavePanelProps) {
  const [tab, setTab] = useState<'save' | 'load'>(mode === 'save' ? 'save' : 'load');
  const [confirmKey, setConfirmKey] = useState<SlotKey | null>(null);
  const pushToast = useToast();
  const slots = engine.getSaveSlots();

  const handleSave = (key: SlotKey) => {
    const n = Number(key.replace('slot', ''));
    const events = engine.saveManual(n);
    const saved = events.some((e) => e.type === 'saved');
    if (!saved) {
      audio.playSfx('error');
      pushToast('保存失败：当前无法存档或浏览器存储不可用。', 'danger');
      return;
    }
    audio.playSfx('save');
    pushToast(`已保存到「${slotDisplayName(key)}」`, 'success');
    onClose();
  };

  const handleDelete = (key: SlotKey) => {
    engine.deleteSlot(key);
    setConfirmKey(null);
    audio.playSfx('back');
    pushToast(`已删除「${slotDisplayName(key)}」`, 'info');
  };

  const renderSlot = (slotKey: SlotKey, save: SaveSlot | null) => {
    const isAuto = slotKey === 'auto';
    const meta = save?.meta ?? null;
    const route = meta?.route ? ROUTE_META[meta.route] : null;
    const deleting = confirmKey === slotKey;
    return (
      <div key={slotKey} className={`save-slot ${save ? 'has-save' : 'is-empty'} ${isAuto ? 'is-auto' : ''}`} data-slot={slotKey}>
        <div className="save-slot-label">
          <span className="save-slot-icon">{isAuto ? <HardDrive size={18} /> : <Save size={18} />}</span>
          <div>
            <strong>{slotDisplayName(slotKey)}</strong>
            <small>{isAuto ? '进入每个场景时自动记录' : `手动存档位 ${slotKey.replace('slot', '')}`}</small>
          </div>
        </div>

        {save && meta ? (
          <div className="save-slot-info">
            <div className="save-slot-main">
              <div className="save-slot-title">
                <span className="chip chip-gold">
                  第 {meta.chapter} 章 · {meta.chapterTitle}
                </span>
                {route && (
                  <span className="chip chip-route" style={{ color: route.accent, borderColor: `${route.accent}55` }}>
                    {route.name}线
                  </span>
                )}
                {meta.status === 'ended' && <span className="chip chip-pink">已抵达结局</span>}
              </div>
              <p className="save-slot-scene">{meta.sceneTitle}</p>
              <div className="save-slot-meta">
                <span>{meta.playerName}</span>
                <span>· 选择 {meta.totalChoices} 次</span>
                <span>· {formatPlayTime(meta.playTimeMs)}</span>
                <span title={formatDateTime(meta.savedAt)}>
                  <Clock size={12} /> {formatRelative(meta.savedAt)}
                </span>
                {meta.favorTop && (
                  <span className="save-slot-fav">
                    <Avatar charId={meta.favorTop.char} size={20} ring={false} />
                    {CHARACTERS[meta.favorTop.char].name} {meta.favorTop.value}
                  </span>
                )}
              </div>
            </div>
            <div className="save-slot-actions">
              {deleting ? (
                <>
                  <button type="button" className="btn btn-small btn-danger" onClick={() => handleDelete(slotKey)} data-testid={`confirm-delete-${slotKey}`}>
                    确认删除
                  </button>
                  <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmKey(null)}>
                    取消
                  </button>
                </>
              ) : (
                <>
                  {tab === 'load' && (
                    <button type="button" className="btn btn-small btn-primary" onClick={() => onLoad(slotKey)} data-testid={`load-${slotKey}`}>
                      <Upload size={14} /> 读取
                    </button>
                  )}
                  {tab === 'save' && !isAuto && (
                    <button
                      type="button"
                      className="btn btn-small btn-primary"
                      onClick={() => handleSave(slotKey)}
                      disabled={!canSave}
                      data-testid={`save-${slotKey}`}
                    >
                      <Download size={14} /> 覆盖保存
                    </button>
                  )}
                  {tab === 'save' && isAuto && (
                    <span className="save-slot-auto-note">
                      <Lock size={13} /> 系统自动维护
                    </span>
                  )}
                  {!(tab === 'save' && isAuto) && (
                    <button
                      type="button"
                      className="icon-btn save-delete"
                      onClick={() => setConfirmKey(slotKey)}
                      aria-label={`删除${slotDisplayName(slotKey)}`}
                      title="删除这个存档"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="save-slot-info save-slot-empty-info">
            <p>
              <FolderOpen size={15} /> 空存档位
            </p>
            {tab === 'save' && !isAuto ? (
              <button type="button" className="btn btn-small btn-primary" onClick={() => handleSave(slotKey)} disabled={!canSave} data-testid={`save-${slotKey}`}>
                <Download size={14} /> 保存到这里
              </button>
            ) : (
              <span className="save-slot-auto-note">{isAuto ? '完成第一个场景后会生成自动存档' : '尚无记录'}</span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal open onClose={onClose} size="lg" eyebrow="SAVE & LOAD" title={tab === 'save' ? '存档' : '读取存档'} className="save-panel">
      <div className="save-tabs segmented" role="tablist" aria-label="存档或读档">
        <button type="button" role="tab" aria-selected={tab === 'save'} className={tab === 'save' ? 'is-active' : ''} onClick={() => { setTab('save'); setConfirmKey(null); }}>
          <Save size={15} /> 存档
        </button>
        <button type="button" role="tab" aria-selected={tab === 'load'} className={tab === 'load' ? 'is-active' : ''} onClick={() => { setTab('load'); setConfirmKey(null); }}>
          <Upload size={15} /> 读取存档
        </button>
      </div>

      {tab === 'save' && !canSave && (
        <p className="panel-notice">
          <Lock size={14} /> 当前处于{engine.isReplaying() ? '回忆回放' : '结局'}状态，无法手动存档。回到正在进行的剧情后再来保存吧。
        </p>
      )}

      <div className="save-list">{slots.map(({ key, save }) => renderSlot(key, save))}</div>

      <p className="save-footnote">
        自动存档会在进入每个新场景以及每 15 秒游玩后自动记录；手动存档共 3 个槽位。清除浏览器站点数据会同时清除存档与收藏。
      </p>
    </Modal>
  );
}
