import { Lock, Timer } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { ChoicePresentation } from '../engine/engine';
import { Ring } from './ui';

interface ChoicePanelProps {
  items: ChoicePresentation[];
  showHints: boolean;
  timed?: { secondsLeft: number; fraction: number; total: number } | null;
  onChoose: (optionId: string) => void;
  onLocked: (hint: string) => void;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

/**
 * Displays the available choices. Locked route branches stay visible with their requirement hint,
 * hidden options are already filtered out by the engine, and the six-way route lock gets a 2-column grid.
 */
export function ChoicePanel({ items, showHints, timed, onChoose, onLocked }: ChoicePanelProps) {
  const visible = items.filter((it) => it.visible);
  if (visible.length === 0) return null;
  const dense = visible.length >= 5;
  const urgent = timed ? timed.secondsLeft <= 10 : false;

  return (
    <section className={`choice-panel ${dense ? 'is-dense' : ''}`} aria-label="选择">
      <header className="choice-head">
        <div className="choice-title">
          <span className="eyebrow">YOUR MOVE</span>
          <strong>{dense ? '今晚，你只有一个方向' : '此刻，你会怎么做？'}</strong>
        </div>
        {timed && (
          <div className={`choice-timer ${urgent ? 'is-urgent' : ''}`} aria-live="polite">
            <Ring value={timed.fraction} size={46} stroke={4} color={urgent ? '#ff6b8b' : '#f3d6a2'}>
              <span className="timer-num">{timed.secondsLeft}</span>
            </Ring>
            <div className="timer-text">
              <span>
                <Timer size={13} /> 心跳倒计时
              </span>
              <small>{urgent ? '别再犹豫了……' : `还有 ${timed.secondsLeft} 秒`}</small>
            </div>
          </div>
        )}
      </header>

      <div className={`choice-list ${dense ? 'choice-grid' : ''}`}>
        {visible.map((item, index) => {
          const { choice, available } = item;
          const key = choice.id;
          return (
            <button
              key={key}
              type="button"
              className={`choice-btn ${available ? '' : 'is-locked'} ${choice.hidden ? 'is-secret' : ''}`}
              style={{ '--i': index } as CSSProperties}
              data-choice-id={choice.id}
              data-available={available ? 'true' : 'false'}
              aria-disabled={!available}
              onClick={() => {
                if (available) onChoose(choice.id);
                else onLocked(choice.hint ?? '这个选项的条件还没有满足。');
              }}
            >
              <span className="choice-index">{available ? LETTERS[index] ?? index + 1 : <Lock size={14} />}</span>
              <span className="choice-body">
                <span className="choice-text">{choice.text}</span>
                {!available && showHints && choice.hint && <span className="choice-hint">{choice.hint}</span>}
                {!available && !showHints && <span className="choice-hint">条件尚未满足</span>}
                {available && choice.hidden && <span className="choice-hint choice-hint-ok">隐藏选项 · 只有走到这里的你才看得见</span>}
              </span>
              {available && <span className="choice-kbd">{index + 1}</span>}
            </button>
          );
        })}
      </div>
      {dense && (
        <p className="choice-note">
          路线一旦选定，本周末的其余邀约将不再出现在你的故事里。未能抵达的方向会保持锁定，但独行的路永远为你留着。
        </p>
      )}
    </section>
  );
}
