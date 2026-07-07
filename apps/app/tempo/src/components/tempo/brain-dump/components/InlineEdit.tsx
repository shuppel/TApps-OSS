/**
 * InlineEdit - Lightweight inline editing primitives for brain dump staging area
 */
import { createSignal, createEffect, Show, type JSX } from 'solid-js';
import { Check, X, Pencil, Trash } from 'phosphor-solid';
import { tempoDesign } from '../../theme/tempo-design';
import { NeoCheckbox } from '../../ui/neo-checkbox';
import { NeoNumberInput } from '../../ui/neo-number-input';
import { Input } from '../../ui/input';

const btnBase: JSX.CSSProperties = {
  display: 'flex',
  'align-items': 'center',
  'justify-content': 'center',
  border: 'none',
  'border-radius': '4px',
  cursor: 'pointer',
};

interface InlineTextEditProps {
  value: string;
  onSave: (value: string) => void;
  onCancel: () => void;
  placeholder?: string;
  autoFocus?: boolean;
}

export const InlineTextEdit = (props: InlineTextEditProps) => {
  const [val, setVal] = createSignal('');
  createEffect(() => setVal(props.value));

  return (
    <div style={{ display: 'flex', 'align-items': 'center', gap: '6px', flex: 1 }}>
      <Input
        type="text"
        value={val()}
        onInput={(e) => setVal(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') props.onSave(val());
          if (e.key === 'Escape') props.onCancel();
        }}
        placeholder={props.placeholder}
        autofocus={props.autoFocus}
        style={{ flex: 1, 'min-width': '120px' }}
      />
      <button
        type="button"
        onClick={() => props.onSave(val())}
        style={{
          ...btnBase,
          width: '24px',
          height: '24px',
          background: tempoDesign.colors.primary,
          color: 'white',
        }}
      >
        <Check size={14} weight="bold" />
      </button>
      <button
        type="button"
        onClick={() => props.onCancel?.()}
        style={{
          ...btnBase,
          width: '24px',
          height: '24px',
          background: 'transparent',
          border: `1px solid ${tempoDesign.colors.border}`,
          color: tempoDesign.colors.mutedForeground,
        }}
      >
        <X size={14} />
      </button>
    </div>
  );
};

interface TaskEditRowProps {
  title: string;
  duration: number;
  mentions?: Array<{ entryId: string; entryName: string }>;
  onSave: (
    title: string,
    duration: number,
    mentions?: Array<{ entryId: string; entryName: string }>
  ) => void;
  onCancel: () => void;
}

export const TaskEditRow = (props: TaskEditRowProps) => {
  const [title, setTitle] = createSignal('');
  createEffect(() => setTitle(props.title));
  const [duration, setDuration] = createSignal(0);
  createEffect(() => setDuration(props.duration));
  const [mentionsInput, setMentionsInput] = createSignal('');
  createEffect(() => setMentionsInput(props.mentions?.map((m) => m.entryName).join(', ') || ''));
  const [showMentions, setShowMentions] = createSignal(false);

  const save = () => {
    // Parse mentions from input
    const mentionNames = mentionsInput()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const mentions = mentionNames.map((name) => {
      // Check if there's an existing entry with this name in the original mentions
      const existing = props.mentions?.find(
        (m) => m.entryName.toLowerCase() === name.toLowerCase()
      );
      return {
        entryId: existing?.entryId || '',
        entryName: name,
      };
    });

    props.onSave(title(), duration(), mentions);
  };

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        gap: '8px',
        padding: '12px',
        background: tempoDesign.colors.secondary,
        'border-radius': '8px',
      }}
    >
      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
        <Input
          type="text"
          value={title()}
          onInput={(e) => setTitle(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') props.onCancel();
          }}
          style={{ flex: 1, 'min-width': '150px' }}
          autofocus
        />
        <NeoNumberInput
          value={duration()}
          onChange={(val) => setDuration(val)}
          min={5}
          max={180}
          step={5}
          width="50px"
          suffix="min"
          aria-label="Task duration in minutes"
        />
        <button
          type="button"
          onClick={save}
          style={{
            ...btnBase,
            width: '24px',
            height: '24px',
            background: tempoDesign.colors.primary,
            color: 'white',
          }}
        >
          <Check size={14} weight="bold" />
        </button>
        <button
          type="button"
          onClick={() => props.onCancel?.()}
          style={{
            ...btnBase,
            width: '24px',
            height: '24px',
            background: 'transparent',
            border: `1px solid ${tempoDesign.colors.border}`,
            color: tempoDesign.colors.mutedForeground,
          }}
        >
          <X size={14} />
        </button>
      </div>

      {/* Mentions edit toggle */}
      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
        <button
          type="button"
          onClick={() => setShowMentions(!showMentions())}
          style={{
            background: 'transparent',
            border: 'none',
            color: tempoDesign.colors.primary,
            'font-size': '12px',
            cursor: 'pointer',
            'text-decoration': showMentions() ? 'underline' : 'none',
          }}
        >
          {showMentions() ? 'Hide' : 'Edit'} @mentions
        </button>
        <Show when={!showMentions() && (props.mentions?.length ?? 0) > 0}>
          <span style={{ 'font-size': '12px', color: tempoDesign.colors.mutedForeground }}>
            {props.mentions?.map((m) => `@${m.entryName}`).join(', ')}
          </span>
        </Show>
      </div>

      {/* Mentions input */}
      <Show when={showMentions()}>
        <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
          <Input
            type="text"
            value={mentionsInput()}
            onInput={(e) => setMentionsInput(e.currentTarget.value)}
            placeholder="@name1, @name2"
            style={{ flex: 1 }}
          />
          <span style={{ 'font-size': '11px', color: tempoDesign.colors.mutedForeground }}>
            Separate multiple mentions with commas
          </span>
        </div>
      </Show>
    </div>
  );
};

