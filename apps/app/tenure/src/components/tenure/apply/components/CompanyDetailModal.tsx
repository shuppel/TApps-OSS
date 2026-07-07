/**
 * CompanyDetailModal - Expanded company profile overlay
 *
 * Full company details including ratings breakdown, badges, description,
 * featured roles, and direct links to careers site and Glassdoor.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, Accessor, Show, For, type Component as ComponentType } from 'solid-js';
import {
  type CompanyProfile,
  type CompanySalaryRange,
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
  X,
  Globe,
  Link,
  ThumbsUp,
  Check,
  Warning,
  CurrencyDollar,
  Wrench,
  ChartBar,
  User,
} from 'phosphor-solid';

interface CompanyDetailModalProps {
  company: CompanyProfile | null;
  isOpen: boolean;
  onClose: () => void;
  theme: Accessor<{
    colors: {
      primary: string;
      text: string;
      textMuted: string;
      background: string;
      surface: string;
      border: string;
    };
  }>;
}

export const CompanyDetailModal: Component<CompanyDetailModalProps> = (props) => {
  const theme = () => props.theme();

  const handleBackdropClick = (e: MouseEvent) => {
    if (e.target === e.currentTarget) {
      props.onClose();
    }
  };

  const handleCareersClick = () => {
    if (props.company) {
      window.open(props.company.careersUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const handleGlassdoorClick = () => {
    if (props.company?.glassdoorUrl) {
      window.open(props.company.glassdoorUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const renderStars = (rating: number | undefined) => {
    if (rating === undefined) return null;
    const full = Math.floor(rating);
    const half = rating - full >= 0.3;
    return (
      <div style={{ display: 'flex', 'align-items': 'center', gap: '2px' }}>
        <For each={Array.from({ length: 5 }, (_, i) => i)}>
          {(i) => (
            <Star
              size={14}
              weight={i < full ? 'fill' : i === full && half ? 'duotone' : 'regular'}
              color={i < full || (i === full && half) ? '#F59E0B' : theme().colors.border}
            />
          )}
        </For>
        <span
          style={{
            'font-size': '13px',
            'font-weight': '600',
            color: theme().colors.text,
            'margin-left': '4px',
          }}
        >
          {rating.toFixed(1)}
        </span>
      </div>
    );
  };

  const ratingRows = () => {
    const c = props.company;
    if (!c) return [];
    return [
      { label: 'Overall', value: c.ratings.overall },
      { label: 'Culture', value: c.ratings.culture },
      { label: 'Compensation', value: c.ratings.compensation },
      { label: 'Work-Life Balance', value: c.ratings.workLifeBalance },
      { label: 'Career Growth', value: c.ratings.careerGrowth },
      { label: 'Diversity', value: c.ratings.diversity },
    ].filter((r) => r.value !== undefined) as { label: string; value: number }[];
  };

  const formatSalary = (range: CompanySalaryRange) => {
    const fmt = (n: number) => {
      if (n >= 1000) return `${Math.round(n / 1000)}K`;
      return `${n}`;
    };
    const periodLabel =
      range.period === 'yearly' ? '/yr' : range.period === 'monthly' ? '/mo' : '/hr';
    return `${range.currency}${fmt(range.min)} - ${range.currency}${fmt(range.max)} ${periodLabel}`;
  };

  const PercentageBar = (props: {
    value: number;
    label: string;
    icon: ComponentType<{ size?: number; color?: string; weight?: string }>;
    color: string;
  }) => (
    <div style={{ 'margin-bottom': '16px' }}>
      <div
        style={{
          display: 'flex',
          'align-items': 'center',
          gap: '6px',
          'margin-bottom': '6px',
        }}
      >
        <props.icon size={14} color={props.color} />
        <span style={{ 'font-size': '13px', 'font-weight': '600', color: theme().colors.text }}>
          {props.label}
        </span>
        <span
          style={{
            'font-size': '13px',
            'font-weight': '700',
            color: props.color,
            'margin-left': 'auto',
          }}
        >
          {props.value}%
        </span>
      </div>
      <div
        style={{
          width: '100%',
          height: '8px',
          'border-radius': '4px',
          background: theme().colors.background,
          overflow: 'hidden',
          border: `1px solid ${theme().colors.border}`,
        }}
      >
        <div
          style={{
            width: `${props.value}%`,
            height: '100%',
            'border-radius': '4px',
            background: props.color,
            transition: 'width 0.4s ease',
          }}
        />
      </div>
    </div>
  );

  return (
    <Show when={props.isOpen && props.company}>
      {/* Backdrop */}
      <div
        onClick={handleBackdropClick}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.6)',
          'backdrop-filter': 'blur(8px)',
          '-webkit-backdrop-filter': 'blur(8px)',
          'z-index': 200,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          padding: '20px',
          animation: 'modal-backdrop-in 0.2s ease',
        }}
      >
        {/* Modal Card */}
        <div
          style={{
            background: theme().colors.surface,
            border: `1px solid ${theme().colors.border}`,
            'border-radius': '16px',
            'max-width': '600px',
            width: '100%',
            'max-height': '85vh',
            overflow: 'auto',
            'box-shadow': '0 24px 48px rgba(0, 0, 0, 0.3)',
            animation: 'modal-slide-up 0.25s cubic-bezier(0.32, 0.72, 0, 1)',
            position: 'relative',
          }}
        >
          {/* Close button */}
          <button
            onClick={props.onClose}
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              width: '36px',
              height: '36px',
              'border-radius': '10px',
              background: theme().colors.background,
              border: `1px solid ${theme().colors.border}`,
              color: theme().colors.textMuted,
              cursor: 'pointer',
              display: 'flex',
              'align-items': 'center',
              'justify-content': 'center',
              'z-index': 10,
            }}
          >
            <X size={18} />
          </button>

          {/* Header */}
          <div
            style={{
              padding: '28px 28px 20px',
              'border-bottom': `1px solid ${theme().colors.border}`,
            }}
          >
            {/* Badges */}
            <Show when={props.company!.badges.length > 0}>
              <div
                style={{
                  display: 'flex',
                  'flex-wrap': 'wrap',
                  gap: '6px',
                  'margin-bottom': '14px',
                }}
              >
                <For each={props.company!.badges}>
                  {(badge) => (
                    <span
                      style={{
                        'font-size': '11px',
                        'font-weight': '600',
                        'text-transform': 'uppercase',
                        'letter-spacing': '0.04em',
                        padding: '5px 10px',
                        'border-radius': '8px',
                        background: `${getBadgeColor(badge)}18`,
                        color: getBadgeColor(badge),
                        border: `1px solid ${getBadgeColor(badge)}30`,
                      }}
                    >
                      {getBadgeLabel(badge)}
                    </span>
                  )}
                </For>
              </div>
            </Show>

            {/* Name + Logo */}
            <div style={{ display: 'flex', 'align-items': 'center', gap: '14px' }}>
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  'border-radius': '12px',
                  background: `${theme().colors.primary}15`,
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  'flex-shrink': 0,
                }}
              >
                <Buildings size={26} color={theme().colors.primary} weight="duotone" />
              </div>
              <div>
                <h2
                  style={{
                    margin: 0,
                    'font-size': '22px',
                    'font-weight': '700',
                    color: theme().colors.text,
                  }}
                >
                  {props.company!.name}
                </h2>
                <div
                  style={{
                    'font-size': '13px',
                    color: theme().colors.textMuted,
                    display: 'flex',
                    'align-items': 'center',
                    gap: '12px',
                    'margin-top': '4px',
                  }}
                >
                  <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                    <MapPin size={13} />
                    {props.company!.headquarters}
                    <Show when={props.company!.metroArea}>
                      <span
                        style={{
                          'font-size': '12px',
                          color: theme().colors.primary,
                          'font-weight': '600',
                          'margin-left': '2px',
                        }}
                      >
                        ({props.company!.metroArea})
                      </span>
                    </Show>
                  </span>
                  <span style={{ display: 'flex', 'align-items': 'center', gap: '4px' }}>
                    <Users size={13} />
                    {getSizeLabel(props.company!.size)}
                  </span>
                  <Show when={props.company!.foundedYear}>
                    <span>Est. {props.company!.foundedYear}</span>
                  </Show>
                </div>
              </div>
            </div>
          </div>

          {/* Body */}
          <div style={{ padding: '24px 28px' }}>
            {/* Description */}
            <p
              style={{
                'font-size': '14px',
                'line-height': '1.6',
                color: theme().colors.textMuted,
                margin: '0 0 24px 0',
              }}
            >
              {props.company!.description}
            </p>

            {/* Ratings Grid */}
            <Show when={ratingRows().length > 0}>
              <div style={{ 'margin-bottom': '24px' }}>
                <h3
                  style={{
                    'font-size': '13px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: theme().colors.textMuted,
                    margin: '0 0 14px 0',
                  }}
                >
                  Ratings
                </h3>
                <div
                  style={{
                    display: 'grid',
                    'grid-template-columns': 'repeat(auto-fill, minmax(160px, 1fr))',
                    gap: '12px',
                  }}
                >
                  <For each={ratingRows()}>
                    {(row) => (
                      <div
                        style={{
                          background: theme().colors.background,
                          'border-radius': '10px',
                          padding: '12px 14px',
                          border: `1px solid ${theme().colors.border}`,
                        }}
                      >
                        <div
                          style={{
                            'font-size': '12px',
                            color: theme().colors.textMuted,
                            'margin-bottom': '6px',
                          }}
                        >
                          {row.label}
                        </div>
                        {renderStars(row.value)}
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            {/* Remote Policy */}
            <Show when={props.company!.remotePolicy}>
              <div
                style={{
                  display: 'flex',
                  'align-items': 'center',
                  gap: '8px',
                  'margin-bottom': '20px',
                  padding: '12px 14px',
                  background: `${theme().colors.primary}08`,
                  'border-radius': '10px',
                  border: `1px solid ${theme().colors.primary}15`,
                }}
              >
                <Globe size={16} color={theme().colors.primary} />
                <span style={{ 'font-size': '13px', color: theme().colors.text }}>
                  Work Policy: <strong>{getRemotePolicyLabel(props.company!.remotePolicy!)}</strong>
                </span>
              </div>
            </Show>

            {/* Interview Difficulty */}
            <Show when={props.company!.interviewDifficulty}>
              <div style={{ 'margin-bottom': '20px' }}>
                <h3
                  style={{
                    'font-size': '13px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: theme().colors.textMuted,
                    margin: '0 0 10px 0',
                  }}
                >
                  Interview Difficulty
                </h3>
                <div
                  style={{
                    display: 'inline-flex',
                    'align-items': 'center',
                    gap: '6px',
                    padding: '6px 14px',
                    'border-radius': '20px',
                    'font-size': '13px',
                    'font-weight': '600',
                    background: `${getInterviewDifficultyColor(props.company!.interviewDifficulty!)}18`,
                    color: getInterviewDifficultyColor(props.company!.interviewDifficulty!),
                    border: `1px solid ${getInterviewDifficultyColor(props.company!.interviewDifficulty!)}35`,
                  }}
                >
                  <ChartBar size={14} />
                  {getInterviewDifficultyLabel(props.company!.interviewDifficulty!)}
                </div>
              </div>
            </Show>

            {/* CEO Approval & Recommend to Friend */}
            <Show
              when={
                props.company!.ceoApproval !== undefined ||
                props.company!.recommendToFriend !== undefined
              }
            >
              <div style={{ 'margin-bottom': '24px' }}>
                <h3
                  style={{
                    'font-size': '13px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: theme().colors.textMuted,
                    margin: '0 0 14px 0',
                  }}
                >
                  Employee Sentiment
                </h3>
                <Show when={props.company!.ceoApproval !== undefined}>
                  <PercentageBar
                    value={props.company!.ceoApproval!}
                    label="CEO Approval"
                    icon={User}
                    color={props.company!.ceoApproval! >= 70 ? '#10B981' : '#F59E0B'}
                  />
                </Show>
                <Show when={props.company!.recommendToFriend !== undefined}>
                  <PercentageBar
                    value={props.company!.recommendToFriend!}
                    label="Recommend to Friend"
                    icon={ThumbsUp}
                    color={props.company!.recommendToFriend! >= 70 ? '#10B981' : '#F59E0B'}
                  />
                </Show>
              </div>
            </Show>

            {/* Featured Roles */}
            <Show when={props.company!.featuredRoles && props.company!.featuredRoles!.length > 0}>
              <div style={{ 'margin-bottom': '24px' }}>
                <h3
                  style={{
                    'font-size': '13px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: theme().colors.textMuted,
                    margin: '0 0 12px 0',
                  }}
                >
                  Featured Roles
                </h3>
                <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
                  <For each={props.company!.featuredRoles}>
                    {(role) => (
                      <span
                        style={{
                          'font-size': '12px',
                          padding: '6px 12px',
                          background: theme().colors.background,
                          border: `1px solid ${theme().colors.border}`,
                          'border-radius': '8px',
                          color: theme().colors.textMuted,
                        }}
                      >
                        {role}
                      </span>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            {/* Salary Ranges */}
            <Show when={props.company!.salaryRanges && props.company!.salaryRanges!.length > 0}>
              <div style={{ 'margin-bottom': '24px' }}>
                <h3
                  style={{
                    'font-size': '13px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: theme().colors.textMuted,
                    margin: '0 0 12px 0',
                  }}
                >
                  Salary Ranges
                </h3>
                <div
                  style={{
                    display: 'grid',
                    'grid-template-columns': 'repeat(auto-fill, minmax(200px, 1fr))',
                    gap: '10px',
                  }}
                >
                  <For each={props.company!.salaryRanges}>
                    {(range) => (
                      <div
                        style={{
                          background: theme().colors.background,
                          'border-radius': '10px',
                          padding: '12px 14px',
                          border: `1px solid ${theme().colors.border}`,
                          display: 'flex',
                          'flex-direction': 'column',
                          gap: '4px',
                        }}
                      >
                        <div
                          style={{
                            'font-size': '13px',
                            'font-weight': '600',
                            color: theme().colors.text,
                          }}
                        >
                          {range.role}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            'align-items': 'center',
                            gap: '4px',
                            'font-size': '13px',
                            color: theme().colors.primary,
                            'font-weight': '600',
                          }}
                        >
                          <CurrencyDollar size={14} />
                          {formatSalary(range)}
                        </div>
                        <div
                          style={{
                            'font-size': '11px',
                            color: theme().colors.textMuted,
                          }}
                        >
                          via {range.source}
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            {/* Benefits */}
            <Show when={props.company!.benefits && props.company!.benefits!.length > 0}>
              <div style={{ 'margin-bottom': '24px' }}>
                <h3
                  style={{
                    'font-size': '13px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: theme().colors.textMuted,
                    margin: '0 0 12px 0',
                  }}
                >
                  Benefits
                </h3>
                <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
                  <For each={props.company!.benefits}>
                    {(benefit) => (
                      <span
                        style={{
                          'font-size': '12px',
                          padding: '6px 12px',
                          background: `${theme().colors.primary}10`,
                          border: `1px solid ${theme().colors.primary}25`,
                          'border-radius': '8px',
                          color: theme().colors.primary,
                          'font-weight': '500',
                        }}
                      >
                        {benefit}
                      </span>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            {/* Tech Stack */}
            <Show when={props.company!.techStack && props.company!.techStack!.length > 0}>
              <div style={{ 'margin-bottom': '24px' }}>
                <h3
                  style={{
                    'font-size': '13px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: theme().colors.textMuted,
                    margin: '0 0 12px 0',
                  }}
                >
                  Tech Stack
                </h3>
                <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
                  <For each={props.company!.techStack}>
                    {(tech) => (
                      <span
                        style={{
                          'font-size': '12px',
                          padding: '6px 12px',
                          background: theme().colors.background,
                          border: `1px solid ${theme().colors.border}`,
                          'border-radius': '8px',
                          color: theme().colors.textMuted,
                          display: 'flex',
                          'align-items': 'center',
                          gap: '4px',
                        }}
                      >
                        <Wrench size={13} />
                        {tech}
                      </span>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            {/* Pros */}
            <Show when={props.company!.pros && props.company!.pros!.length > 0}>
              <div style={{ 'margin-bottom': '24px' }}>
                <h3
                  style={{
                    'font-size': '13px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: theme().colors.textMuted,
                    margin: '0 0 12px 0',
                  }}
                >
                  Pros
                </h3>
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                  <For each={props.company!.pros}>
                    {(pro) => (
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'flex-start',
                          gap: '8px',
                          'font-size': '13px',
                          color: theme().colors.text,
                          'line-height': '1.5',
                        }}
                      >
                        <Check size={16} color="#10B981" weight="bold" />
                        <span>{pro}</span>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            {/* Cons */}
            <Show when={props.company!.cons && props.company!.cons!.length > 0}>
              <div style={{ 'margin-bottom': '24px' }}>
                <h3
                  style={{
                    'font-size': '13px',
                    'font-weight': '600',
                    'text-transform': 'uppercase',
                    'letter-spacing': '0.05em',
                    color: theme().colors.textMuted,
                    margin: '0 0 12px 0',
                  }}
                >
                  Cons
                </h3>
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '8px' }}>
                  <For each={props.company!.cons}>
                    {(con) => (
                      <div
                        style={{
                          display: 'flex',
                          'align-items': 'flex-start',
                          gap: '8px',
                          'font-size': '13px',
                          color: theme().colors.text,
                          'line-height': '1.5',
                        }}
                      >
                        <Warning size={16} color="#F97316" weight="bold" />
                        <span>{con}</span>
                      </div>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            {/* Industry + Sub-industries */}
            <div style={{ 'margin-bottom': '20px' }}>
              <h3
                style={{
                  'font-size': '13px',
                  'font-weight': '600',
                  'text-transform': 'uppercase',
                  'letter-spacing': '0.05em',
                  color: theme().colors.textMuted,
                  margin: '0 0 10px 0',
                }}
              >
                Industry
              </h3>
              <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '8px' }}>
                <span
                  style={{
                    'font-size': '13px',
                    padding: '6px 12px',
                    background: `${theme().colors.primary}10`,
                    border: `1px solid ${theme().colors.primary}25`,
                    'border-radius': '8px',
                    color: theme().colors.primary,
                    'font-weight': '500',
                  }}
                >
                  {props.company!.industry}
                </span>
                <Show when={props.company!.subIndustries}>
                  <For each={props.company!.subIndustries}>
                    {(sub) => (
                      <span
                        style={{
                          'font-size': '13px',
                          padding: '6px 12px',
                          background: theme().colors.background,
                          border: `1px solid ${theme().colors.border}`,
                          'border-radius': '8px',
                          color: theme().colors.textMuted,
                        }}
                      >
                        {sub}
                      </span>
                    )}
                  </For>
                </Show>
              </div>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: '12px', 'margin-top': '8px' }}>
              <button
                onClick={handleCareersClick}
                style={{
                  flex: 2,
                  padding: '14px 20px',
                  background: theme().colors.primary,
                  border: 'none',
                  'border-radius': '10px',
                  color: '#FFFFFF',
                  'font-size': '14px',
                  'font-weight': '600',
                  cursor: 'pointer',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  gap: '8px',
                }}
              >
                <ArrowSquareOut size={16} weight="bold" />
                Visit Careers Site
              </button>
              <Show when={props.company!.glassdoorUrl}>
                <button
                  onClick={handleGlassdoorClick}
                  style={{
                    flex: 1,
                    padding: '14px 16px',
                    background: theme().colors.background,
                    border: `1px solid ${theme().colors.border}`,
                    'border-radius': '10px',
                    color: theme().colors.text,
                    'font-size': '14px',
                    'font-weight': '500',
                    cursor: 'pointer',
                    display: 'flex',
                    'align-items': 'center',
                    'justify-content': 'center',
                    gap: '6px',
                  }}
                >
                  <Link size={16} />
                  Glassdoor
                </button>
              </Show>
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes modal-backdrop-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes modal-slide-up {
          from { 
            opacity: 0;
            transform: translateY(20px) scale(0.97);
          }
          to { 
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </Show>
  );
};

export default CompanyDetailModal;
