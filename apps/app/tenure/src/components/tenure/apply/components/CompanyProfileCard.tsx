/**
 * CompanyProfileCard - Glassmorphic company card for Hit List
 *
 * Displays company logo placeholder, name, rating, badges, industry,
 * size, metro area, and a quick link to the careers page.
 * Supports a compact (default) and a rich variant with extra workplace data.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Accessor, Show, For } from 'solid-js';
import {
  type CompanyProfile,
  getBadgeLabel,
  getBadgeColor,
  getSizeLabel,
  getRemotePolicyLabel,
  getInterviewDifficultyLabel,
  getInterviewDifficultyColor,
} from '../../../../schemas/tenure/hitlist.schema';
import {
  Buildings,
  Star,
  MapPin,
  Users,
  ArrowSquareOut,
  TrendUp,
  ThumbsUp,
  CurrencyDollar,
  Wrench,
} from 'phosphor-solid';

interface CompanyProfileCardProps {
  company: CompanyProfile;
  theme: Accessor<{
    colors: {
      primary: string;
      text: string;
      textMuted: string;
      background: string;
      surface: string;
      surfaceHover: string;
      border: string;
    };
  }>;
  onSelect: (company: CompanyProfile) => void;
  variant?: 'compact' | 'rich';
}

export const CompanyProfileCard: Component<CompanyProfileCardProps> = (props) => {
  const company = () => props.company;
  const theme = () => props.theme();
  const variant = () => props.variant || 'compact';

  const overallRating = () => company().ratings.overall;
  const fullStars = () => Math.floor(overallRating());
  const hasHalfStar = () => overallRating() - Math.floor(overallRating()) >= 0.3;

  const handleCareersClick = (e: MouseEvent) => {
    e.stopPropagation();
    window.open(company().careersUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div
      onClick={() => props.onSelect(company())}
      style={{
        display: 'flex',
        'flex-direction': 'column',
        background: theme().colors.surface,
        border: `1px solid ${theme().colors.border}`,
        'border-radius': '14px',
        padding: '18px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        'min-height': variant() === 'rich' ? '320px' : '200px',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLElement).style.setProperty(
          'border-color',
          `${theme().colors.primary}40`
        );
        (e.currentTarget as HTMLElement).style.setProperty('transform', 'translateY(-2px)');
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLElement).style.setProperty('border-color', theme().colors.border);
        (e.currentTarget as HTMLElement).style.setProperty('transform', 'translateY(0)');
      }}
    >
      {/* Badges row */}
      <Show when={company().badges.length > 0}>
        <div
          style={{
            display: 'flex',
            'flex-wrap': 'wrap',
            gap: '6px',
            'margin-bottom': '12px',
          }}
        >
          <For each={company().badges.slice(0, 3)}>
            {(badge) => (
              <span
                style={{
                  'font-size': '10px',
                  'font-weight': '600',
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.04em',
                  padding: '4px 8px',
                  'border-radius': '6px',
                  background: `${getBadgeColor(badge)}20`,
                  color: getBadgeColor(badge),
                  border: `1px solid ${getBadgeColor(badge)}30`,
                  'white-space': 'nowrap',
                }}
              >
                {getBadgeLabel(badge)}
              </span>
            )}
          </For>
        </div>
      </Show>

      {/* Logo placeholder + Name + HQ + metroArea */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '12px',
          'margin-bottom': '12px',
        }}
      >
        <div
          style={{
            width: '44px',
            height: '44px',
            'border-radius': '10px',
            background: `${theme().colors.primary}15`,
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'flex-shrink': '0',
          }}
        >
          <Buildings size={22} color={theme().colors.primary} weight="duotone" />
        </div>
        <div style={{ 'min-width': '0', flex: '1' }}>
          <div
            style={{
              'font-size': '16px',
              'font-weight': '600',
              color: theme().colors.text,
              'white-space': 'nowrap',
              overflow: 'hidden',
              'text-overflow': 'ellipsis',
            }}
          >
            {company().name}
          </div>
          <div
            style={{
              'font-size': '12px',
              color: theme().colors.textMuted,
              display: 'flex',
              'align-items': 'center',
              gap: '4px',
              'margin-top': '2px',
            }}
          >
            <MapPin size={12} />
            {company().headquarters}
          </div>
          <Show when={company().metroArea}>
            <div
              style={{
                'font-size': '11px',
                color: theme().colors.textMuted,
                'margin-top': '1px',
              }}
            >
              {company().metroArea}
            </div>
          </Show>
        </div>
      </div>

      {/* Rating */}
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '8px',
          'margin-bottom': '12px',
        }}
      >
        <div style={{ display: 'flex', 'align-items': 'center', gap: '2px' }}>
          <For each={Array.from({ length: 5 }, (_, i) => i)}>
            {(i) => (
              <Star
                size={14}
                weight={
                  i < fullStars()
                    ? 'fill'
                    : i === fullStars() && hasHalfStar()
                      ? 'duotone'
                      : 'regular'
                }
                color={
                  i < fullStars() || (i === fullStars() && hasHalfStar())
                    ? '#F59E0B'
                    : theme().colors.border
                }
              />
            )}
          </For>
        </div>
        <span
          style={{
            'font-size': '13px',
            'font-weight': '600',
            color: theme().colors.text,
          }}
        >
          {overallRating().toFixed(1)}
        </span>
        <Show when={company().ratings.reviewCount}>
          <span style={{ 'font-size': '12px', color: theme().colors.textMuted }}>
            ({company().ratings.reviewCount!.toLocaleString()} reviews)
          </span>
        </Show>
      </div>

      {/* Meta info */}
      <div
        style={{
          display: 'flex',
          'flex-wrap': 'wrap',
          gap: '8px',
          'margin-bottom': '12px',
        }}
      >
        <span
          style={{
            'font-size': '12px',
            color: theme().colors.textMuted,
            display: 'flex',
            'align-items': 'center',
            gap: '4px',
          }}
        >
          {company().industry}
        </span>
        <span style={{ color: theme().colors.border }}>|</span>
        <span
          style={{
            'font-size': '12px',
            color: theme().colors.textMuted,
            display: 'flex',
            'align-items': 'center',
            gap: '4px',
          }}
        >
          <Users size={12} />
          {getSizeLabel(company().size)}
        </span>
        <Show when={company().remotePolicy}>
          <span style={{ color: theme().colors.border }}>|</span>
          <span
            style={{
              'font-size': '12px',
              color: theme().colors.textMuted,
            }}
          >
            {getRemotePolicyLabel(company().remotePolicy!)}
          </span>
        </Show>
      </div>

      {/* Rich variant extras */}
      <Show when={variant() === 'rich'}>
        <div
          style={{
            display: 'flex',
            'flex-direction': 'column',
            gap: '10px',
            'margin-bottom': '12px',
          }}
        >
          {/* Stats row */}
          <div
            style={{
              display: 'flex',
              'flex-wrap': 'wrap',
              gap: '8px',
              'align-items': 'center',
            }}
          >
            <Show when={company().interviewDifficulty}>
              <span
                style={{
                  'font-size': '11px',
                  'font-weight': '600',
                  padding: '3px 8px',
                  'border-radius': '6px',
                  background: `${getInterviewDifficultyColor(company().interviewDifficulty!)}18`,
                  color: getInterviewDifficultyColor(company().interviewDifficulty!),
                  border: `1px solid ${getInterviewDifficultyColor(company().interviewDifficulty!)}35`,
                }}
              >
                {getInterviewDifficultyLabel(company().interviewDifficulty!)}
              </span>
            </Show>
            <Show when={typeof company().ceoApproval === 'number'}>
              <span
                style={{
                  'font-size': '11px',
                  color: theme().colors.textMuted,
                  display: 'flex',
                  'align-items': 'center',
                  gap: '3px',
                }}
              >
                <ThumbsUp size={12} color={theme().colors.textMuted} />
                {company().ceoApproval}% CEO
              </span>
            </Show>
            <Show when={typeof company().recommendToFriend === 'number'}>
              <span
                style={{
                  'font-size': '11px',
                  color: theme().colors.textMuted,
                  display: 'flex',
                  'align-items': 'center',
                  gap: '3px',
                }}
              >
                <TrendUp size={12} color={theme().colors.textMuted} />
                {company().recommendToFriend}% Rec
              </span>
            </Show>
          </div>

          {/* Benefits */}
          <Show when={company().benefits && company().benefits!.length > 0}>
            <div
              style={{
                display: 'flex',
                'flex-wrap': 'wrap',
                gap: '6px',
                'align-items': 'center',
              }}
            >
              <Wrench size={12} color={theme().colors.textMuted} />
              <For each={company().benefits!.slice(0, 3)}>
                {(benefit) => (
                  <span
                    style={{
                      'font-size': '11px',
                      color: theme().colors.textMuted,
                      background: `${theme().colors.border}30`,
                      padding: '2px 6px',
                      'border-radius': '4px',
                    }}
                  >
                    {benefit}
                  </span>
                )}
              </For>
            </div>
          </Show>

          {/* Salary range */}
          <Show when={company().salaryRanges && company().salaryRanges!.length > 0}>
            {(() => {
              const range = company().salaryRanges![0];
              return (
                <div
                  style={{
                    display: 'flex',
                    'align-items': 'center',
                    gap: '4px',
                    'font-size': '11px',
                    color: theme().colors.textMuted,
                  }}
                >
                  <CurrencyDollar size={12} color={theme().colors.textMuted} />
                  <span>
                    {range.role}: {range.min.toLocaleString()} - {range.max.toLocaleString()}{' '}
                    {range.currency} / {range.period}
                  </span>
                </div>
              );
            })()}
          </Show>
        </div>
      </Show>

      {/* Description */}
      <Show when={variant() === 'compact' || variant() === 'rich'}>
        <p
          style={{
            'font-size': '13px',
            'line-height': '1.5',
            color: theme().colors.textMuted,
            margin: '0 0 16px 0',
            display: '-webkit-box',
            '-webkit-line-clamp': variant() === 'rich' ? '4' : '3',
            '-webkit-box-orient': 'vertical',
            overflow: 'hidden',
            flex: '1',
          }}
        >
          {company().description}
        </p>
      </Show>

      {/* CTA */}
      <div style={{ 'margin-top': 'auto' }}>
        <button
          onClick={handleCareersClick}
          style={{
            width: '100%',
            padding: '10px 14px',
            background: `${theme().colors.primary}12`,
            border: `1px solid ${theme().colors.primary}30`,
            'border-radius': '8px',
            color: theme().colors.primary,
            'font-size': '13px',
            'font-weight': '600',
            cursor: 'pointer',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            gap: '6px',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.setProperty(
              'background',
              `${theme().colors.primary}22`
            );
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.setProperty(
              'background',
              `${theme().colors.primary}12`
            );
          }}
        >
          <ArrowSquareOut size={14} />
          Visit Careers
        </button>
      </div>
    </div>
  );
};

export default CompanyProfileCard;
