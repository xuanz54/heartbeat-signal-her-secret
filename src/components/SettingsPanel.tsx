import { useState } from 'react';
import { AlertTriangle, Eye, Gauge, Keyboard, Music, RotateCcw, SlidersHorizontal, Trash2, Volume2, VolumeX } from 'lucide-react';
import type { GameEngine } from '../engine/engine';
import type { Settings } from '../engine/types';
import { Modal, RangeSlider, Toggle } from './ui';

interface SettingsPanelProps {
  engine: GameEngine;
  settings: Settings;
  onClose: () => void;
  onReset: () => void;
}

const SPEEDS: { value: Settings['textSpeed']; label: string; desc: string }[] = [
  { value: 'slow', label: '慢', desc: '像雨滴一样，一字一句落下' },
  { value: 'normal', label: '标准', desc: '推荐的阅读节奏' },
  { value: 'fast', label: '快', desc: '只比一目十行慢一点' },
  { value: 'instant', label: '瞬间', desc: '直接显示整段对白' },
];

export function SettingsPanel({ engine, settings, onClose, onReset }: SettingsPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const update = (patch: Partial<Settings>) => engine.updateSettings(patch);

  return (
    <Modal open onClose={onClose} size="lg" eyebrow="SETTINGS" title="系统设置" className="settings-panel">
      <section className="settings-section">
        <h3 className="settings-heading">
          <Music size={17} /> 声音
        </h3>
        <div className="settings-card">
          <RangeSlider
            label="配乐与环境音"
            value={settings.musicVolume}
            min={0}
            max={1}
            step={0.01}
            onChange={(v) => update({ musicVolume: v })}
            display={`${Math.round(settings.musicVolume * 100)}%`}
            accent="#f3d6a2"
          />
          <RangeSlider
            label="按钮与提示音效"
            value={settings.sfxVolume}
            min={0}
            max={1}
            step={0.01}
            onChange={(v) => update({ sfxVolume: v })}
            display={`${Math.round(settings.sfxVolume * 100)}%`}
            accent="#ff95b9"
          />
          <Toggle
            checked={settings.muted}
            onChange={(v) => update({ muted: v })}
            label={
              <span className="inline-icon">
                {settings.muted ? <VolumeX size={15} /> : <Volume2 size={15} />} 全部静音
              </span>
            }
            description="所有音乐、环境音与音效都会静音，设置会被记住"
          />
        </div>
      </section>

      <section className="settings-section">
        <h3 className="settings-heading">
          <SlidersHorizontal size={17} /> 文字与节奏
        </h3>
        <div className="settings-card">
          <div className="settings-field">
            <span className="toggle-label">文字速度</span>
            <div className="speed-options" role="radiogroup" aria-label="文字速度">
              {SPEEDS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={settings.textSpeed === s.value}
                  className={`speed-option ${settings.textSpeed === s.value ? 'is-active' : ''}`}
                  onClick={() => update({ textSpeed: s.value })}
                  title={s.desc}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <small className="settings-desc">{SPEEDS.find((s) => s.value === settings.textSpeed)?.desc}</small>
          </div>
          <RangeSlider
            label="自动播放停留时间"
            value={settings.autoDelay}
            min={800}
            max={4000}
            step={100}
            onChange={(v) => update({ autoDelay: v })}
            display={`${(settings.autoDelay / 1000).toFixed(1)} 秒`}
            accent="#73d5d1"
          />
          <Toggle
            checked={settings.typewriter}
            onChange={(v) => update({ typewriter: v })}
            label="逐字显示对白"
            description="关闭后，每句对白会直接完整出现（不影响历史记录）"
          />
        </div>
      </section>

      <section className="settings-section">
        <h3 className="settings-heading">
          <Gauge size={17} /> 画面与体验
        </h3>
        <div className="settings-card">
          <Toggle
            checked={settings.skipUnread}
            onChange={(v) => update({ skipUnread: v })}
            label="快进未读内容"
            description="开启后，快进可以跳过从未读过的对白；关闭时只快进已经读过的内容"
          />
          <Toggle
            checked={settings.reduceMotion}
            onChange={(v) => update({ reduceMotion: v })}
            label="减少动态效果"
            description="停止镜头漂移、结局彩带与部分动效，并降低场景渲染帧率"
          />
          <Toggle
            checked={settings.showHints}
            onChange={(v) => update({ showHints: v })}
            label={
              <span className="inline-icon">
                <Eye size={15} /> 显示选项提示
              </span>
            }
            description="在尚未解锁的选项下方显示它需要满足的条件"
          />
        </div>
      </section>

      <section className="settings-section">
        <h3 className="settings-heading">
          <Keyboard size={17} /> 操作方式
        </h3>
        <div className="settings-card settings-shortcuts">
          <span>
            <kbd>空格</kbd> / <kbd>Enter</kbd> 推进对白
          </span>
          <span>
            <kbd>1</kbd> - <kbd>6</kbd> 选择选项
          </span>
          <span>
            <kbd>A</kbd> 自动播放
          </span>
          <span>
            <kbd>S</kbd> 快进
          </span>
          <span>
            <kbd>H</kbd> 历史
          </span>
          <span>
            <kbd>Esc</kbd> 暂停菜单 / 关闭面板
          </span>
        </div>
      </section>

      <section className="settings-section">
        <h3 className="settings-heading danger">
          <AlertTriangle size={17} /> 数据管理
        </h3>
        <div className="settings-card settings-danger">
          {confirmReset ? (
            <div className="reset-confirm">
              <p>
                确定要清除全部存档、结局收藏、线索与设置吗？此操作不可撤销。
              </p>
              <div className="reset-actions">
                <button type="button" className="btn btn-small btn-ghost" onClick={() => setConfirmReset(false)}>
                  再想想
                </button>
                <button type="button" className="btn btn-small btn-danger" onClick={onReset} data-testid="confirm-reset">
                  <Trash2 size={14} /> 确认清除全部数据
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className="settings-desc">
                存档、收藏与设置都保存在本机浏览器中。清除后将回到最初的白塔雨夜。
              </p>
              <button type="button" className="btn btn-small btn-danger-outline" onClick={() => setConfirmReset(true)} data-testid="reset-data">
                <RotateCcw size={14} /> 重置全部数据
              </button>
            </>
          )}
        </div>
      </section>
    </Modal>
  );
}