interface ActionButtonsProps {
  onEdit: () => void;
  onDelete: () => void;
  onToggleFrog?: () => void;
  isFrog?: boolean;
  class?: string;
}

export const TaskActionButtons = (props: ActionButtonsProps) => (
  <div
    class={props.class}
    style={{
      display: 'flex',
      gap: '2px',
      opacity: 0.4,
      transition: 'opacity 0.15s',
    }}
  >
    <Show when={props.onToggleFrog}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          props.onToggleFrog?.();
        }}
        style={{
          ...btnBase,
          width: '22px',
          height: '22px',
          background: props.isFrog ? tempoDesign.colors.frogBg : 'transparent',
          color: props.isFrog ? tempoDesign.colors.frog : tempoDesign.colors.mutedForeground,
          'font-size': '11px',
          'font-weight': '600',
        }}
        title={props.isFrog ? 'Remove frog' : 'Mark as frog'}
      >
        F
      </button>
    </Show>
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        props.onEdit();
      }}
      style={{
        ...btnBase,
        width: '22px',
        height: '22px',
        background: 'transparent',
        color: tempoDesign.colors.mutedForeground,
      }}
      title="Edit"
    >
      <Pencil size={12} />
    </button>
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        props.onDelete();
      }}
      style={{
        ...btnBase,
        width: '22px',
        height: '22px',
        background: 'transparent',
        color: tempoDesign.colors.mutedForeground,
      }}
      title="Remove"
    >
      <Trash size={12} />
    </button>
  </div>
);

interface EventEditFormProps {
  title: string;
  date: string;
  time: string;
  durationMinutes: number;
  location: string;
  isVirtual: boolean;
  onSave: (data: {
    title: string;
    date: string;
    time: string;
    durationMinutes: number;
    location: string;
    isVirtual: boolean;
  }) => void;
  onCancel: () => void;
}

export const EventEditForm = (props: EventEditFormProps) => {
  const [title, setTitle] = createSignal('');
  createEffect(() => setTitle(props.title));
  const [date, setDate] = createSignal('');
  createEffect(() => setDate(props.date));
  const [time, setTime] = createSignal('');
  createEffect(() => setTime(props.time));
  const [duration, setDuration] = createSignal(0);
  createEffect(() => setDuration(props.durationMinutes));
  const [location, setLocation] = createSignal('');
  createEffect(() => setLocation(props.location));
  const [isVirtual, setIsVirtual] = createSignal(false);
  createEffect(() => setIsVirtual(props.isVirtual));

  const save = () =>
    props.onSave({
      title: title(),
      date: date(),
      time: time(),
      durationMinutes: duration(),
      location: location(),
      isVirtual: isVirtual(),
    });

  const labelStyle: JSX.CSSProperties = {
    'font-size': '13px',
    color: tempoDesign.colors.mutedForeground,
  };

  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
        <label style={{ ...labelStyle, width: '60px' }}>Title:</label>
        <Input
          type="text"
          value={title()}
          onInput={(e) => setTitle(e.currentTarget.value)}
          style={{ flex: 1 }}
        />
      </div>
      <div style={{ display: 'flex', gap: '12px', 'flex-wrap': 'wrap', 'align-items': 'center' }}>
        <div style={{ display: 'flex', 'align-items': 'center', gap: '6px' }}>
          <label style={labelStyle}>Date:</label>
          {/* Note: date picker popup is browser-controlled, styled wrapper only */}
          <Input type="date" value={date()} onInput={(e) => setDate(e.currentTarget.value)} />
        </div>
        <div style={{ display: 'flex', 'align-items': 'center', gap: '6px' }}>
          <label style={labelStyle}>Time:</label>
          {/* Note: time picker popup is browser-controlled, styled wrapper only */}
          <Input type="time" value={time()} onInput={(e) => setTime(e.currentTarget.value)} />
        </div>
        <div style={{ display: 'flex', 'align-items': 'center', gap: '6px' }}>
          <label style={labelStyle}>Duration:</label>
          <NeoNumberInput
            value={duration()}
            onChange={(val) => setDuration(val)}
            min={5}
            max={480}
            step={5}
            width="60px"
            suffix="min"
            aria-label="Event duration in minutes"
          />
        </div>
      </div>
      <div style={{ display: 'flex', 'align-items': 'center', gap: '8px' }}>
        <label style={{ ...labelStyle, width: '60px' }}>Location:</label>
        <Input
          type="text"
          value={location()}
          onInput={(e) => setLocation(e.currentTarget.value)}
          placeholder="Room or link"
          style={{ flex: 1 }}
        />
        <div
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
          }}
        >
          <NeoCheckbox checked={isVirtual()} onChange={setIsVirtual} size="sm" />
          <span style={labelStyle}>Virtual</span>
        </div>
      </div>
      <div style={{ display: 'flex', 'justify-content': 'flex-end', gap: '8px' }}>
        <button
          type="button"
          onClick={() => props.onCancel?.()}
          style={{
            padding: '6px 14px',
            background: 'transparent',
            border: `1px solid ${tempoDesign.colors.border}`,
            'border-radius': '6px',
            color: tempoDesign.colors.mutedForeground,
            'font-size': '13px',
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          style={{
            padding: '6px 14px',
            background: '#EC4899',
            border: 'none',
            'border-radius': '6px',
            color: 'white',
            'font-size': '13px',
            cursor: 'pointer',
          }}
        >
          Save
        </button>
      </div>
    </div>
  );
};
