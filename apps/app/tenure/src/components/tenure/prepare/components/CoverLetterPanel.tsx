/**
 * CoverLetterPanel - Generate Cover Letter from Mutation Results
 *
 * Shows after mutation results, allows generating a matching cover letter.
 * Uses extra credits (tracked separately from mutations).
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, Show, For } from 'solid-js';
import type { CoverLetterResponse } from '../services/cover-letter.service';
import { IconCopy, IconDownload, IconX, IconPlus } from '../../pipeline/ui/Icons';
import { Paywall } from '@shared/auth'
import { canUseCoverLetter } from '@shared/auth'
import { Grid, Col } from '@shared/ui'
import { useMobile } from '../../lib/use-mobile';
import { mobileTokens } from '@/theme/mobile-tokens';
import { wizardStyles, activeTouchStyles } from './wizard/wizard-styles';

interface CoverLetterPanelProps {
  // Context from mutation
  targetCompany: string;
  targetRole: string;
  jobDescription?: string;
  occupationTitle?: string;
  occupationData?: { skills: { name: string }[]; tasks: string[] };
  // Callbacks
  onGenerate: (params: {
    targetCompany: string;
    targetRole: string;
    hiringManagerName?: string;
    tone: 'professional' | 'enthusiastic' | 'formal' | 'conversational';
    length: 'short' | 'medium' | 'long';
    keyPoints: string[];
  }) => void;
  onClose: () => void;
  isLoading?: boolean;
  result?: CoverLetterResponse | null;
  error?: string | null;
  currentTheme: () => {
    colors: {
      primary: string;
      secondary: string;
      text: string;
      textMuted: string;
      textOnPrimary: string;
      background: string;
      surface: string;
      border: string;
      success: string;
      error: string;
    };
    fonts: {
      body: string;
      heading: string;
    };
    gradients: {
      primary: string;
    };
  };
}

export const CoverLetterPanel: Component<CoverLetterPanelProps> = (props) => {
  const theme = () => props.currentTheme();
  const isMobile = useMobile();

  // Form state
  const [targetCompany, setTargetCompany] = createSignal(props.targetCompany);
  const [targetRole, setTargetRole] = createSignal(props.targetRole);
  const [hiringManagerName, setHiringManagerName] = createSignal('');
  const [tone, setTone] = createSignal<
    'professional' | 'enthusiastic' | 'formal' | 'conversational'
  >('professional');
  const [length, setLength] = createSignal<'short' | 'medium' | 'long'>('medium');
  const [keyPoints, setKeyPoints] = createSignal<string[]>([]);
  const [newKeyPoint, setNewKeyPoint] = createSignal('');

  // Copy state
  const [copied, setCopied] = createSignal(false);

  const [showPaywall, setShowPaywall] = createSignal(false);

  const addKeyPoint = () => {
    const point = newKeyPoint().trim();
    if (point && keyPoints().length < 5) {
      setKeyPoints([...keyPoints(), point]);
      setNewKeyPoint('');
    }
  };

  const removeKeyPoint = (index: number) => {
    setKeyPoints(keyPoints().filter((_, i) => i !== index));
  };

  const handleGenerate = () => {
    // Check access first
    const access = canUseCoverLetter();
    if (!access.allowed) {
      if (access.requiresAuth || access.requiresSubscription) {
        setShowPaywall(true);
        return;
      }
    }

    props.onGenerate({
      targetCompany: targetCompany(),
      targetRole: targetRole(),
      hiringManagerName: hiringManagerName() || undefined,
      tone: tone(),
      length: length(),
      keyPoints: keyPoints(),
    });
  };

  const copyToClipboard = async () => {
    if (props.result?.coverLetter) {
      await navigator.clipboard.writeText(props.result.coverLetter);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const downloadAsTxt = () => {
    if (props.result?.coverLetter) {
      const blob = new Blob([props.result.coverLetter], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cover-letter-${targetCompany().replace(/\s+/g, '-').toLowerCase()}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  };

  const toneOptions: Array<{
    value: 'professional' | 'enthusiastic' | 'formal' | 'conversational';
    label: string;
  }> = [
    { value: 'professional', label: 'Professional' },
    { value: 'enthusiastic', label: 'Enthusiastic' },
    { value: 'formal', label: 'Formal' },
    { value: 'conversational', label: 'Conversational' },
  ];

  const lengthOptions: Array<{ value: 'short' | 'medium' | 'long'; label: string; desc: string }> =
    [
      { value: 'short', label: 'Short', desc: '150-200 words' },
      { value: 'medium', label: 'Medium', desc: '250-350 words' },
      { value: 'long', label: 'Long', desc: '400-500 words' },
    ];

  return (
    <div
      style={{
        padding: isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
        background: 'rgba(255, 255, 255, 0.02)',
        border: `1px solid ${theme().colors.border}`,
        'border-radius': mobileTokens.radii.xl,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          'justify-content': 'space-between',
          'align-items': 'start',
          'margin-bottom': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
          gap: mobileTokens.spacing.md,
        }}
      >
        <div style={{ flex: 1, 'min-width': 0 }}>
          <h3
            style={{
              margin: '0 0 8px',
              'font-size': isMobile() ? mobileTokens.fontSize['2xl'] : mobileTokens.fontSize['3xl'],
              color: theme().colors.text,
              'font-family': theme().fonts.heading,
            }}
          >
            Generate Cover Letter
          </h3>
          <p
            style={{
              margin: 0,
              'font-size': mobileTokens.fontSize.sm,
              color: theme().colors.textMuted,
              'font-family': theme().fonts.body,
            }}
          >
            Create a tailored cover letter for this position (uses 1 extra credit)
          </p>
        </div>
        <button
          onClick={props.onClose}
          style={{
            'min-height': mobileTokens.touchTargets.minimum,
            'min-width': mobileTokens.touchTargets.minimum,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            padding: mobileTokens.spacing.sm,
            background: 'rgba(255, 255, 255, 0.05)',
            border: `1px solid ${theme().colors.border}`,
            'border-radius': mobileTokens.radii.sm,
            color: theme().colors.text,
            cursor: 'pointer',
          }}
          {...activeTouchStyles('rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.15)')}
        >
          <IconX size={18} />
        </button>
      </div>

      {/* Show form if no result, otherwise show results */}
      <Show when={!props.result}>
        {/* Target Info */}
        <Grid
          columns={1}
          columnsMd={2}
          gap="md"
          style={{
            'margin-bottom': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
          }}
        >
          <Col>
            <label style={wizardStyles.label(theme())}>Target Company *</label>
            <input
              type="text"
              value={targetCompany()}
              onInput={(e) => setTargetCompany(e.currentTarget.value)}
              placeholder="e.g., City Hospital"
              disabled={props.isLoading}
              style={{
                width: '100%',
                padding: isMobile()
                  ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                  : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
                background: 'rgba(255, 255, 255, 0.05)',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': mobileTokens.radii.md,
                color: theme().colors.text,
                'font-family': theme().fonts.body,
                'font-size': mobileTokens.fontSize.base,
                'box-sizing': 'border-box',
                'min-height': mobileTokens.touchTargets.minimum,
              }}
            />
          </Col>
          <Col>
            <label style={wizardStyles.label(theme())}>Target Role *</label>
            <input
              type="text"
              value={targetRole()}
              onInput={(e) => setTargetRole(e.currentTarget.value)}
              placeholder="e.g., Registered Nurse"
              disabled={props.isLoading}
              style={{
                width: '100%',
                padding: isMobile()
                  ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                  : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
                background: 'rgba(255, 255, 255, 0.05)',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': mobileTokens.radii.md,
                color: theme().colors.text,
                'font-family': theme().fonts.body,
                'font-size': mobileTokens.fontSize.base,
                'box-sizing': 'border-box',
                'min-height': mobileTokens.touchTargets.minimum,
              }}
            />
          </Col>
        </Grid>

        {/* Hiring Manager Name (Optional) */}
        <div
          style={{
            'margin-bottom': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
          }}
        >
          <label style={wizardStyles.label(theme())}>Hiring Manager Name (Optional)</label>
          <input
            type="text"
            value={hiringManagerName()}
            onInput={(e) => setHiringManagerName(e.currentTarget.value)}
            placeholder="e.g., Sarah Johnson"
            disabled={props.isLoading}
            style={{
              width: '100%',
              'max-width': isMobile() ? '100%' : '400px',
              padding: isMobile()
                ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
              background: 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${theme().colors.border}`,
              'border-radius': mobileTokens.radii.md,
              color: theme().colors.text,
              'font-family': theme().fonts.body,
              'font-size': mobileTokens.fontSize.base,
              'box-sizing': 'border-box',
              'min-height': mobileTokens.touchTargets.minimum,
            }}
          />
          <p style={{ ...wizardStyles.helper(theme()), margin: `${mobileTokens.spacing.xs} 0 0` }}>
            If provided, the letter will be addressed to this person
          </p>
        </div>

        {/* Tone Selector */}
        <div
          style={{
            'margin-bottom': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
          }}
        >
          <label
            style={{ ...wizardStyles.label(theme()), 'margin-bottom': mobileTokens.spacing.md }}
          >
            Tone
          </label>
          <div style={{ display: 'flex', gap: mobileTokens.spacing.md, 'flex-wrap': 'wrap' }}>
            <For each={toneOptions}>
              {(option) => (
                <button
                  onClick={() => setTone(option.value)}
                  disabled={props.isLoading}
                  style={{
                    'min-height': mobileTokens.touchTargets.minimum,
                    padding: isMobile()
                      ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                      : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
                    background:
                      tone() === option.value
                        ? theme().gradients.primary
                        : 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${tone() === option.value ? 'transparent' : theme().colors.border}`,
                    'border-radius': mobileTokens.radii.md,
                    color:
                      tone() === option.value ? theme().colors.textOnPrimary : theme().colors.text,
                    'font-family': theme().fonts.body,
                    'font-size': mobileTokens.fontSize.base,
                    'font-weight': mobileTokens.fontWeight.semibold,
                    cursor: props.isLoading ? 'not-allowed' : 'pointer',
                    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                  }}
                  {...(tone() === option.value
                    ? activeTouchStyles(theme().gradients.primary, theme().colors.primary)
                    : activeTouchStyles('rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.15)'))}
                >
                  {option.label}
                </button>
              )}
            </For>
          </div>
        </div>

        {/* Length Selector */}
        <div
          style={{
            'margin-bottom': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
          }}
        >
          <label
            style={{ ...wizardStyles.label(theme()), 'margin-bottom': mobileTokens.spacing.md }}
          >
            Length
          </label>
          <div
            style={{
              display: 'flex',
              gap: mobileTokens.spacing.md,
              'flex-direction': isMobile() ? 'column' : 'row',
            }}
          >
            <For each={lengthOptions}>
              {(option) => (
                <button
                  onClick={() => setLength(option.value)}
                  disabled={props.isLoading}
                  style={{
                    flex: isMobile() ? 'none' : 1,
                    'min-height': mobileTokens.touchTargets.minimum,
                    padding: isMobile()
                      ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                      : `${mobileTokens.spacing.md} ${mobileTokens.spacing.lg}`,
                    background:
                      length() === option.value
                        ? theme().gradients.primary
                        : 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${length() === option.value ? 'transparent' : theme().colors.border}`,
                    'border-radius': mobileTokens.radii.md,
                    color:
                      length() === option.value
                        ? theme().colors.textOnPrimary
                        : theme().colors.text,
                    'font-family': theme().fonts.body,
                    'font-size': mobileTokens.fontSize.base,
                    'font-weight': mobileTokens.fontWeight.semibold,
                    cursor: props.isLoading ? 'not-allowed' : 'pointer',
                    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                    'text-align': 'center',
                    display: 'flex',
                    'flex-direction': 'column',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: mobileTokens.spacing.xs,
                  }}
                  {...(length() === option.value
                    ? activeTouchStyles(theme().gradients.primary, theme().colors.primary)
                    : activeTouchStyles('rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.15)'))}
                >
                  <div>{option.label}</div>
                  <div
                    style={{
                      'font-size': mobileTokens.fontSize.xs,
                      'font-weight': mobileTokens.fontWeight.normal,
                      opacity: 0.8,
                      'margin-top': '2px',
                      'font-family': theme().fonts.body,
                    }}
                  >
                    {option.desc}
                  </div>
                </button>
              )}
            </For>
          </div>
        </div>

        {/* Key Points */}
        <div
          style={{
            'margin-bottom': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
          }}
        >
          <label style={wizardStyles.label(theme())}>Key Points to Emphasize (Optional)</label>
          <p style={{ ...wizardStyles.helper(theme()), margin: `0 0 ${mobileTokens.spacing.md}` }}>
            Add up to 5 specific points you want highlighted
          </p>

          {/* Key points chips */}
          <Show when={keyPoints().length > 0}>
            <div
              style={{
                display: 'flex',
                'flex-wrap': 'wrap',
                gap: mobileTokens.spacing.sm,
                'margin-bottom': mobileTokens.spacing.md,
              }}
            >
              <For each={keyPoints()}>
                {(point, index) => (
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: mobileTokens.spacing.xs,
                      padding: isMobile()
                        ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                        : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`,
                      background: `${theme().colors.primary}20`,
                      border: `1px solid ${theme().colors.primary}`,
                      'border-radius': mobileTokens.radii.pill,
                      'font-size': mobileTokens.fontSize.base,
                      color: theme().colors.text,
                      'font-family': theme().fonts.body,
                      'min-height': mobileTokens.touchTargets.minimum,
                    }}
                  >
                    <span>{point}</span>
                    <button
                      onClick={() => removeKeyPoint(index())}
                      disabled={props.isLoading}
                      style={{
                        display: 'flex',
                        'align-items': 'center',
                        'justify-content': 'center',
                        'min-height': mobileTokens.touchTargets.minimum,
                        'min-width': mobileTokens.touchTargets.minimum,
                        padding: 0,
                        background: 'transparent',
                        border: 'none',
                        color: theme().colors.textMuted,
                        cursor: 'pointer',
                        'font-size': mobileTokens.fontSize.base,
                        'font-family': theme().fonts.body,
                      }}
                      {...activeTouchStyles('transparent', 'rgba(255, 255, 255, 0.1)')}
                    >
                      <IconX size={16} />
                    </button>
                  </div>
                )}
              </For>
            </div>
          </Show>

          {/* Add key point input */}
          <Show when={keyPoints().length < 5}>
            <div
              style={{
                display: 'flex',
                gap: mobileTokens.spacing.sm,
                'flex-direction': isMobile() ? 'column' : 'row',
              }}
            >
              <input
                type="text"
                value={newKeyPoint()}
                onInput={(e) => setNewKeyPoint(e.currentTarget.value)}
                onKeyPress={(e) => e.key === 'Enter' && addKeyPoint()}
                placeholder="e.g., 5 years leadership experience"
                disabled={props.isLoading}
                style={{
                  flex: 1,
                  padding: isMobile()
                    ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                    : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: `1px solid ${theme().colors.border}`,
                  'border-radius': mobileTokens.radii.md,
                  color: theme().colors.text,
                  'font-family': theme().fonts.body,
                  'font-size': mobileTokens.fontSize.base,
                  'box-sizing': 'border-box',
                  'min-height': mobileTokens.touchTargets.minimum,
                }}
              />
              <button
                onClick={addKeyPoint}
                disabled={props.isLoading || !newKeyPoint().trim()}
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  gap: mobileTokens.spacing.sm,
                  padding: isMobile()
                    ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                    : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
                  background: newKeyPoint().trim()
                    ? theme().colors.primary
                    : 'rgba(255, 255, 255, 0.05)',
                  border: `1px solid ${newKeyPoint().trim() ? 'transparent' : theme().colors.border}`,
                  'border-radius': mobileTokens.radii.md,
                  color: newKeyPoint().trim()
                    ? theme().colors.textOnPrimary
                    : theme().colors.textMuted,
                  'font-size': mobileTokens.fontSize.base,
                  'font-weight': mobileTokens.fontWeight.semibold,
                  'font-family': theme().fonts.body,
                  cursor: props.isLoading || !newKeyPoint().trim() ? 'not-allowed' : 'pointer',
                  'min-height': mobileTokens.touchTargets.minimum,
                  width: isMobile() ? '100%' : 'auto',
                  transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                }}
                {...(newKeyPoint().trim()
                  ? activeTouchStyles(
                      theme().colors.primary,
                      theme().colors.secondary || theme().colors.primary
                    )
                  : activeTouchStyles('rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.15)'))}
              >
                <IconPlus size={16} /> Add
              </button>
            </div>
          </Show>
        </div>

        {/* Error Message */}
        <Show when={props.error}>
          <div style={wizardStyles.alert(theme(), 'error')}>{props.error}</div>
        </Show>

        {/* Generate Button */}
        <div style={{ display: 'flex', 'justify-content': isMobile() ? 'stretch' : 'flex-end' }}>
          <button
            onClick={handleGenerate}
            disabled={props.isLoading || !targetCompany().trim() || !targetRole().trim()}
            style={{
              width: isMobile() ? '100%' : 'auto',
              padding: isMobile() ? '14px 20px' : '14px 32px',
              background:
                !props.isLoading && targetCompany().trim() && targetRole().trim()
                  ? theme().gradients.primary
                  : theme().colors.border,
              border: 'none',
              'border-radius': mobileTokens.radii.md,
              color:
                !props.isLoading && targetCompany().trim() && targetRole().trim()
                  ? theme().colors.textOnPrimary
                  : theme().colors.textMuted,
              'font-family': theme().fonts.body,
              'font-size': mobileTokens.fontSize.md,
              'font-weight': mobileTokens.fontWeight.semibold,
              cursor:
                props.isLoading || !targetCompany().trim() || !targetRole().trim()
                  ? 'not-allowed'
                  : 'pointer',
              opacity: props.isLoading ? 0.6 : 1,
              'min-height': mobileTokens.touchTargets.minimum,
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
            }}
            {...(!props.isLoading && targetCompany().trim() && targetRole().trim()
              ? activeTouchStyles(theme().gradients.primary, theme().colors.primary)
              : activeTouchStyles(theme().colors.border, theme().colors.border))}
          >
            {props.isLoading ? 'Generating...' : 'Generate Cover Letter'}
          </button>
        </div>
      </Show>

      {/* Results View */}
      <Show when={props.result}>
        <div>
          {/* Full Cover Letter */}
          <div
            style={{
              'margin-bottom': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
              padding: isMobile() ? mobileTokens.spacing.lg : '20px',
              background: 'rgba(255, 255, 255, 0.03)',
              border: `1px solid ${theme().colors.border}`,
              'border-radius': mobileTokens.radii.lg,
            }}
          >
            <div
              style={{
                display: 'flex',
                'justify-content': 'space-between',
                'align-items': isMobile() ? 'flex-start' : 'center',
                'margin-bottom': mobileTokens.spacing.lg,
                'flex-direction': isMobile() ? 'column' : 'row',
                gap: mobileTokens.spacing.md,
              }}
            >
              <h4
                style={{
                  margin: 0,
                  'font-size': mobileTokens.fontSize.lg,
                  color: theme().colors.text,
                  'font-family': theme().fonts.heading,
                }}
              >
                Your Cover Letter
              </h4>
              <div
                style={{
                  display: 'flex',
                  gap: mobileTokens.spacing.sm,
                  width: isMobile() ? '100%' : 'auto',
                }}
              >
                <button
                  onClick={copyToClipboard}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: mobileTokens.spacing.sm,
                    padding: isMobile()
                      ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                      : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
                    background: copied() ? theme().colors.success : 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${copied() ? theme().colors.success : theme().colors.border}`,
                    'border-radius': mobileTokens.radii.md,
                    color: copied() ? '#FFFFFF' : theme().colors.text,
                    'font-size': mobileTokens.fontSize.sm,
                    'font-weight': mobileTokens.fontWeight.semibold,
                    'font-family': theme().fonts.body,
                    cursor: 'pointer',
                    'min-height': mobileTokens.touchTargets.minimum,
                    flex: isMobile() ? 1 : 'none',
                    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                  }}
                  {...activeTouchStyles(
                    copied() ? theme().colors.success : 'rgba(255, 255, 255, 0.05)',
                    copied() ? theme().colors.success : 'rgba(255, 255, 255, 0.15)'
                  )}
                >
                  <IconCopy size={16} /> {copied() ? 'Copied!' : 'Copy'}
                </button>
                <button
                  onClick={downloadAsTxt}
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: mobileTokens.spacing.sm,
                    padding: isMobile()
                      ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                      : `${mobileTokens.spacing.sm} ${mobileTokens.spacing.lg}`,
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: `1px solid ${theme().colors.border}`,
                    'border-radius': mobileTokens.radii.md,
                    color: theme().colors.text,
                    'font-size': mobileTokens.fontSize.sm,
                    'font-weight': mobileTokens.fontWeight.semibold,
                    'font-family': theme().fonts.body,
                    cursor: 'pointer',
                    'min-height': mobileTokens.touchTargets.minimum,
                    flex: isMobile() ? 1 : 'none',
                    transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
                  }}
                  {...activeTouchStyles('rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.15)')}
                >
                  <IconDownload size={16} /> Download TXT
                </button>
              </div>
            </div>
            <div
              style={{
                'white-space': 'pre-wrap',
                'font-size': mobileTokens.fontSize.base,
                'line-height': mobileTokens.lineHeight.relaxed,
                color: theme().colors.text,
                'font-family': theme().fonts.body,
              }}
            >
              {props.result?.coverLetter}
            </div>
          </div>

          {/* Sections Breakdown */}
          <div
            style={{
              'margin-bottom': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
              padding: isMobile() ? mobileTokens.spacing.md : '16px',
              background: 'rgba(255, 255, 255, 0.02)',
              border: `1px solid ${theme().colors.border}`,
              'border-radius': mobileTokens.radii.lg,
            }}
          >
            <h4
              style={{
                margin: `0 0 ${mobileTokens.spacing.lg}`,
                'font-size': mobileTokens.fontSize.lg,
                color: theme().colors.text,
                'font-family': theme().fonts.heading,
              }}
            >
              Sections Breakdown
            </h4>

            {/* Opening */}
            <div style={{ 'margin-bottom': mobileTokens.spacing.lg }}>
              <div
                style={{
                  'margin-bottom': mobileTokens.spacing.sm,
                  'font-size': mobileTokens.fontSize.xs,
                  'font-weight': mobileTokens.fontWeight.semibold,
                  color: theme().colors.textMuted,
                  'text-transform': 'uppercase',
                  'font-family': theme().fonts.body,
                }}
              >
                Opening
              </div>
              <div
                style={{
                  padding: isMobile() ? mobileTokens.spacing.md : '12px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  'border-radius': mobileTokens.radii.md,
                  'font-size': mobileTokens.fontSize.base,
                  'line-height': mobileTokens.lineHeight.normal,
                  color: theme().colors.text,
                  'font-family': theme().fonts.body,
                }}
              >
                {props.result?.sections.opening}
              </div>
            </div>

            {/* Body Paragraphs */}
            <div style={{ 'margin-bottom': mobileTokens.spacing.lg }}>
              <div
                style={{
                  'margin-bottom': mobileTokens.spacing.sm,
                  'font-size': mobileTokens.fontSize.xs,
                  'font-weight': mobileTokens.fontWeight.semibold,
                  color: theme().colors.textMuted,
                  'text-transform': 'uppercase',
                  'font-family': theme().fonts.body,
                }}
              >
                Body
              </div>
              <For each={props.result?.sections.body}>
                {(paragraph, index) => (
                  <div
                    style={{
                      padding: isMobile() ? mobileTokens.spacing.md : '12px',
                      'margin-bottom':
                        index() < (props.result?.sections.body.length || 0) - 1
                          ? mobileTokens.spacing.sm
                          : 0,
                      background: 'rgba(255, 255, 255, 0.03)',
                      'border-radius': mobileTokens.radii.md,
                      'font-size': mobileTokens.fontSize.base,
                      'line-height': mobileTokens.lineHeight.normal,
                      color: theme().colors.text,
                      'font-family': theme().fonts.body,
                    }}
                  >
                    {paragraph}
                  </div>
                )}
              </For>
            </div>

            {/* Closing */}
            <div>
              <div
                style={{
                  'margin-bottom': mobileTokens.spacing.sm,
                  'font-size': mobileTokens.fontSize.xs,
                  'font-weight': mobileTokens.fontWeight.semibold,
                  color: theme().colors.textMuted,
                  'text-transform': 'uppercase',
                  'font-family': theme().fonts.body,
                }}
              >
                Closing
              </div>
              <div
                style={{
                  padding: isMobile() ? mobileTokens.spacing.md : '12px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  'border-radius': mobileTokens.radii.md,
                  'font-size': mobileTokens.fontSize.base,
                  'line-height': mobileTokens.lineHeight.normal,
                  color: theme().colors.text,
                  'font-family': theme().fonts.body,
                }}
              >
                {props.result?.sections.closing}
              </div>
            </div>
          </div>

          {/* Keywords Used */}
          <Show when={props.result?.keywordsUsed && props.result.keywordsUsed.length > 0}>
            <div
              style={{
                'margin-bottom': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
                padding: isMobile() ? mobileTokens.spacing.md : '16px',
                background: 'rgba(255, 255, 255, 0.02)',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': mobileTokens.radii.lg,
              }}
            >
              <div
                style={{
                  'margin-bottom': mobileTokens.spacing.md,
                  'font-size': mobileTokens.fontSize.base,
                  'font-weight': mobileTokens.fontWeight.semibold,
                  color: theme().colors.text,
                  'font-family': theme().fonts.body,
                }}
              >
                Keywords Used
              </div>
              <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: mobileTokens.spacing.sm }}>
                <For each={props.result?.keywordsUsed}>
                  {(keyword) => (
                    <span
                      style={{
                        padding: isMobile()
                          ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                          : `${mobileTokens.spacing.xs} ${mobileTokens.spacing.md}`,
                        background: `${theme().colors.success}20`,
                        border: `1px solid ${theme().colors.success}`,
                        'border-radius': mobileTokens.radii.xs,
                        'font-size': mobileTokens.fontSize.sm,
                        color: theme().colors.success,
                        'font-weight': mobileTokens.fontWeight.medium,
                        'font-family': theme().fonts.body,
                        'line-height': mobileTokens.lineHeight.tight,
                        display: 'inline-flex',
                        'align-items': 'center',
                      }}
                    >
                      {keyword}
                    </span>
                  )}
                </For>
              </div>
            </div>
          </Show>

          {/* Metadata */}
          <Show when={props.result?.metadata}>
            <div
              style={{
                padding: isMobile()
                  ? `${mobileTokens.spacing.sm} ${mobileTokens.spacing.md}`
                  : '12px 16px',
                background: 'rgba(255, 255, 255, 0.02)',
                'border-radius': mobileTokens.radii.md,
                'font-size': mobileTokens.fontSize.sm,
                color: theme().colors.textMuted,
                'font-family': theme().fonts.body,
              }}
            >
              Generated in {props.result?.metadata.processingTime}ms |{' '}
              {props.result?.metadata.tokensUsed.total} tokens used
            </div>
          </Show>

          {/* Action Buttons */}
          <div
            style={{
              display: 'flex',
              gap: mobileTokens.spacing.md,
              'justify-content': isMobile() ? 'stretch' : 'flex-end',
              'margin-top': isMobile() ? mobileTokens.spacing.lg : mobileTokens.spacing.xl,
              'padding-top': mobileTokens.spacing.lg,
              'border-top': `1px solid ${theme().colors.border}`,
            }}
          >
            <button
              onClick={props.onClose}
              style={{
                width: isMobile() ? '100%' : 'auto',
                padding: isMobile() ? '14px 20px' : '12px 24px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: `1px solid ${theme().colors.border}`,
                'border-radius': mobileTokens.radii.md,
                color: theme().colors.text,
                'font-size': mobileTokens.fontSize.md,
                'font-weight': mobileTokens.fontWeight.semibold,
                'font-family': theme().fonts.body,
                cursor: 'pointer',
                'min-height': mobileTokens.touchTargets.minimum,
                display: 'flex',
                'align-items': 'center',
                'justify-content': 'center',
                transition: `all ${mobileTokens.duration.fast} ${mobileTokens.easing.flow}`,
              }}
              {...activeTouchStyles('rgba(255, 255, 255, 0.05)', 'rgba(255, 255, 255, 0.15)')}
            >
              Close
            </button>
          </div>
        </div>
      </Show>

      {/* Paywall Modal */}
      <Paywall
        isOpen={showPaywall()}
        onClose={() => setShowPaywall(false)}
        feature="tenure_extras"
        featureName="Cover Letter Generation"
      />
    </div>
  );
};
