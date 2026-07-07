import { Component, For, JSX, createSignal, onCleanup, createEffect } from 'solid-js';
import { Outlet, Link, useNavigate, useLocation } from '@tanstack/solid-router';
import { Footer } from './components/Footer';

function appPath(subdomain: string): string {
  // subdomain is a full URL like https://tempo.ta-co.ai; derive the route path
  try {
    const hostParts = new URL(subdomain).hostname.split('.');
    const first = hostParts[0];
    return first === 'www' ? '/' : `/${first}`;
  } catch {
    return '/';
  }
}
import { PricingPage } from './pages/PricingPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { TermsPage } from './pages/TermsPage';
import { SupportPage } from './pages/SupportPage';
import { InvestorsPage } from './pages/InvestorsPage';
import { PartnersPage } from './pages/PartnersPage';

type Timeline = 'now' | 'next' | 'later';

interface AppInfo {
  id: string;
  name: string;
  description: string;
  color: string;
  timeline: Timeline;
  status: 'active' | 'alpha' | 'beta' | 'coming-soon';
  subdomain: string;
}

const apps: AppInfo[] = [
  {
    id: 'tempo',
    name: 'Tempo',
    description: 'A.D.H.D Task Master',
    color: '#5E6AD2',
    timeline: 'now',
    status: 'beta',
    subdomain: 'https://tempo.ta-co.ai',
  },
  {
    id: 'tenure',
    name: 'Tenure',
    description: 'Eternal Career Companion',
    color: '#9333EA',
    timeline: 'now',
    status: 'alpha',
    subdomain: 'https://tenure.ta-co.ai',
  },
  {
    id: 'braingate',
    name: 'Brain Gate',
    description: 'Distraction Blocking',
    color: '#D84727',
    timeline: 'now',
    status: 'alpha',
    subdomain: 'https://brain-gate.ta-co.ai',
  },
  {
    id: 'justincase',
    name: 'JustInCase',
    description: 'Small claims helper',
    color: '#64748B',
    timeline: 'next',
    status: 'coming-soon',
    subdomain: 'https://justincase.ta-co.ai',
  },
  {
    id: 'celander',
    name: 'Celander',
    description: 'Social scheduling',
    color: '#F59E0B',
    timeline: 'next',
    status: 'coming-soon',
    subdomain: 'https://celander.ta-co.ai',
  },
  {
    id: 'nurture',
    name: 'Nurture',
    description: 'Relationship Management',
    color: '#2D5A45',
    timeline: 'next',
    status: 'alpha',
    subdomain: 'https://nurture.ta-co.ai',
  },
  {
    id: 'echoprax',
    name: 'Echoprax',
    description: 'Portable Boutique Fitness',
    color: '#FF6B6B',
    timeline: 'next',
    status: 'alpha',
    subdomain: 'https://echoprax.ta-co.ai',
  },
  {
    id: 'manifest',
    name: 'Manifest',
    description: 'Picky matchmaking',
    color: '#000000',
    timeline: 'next',
    status: 'coming-soon',
    subdomain: 'https://manifest.ta-co.ai',
  },
  {
    id: 'lol',
    name: 'LoL',
    description: 'Gamified chores',
    color: '#2196F3',
    timeline: 'later',
    status: 'coming-soon',
    subdomain: 'https://lol.ta-co.ai',
  },
  {
    id: 'papertrail',
    name: 'Paper Trail',
    description: 'News changelog',
    color: '#FFE500',
    timeline: 'later',
    status: 'coming-soon',
    subdomain: 'https://papertrail.ta-co.ai',
  },
];

const timelineConfig: Record<Timeline, { label: string; description: string; color: string }> = {
  now: {
    label: 'Now',
    description: 'Alpha/Beta Testing',
    color: '#10B981',
  },
  next: {
    label: 'Next',
    description: 'Coming Soon',
    color: '#F59E0B',
  },
  later: {
    label: 'Later',
    description: 'Future Plans',
    color: '#8B5CF6',
  },
};

const TACoLogo: Component<{ size?: number }> = (props) => {
  const size = () => props.size || 120;
  return (
    <svg width={size()} height={size()} viewBox="0 0 512 512">
      <defs>
        <linearGradient id="tacoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" style={{ 'stop-color': '#FF6B6B', 'stop-opacity': 1 }} />
          <stop offset="50%" style={{ 'stop-color': '#FFE66D', 'stop-opacity': 1 }} />
          <stop offset="100%" style={{ 'stop-color': '#4ECDC4', 'stop-opacity': 1 }} />
        </linearGradient>
      </defs>
      <path
        fill="url(#tacoGradient)"
        d="M281.08,186.92c-2.49-3.58-2.78-9.02-3.34-12.78-.4-2.1-.71-4.04-.73-6.32.04-4.88.97-9.8-.27-14.61-.38-2.47-.9-3.84-3.51-4.22-23.13-2.51-46.07-.01-69.24.63-2.13-.12-4.21-.55-6.35-.43-2.84.09-4.2,2.08-4.02,4.91-.05,4.75.98,9.26,1.75,13.97.42,4.9,1.04,10.12.49,14.99-.38,5.57,1.25,11.46.8,16.97-.52,5.46.25,11.06-.16,16.51-.24,3.6-.68,7.23-.16,10.95.27,1.68-.15,3.62.03,5.14,1.17,2.37,4.32,1.93,6.82,2.17,2.37.07,6.55.16,8.98.22,12.23.66,26.28.02,38.37.06,11.01.54,20.73.16,31.72.45,4.5.03,12.36-3.32,9.89,4.64-.74,2.25-2.95,3.62-4.83,4.98-3.55,2.46-7.39,5.56-10.7,8.23-6.89,5.02-13.67,9.47-20.35,14.75-4.97,3.71-9.59,6.52-13.89,10.75-5.18,4.13-9.56,9.49-14.14,14.39-1.71,1.74-3,2.37-4.68,3.93-2.23,2.11-4.34,4.5-6.68,6.46-5.78,5.44-12.34,9.93-18.3,15.19-7.16,5.53-5.59-5.85-6.09-9.89-.49-5.72-1.14-11.08-1.4-16.87-.14-12.73.64-25.55,1.61-38.19.35-3.95-.45-7.95-.91-11.89-.24-1.77.14-3.46-1.45-3.99-7.59-.76-15.85-.95-23.66-.5-10.93.5-28.36-.42-40.41,1.3-5.77,1.03-11.78-.2-17.65.62-5.24.56-10.33-1.97-4.82-7,1.92-1.91,5.07-2.81,7.10-4.76,10.5-12,21.17-23.83,31.51-35.96,5.84-7.21,13.29-13.01,20.17-19.38,4.81-5.13,9.87-10.19,14.76-15.10,1.92-1.65,3.91-3.07,5.48-4.78,1.78-1.86,3.61-4.31,4.43-6.87.54-1.6,1.25-3.25,2.28-4.58,10.65-11.33,21.83-22.46,31.78-34.37,10.87-10.87,22-21.64,32.81-32.56,5.04-5.08,8.84-10.55,13.92-15.56,3.42-2.77,5.59-7.78,9.68-9.44,5.5-.75,3.59,6.83,3.78,10.18-.43,12.27-.44,24.9-2.75,37.03l-.37,6.69c.03,10,1.77,20.59,2.8,30.49.64,2.86.16,5.83.48,8.73.41,2.05,2.41,2.75,4.38,2.91,11.06-.57,21.58,1.57,32.64,1.81,7.67-.11,16.11-.21,23.94-.46,4.94-.47,9.37-1.4,14.36-2.11,2.64-.35,7.09-1.59,7.81,1.91.76,5.45.23,10.4,0,16.03-.26,3.66.69,6.98.67,10.59-.02,3.58-.04,6.8-.44,10.36-1.78,13.18-2.69,26.41-1.64,39.79.38,5.57,4.47,11.28-4.61,9.99-4.55-.3-8.22-.73-12.39-.48-5.55.2-11.4,1.63-17.07,1.27-3.96-.23-9.41.42-13.77.15-4.94-.37-10.62-.44-15.38-.34-6.94-.87-14.35-1.13-21.16-1.18-2.42-.82-.34-4.3.59-5.79,1.78-2.64,2.2-4.58,1.96-7.4-.06-2.78.08-5.65.11-8.4"
      />
      <path
        fill="url(#tacoGradient)"
        d="M331.48,449.84c-13.69.21-27.51,2.18-41.32,1.21-4.64-.25-9.85.73-14.19-1.23-3.04-1.59-4.57-4.73-6.88-7.26-7.94-7.85-14.8-16.88-22.56-24.95-7.81-7.44-14.47-15.98-21.75-23.85-9.81-10.08-19.99-19.82-29.98-29.55-8.56-8.43,4.67-8.54,10.47-8.18,6.3.14,12.39-.38,18.65-.15,3.72.05,7.54.39,11.23-.12,7.32-.93,10.38-8.65,15.22-13.26,6.2-6.61,13.17-13.10,19.62-19.49,3.65-3.73,12.84-14.15,15.32-4.17.96,45.85-11.81,34.08,36.97,36.39,10.42-.02,20.84-.12,31.22.86,7.47.29,13.46,1.4,13.4,10.36.92,8.92,1.74,18.14,2.31,27.18,1.02,9.68,2.54,19.16,2.02,28.77-.17,4.69-.74,9.4-.64,14.09.53,7.78,1.06,12.15-8.35,11.44-4.74-.21-9.47.86-14.22,1.27-5.43.41-10.92.22-16.25.63h-.28ZM258.31,356.18c6.35-.36,14.03,1.04,19.72-2.47,2.15-1.76,2.28-5.29,2.6-8.45.57-5.34.69-10.75,1.07-16.03.42-5.79-1.61-7.67-6-3.12-8.27,7.63-16.78,15.16-24.6,23.27-8.11,8.58-.14,6.78,6.93,6.8h.28ZM294.56,420.76c5.1-5.55,10.94-10.69,15.89-16.48,7.3-8.32,15.78-15.82,23.68-23.50,6.26-5.7,13.74-10.04,20.08-15.64,1.03-.84,2.48-2.55,1.54-3.38-1.4-1.33-4.65-1.30-6.68-1.45-8.76-.59-17.77-.63-26.73-.56-10.74-.51-21.82-.36-32.57-.29-5.19-.23-8.1,2.02-8.23,7.38-.62,9.05-.75,17.75-.92,26.85-.01,9.69.79,19.41.59,29.09,0,2.85-.78,6.55-.05,9.31.92,2.11,3.04-.78,3.96-1.63,2.95-3.32,6.29-6.32,9.25-9.49l.20-.21ZM245.4,408.87c3.4,3.47,6.94,7.11,10.24,10.73,6.1,6.47,11.41,14.08,18.4,19.52,3.71,2.04,2.92-4.68,3.35-6.88.3-4.03.62-8.11.76-12.15.19-7.13-.63-14.43-.46-21.68.41-8.5-.26-16.97.39-25.47.06-4.32,2.4-12.54-4.07-12.75-11.94.25-24.04-.07-35.92,1.04-9.09-.46-19.06-.66-28.04-.02-2.08.25-5.42-.09-6.84,1.26-.35.47-.17,1.16.45,2.03,2.19,2.7,4.88,5.22,7.30,7.78,6.66,6.63,14.46,14.01,20.95,21.15,4.65,4.82,8.65,10.46,13.30,15.22l.19.19ZM325.02,444.35c12.32-.14,24.52.21,36.41-2.75,3.06-1.14,3.65-4.36,3.78-7.33.33-7.14.93-14.38.42-21.56-.11-4-.94-7.97-1.49-11.86-.31-4.39-.48-8.98-1.09-13.41-.51-5.31-.54-10.13-1.34-15.17-.57-4.19-2.56-5.94-6.18-3.01-4.75,3.91-10.02,7.12-14.92,10.82-3.39,2.92-6.55,6.33-9.98,9.27-6.67,5.98-11.84,12.80"
      />
      <path
        fill="url(#tacoGradient)"
        d="M204.95,353.96c-10.93-3.6-10.3-15.43-3.77-23.03,8.59-10.56,18.41-20.09,28.31-29.42,12.53-11.93,24.27-24.61,38.04-35.16,6.87-5.99,14.74-19.27,25.18-12.39,12.52,8.75,3.86,22.67-3.77,31.72-4.35,5.48-9.27,10.72-14.08,15.90-6.25,6.89-13.15,12.14-19.61,18.12-7.11,6.86-13.85,14.24-20.93,21.12-7.53,7.33-17.9,16.36-29.11,13.20l-.25-.07ZM210.49,349.13c13.21-.96,31.36-24.75,41.34-33.93,8.87-7.84,17.91-15.82,25.69-25.02,5.11-6.46,22.85-23.39,13.70-31.07-4.51-2.54-9.65,2.56-12.95,5.53-3.31,3.05-6.84,5.69-10.39,8.34-9.34,6.67-16.98,15.18-25.18,23.15-5.01,4.80-10.34,9.61-15.23,14.59-7.81,8.13-16.19,16.06-22.72,25.48-3.89,5.76-2.30,12.94,5.51,12.93h.24Z"
      />
      <path
        fill="url(#tacoGradient)"
        d="M246.6,232.55c-26.61,6.76-49.96-17.81-46.66-44.07,4.37-38.58,54.95-51.23,72.93-15.01,11.11,22.28-1.39,52.99-26.02,59.01l-.26.07ZM242.03,227.66c18.21-2.11,31.41-21.94,28.76-39.88-6.08-40.34-59.27-38.39-65.01,1.05-3.04,20.76,14.55,41.84,35.99,38.86l.27-.04Z"
      />
    </svg>
  );
};

const AppCard: Component<{ app: AppInfo }> = (props) => {
  return (
    <Link
      to={appPath(props.app.subdomain)}
      style={{
        display: 'flex',
        'align-items': 'center',
        gap: '12px',
        padding: '10px 14px',
        background: 'transparent',
        border: 'none',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        'border-radius': '8px',
        width: '100%',
        'text-align': 'left',
        'text-decoration': 'none',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
        e.currentTarget.style.transform = 'translateX(4px)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.transform = 'translateX(0)';
      }}
    >
      <span
        style={{
          color: props.app.color,
          'font-size': '18px',
          'font-weight': '300',
          opacity: 0.6,
        }}
      >
        [
      </span>
      <div
        style={{
          width: '28px',
          height: '28px',
          'border-radius': '6px',
          background: props.app.color,
          display: 'flex',
          'align-items': 'center',
          'justify-content': 'center',
          'flex-shrink': 0,
          border: '1px solid rgba(255,255,255,0.15)',
          'box-shadow': `0 0 12px ${props.app.color}40, inset 0 1px 0 rgba(255,255,255,0.1)`,
        }}
      >
        <span
          style={{
            color: 'white',
            'font-size': '12px',
            'font-weight': '600',
            'text-shadow': '0 0 2px rgba(0,0,0,0.8), 0 0 4px rgba(0,0,0,0.5), 1px 1px 0 rgba(0,0,0,0.3)',
          }}
        >
          {props.app.name[0]}
        </span>
      </div>
      <div style={{ flex: 1, 'min-width': 0 }}>
        <div style={{ 'font-size': '14px', 'font-weight': '600', color: 'white' }}>
          {props.app.name}
        </div>
        <div style={{ 'font-size': '11px', color: 'rgba(255,255,255,0.4)' }}>
          {props.app.description}
        </div>
      </div>
      <span
        style={{
          color: props.app.color,
          'font-size': '18px',
          'font-weight': '300',
          opacity: 0.6,
        }}
      >
        ]
      </span>
    </Link>
  );
};

export const LandingPage: Component = () => {
  const [isMobile, setIsMobile] = createSignal(window.innerWidth <= 768);

  createEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    onCleanup(() => window.removeEventListener('resize', handleResize));
  });

  return (
    <div
      style={{
        'min-height': '100vh',
        background: 'linear-gradient(180deg, #0F0F1A 0%, #1A1A2E 50%, #16213E 100%)',
        'font-family': "'Geist', system-ui, sans-serif",
        color: 'white',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* Decorative gradient orbs */}
      <div
        style={{
          position: 'absolute',
          top: '-100px',
          left: '10%',
          width: '400px',
          height: '400px',
          background: 'radial-gradient(circle, rgba(255,107,107,0.15) 0%, transparent 70%)',
          'border-radius': '50%',
          filter: 'blur(40px)',
          'pointer-events': 'none',
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: '0',
          right: '15%',
          width: '300px',
          height: '300px',
          background: 'radial-gradient(circle, rgba(78,205,196,0.12) 0%, transparent 70%)',
          'border-radius': '50%',
          filter: 'blur(40px)',
          'pointer-events': 'none',
        }}
      />

      {/* Hero Section */}
      <header
        style={{
          'text-align': 'center',
          padding: isMobile() ? '60px 20px 40px' : '80px 24px 50px',
          position: 'relative',
          'z-index': 1,
        }}
      >
        <div style={{ margin: '0 auto 20px' }}>
          <TACoLogo size={isMobile() ? 80 : 120} />
        </div>

        <h1
          style={{
            'text-transform': 'uppercase',
            margin: '0 0 10px 0',
            'font-size': 'clamp(24px, 4vw, 36px)',
            'font-weight': '400',
            'letter-spacing': '1px',
            'font-family': "'Geist', system-ui, sans-serif",
            color: 'rgba(255,255,255,0.7)',
          }}
        >
          Thoughtful App Co.
        </h1>

        <h2
          style={{
            margin: '0 0 20px 0',
            'font-size': isMobile() ? '24px' : 'clamp(28px, 4vw, 48px)',
            'font-weight': '700',
            'line-height': '1.1',
            'letter-spacing': '-1px',
            background: 'linear-gradient(135deg, #FF6B6B, #FFE66D, #4ECDC4)',
            '-webkit-background-clip': 'text',
            '-webkit-text-fill-color': 'transparent',
            'background-clip': 'text',
          }}
        >
          Enable, Don't Enslave
        </h2>

        <p
          style={{
            margin: '0 auto 8px',
            'max-width': '600px',
            'font-size': isMobile() ? '14px' : '16px',
            'line-height': '1.6',
            color: 'rgba(255,255,255,0.6)',
            padding: isMobile() ? '0 8px' : '0',
          }}
        >
          A marketplace of applications respecting your time, attention, and autonomy.
        </p>
        <p
          style={{
            margin: '0 auto',
            'font-size': isMobile() ? '11px' : '13px',
            color: 'rgba(255,255,255,0.4)',
          }}
        >
          {isMobile()
            ? 'Human-First • Local-First • Open'
            : 'Human-First • Local-First • Design-First • Open Contribution'}
        </p>
      </header>

      {/* App Marketplace */}
      <section
        style={{
          padding: isMobile() ? '16px 16px 60px' : '20px 24px 80px',
          'max-width': '1000px',
          margin: '0 auto',
          position: 'relative',
          'z-index': 1,
        }}
      >
        <div
          style={{
            display: 'grid',
            'grid-template-columns': isMobile() ? '1fr' : 'repeat(3, 1fr)',
            gap: isMobile() ? '16px' : '24px',
          }}
        >
          <For each={(['now', 'next', 'later'] as Timeline[])}>
            {(quadrant) => {
              const quadrantApps = apps.filter((a) => a.timeline === quadrant);
              const config = timelineConfig[quadrant];

              return (
                <div
                  style={{
                    background: 'rgba(255,255,255,0.02)',
                    border: '1px solid rgba(255,255,255,0.06)',
                    'border-radius': isMobile() ? '12px' : '16px',
                    padding: isMobile() ? '16px' : '20px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      'align-items': 'center',
                      gap: '8px',
                      'margin-bottom': isMobile() ? '12px' : '16px',
                      'padding-bottom': isMobile() ? '10px' : '12px',
                      'border-bottom': '1px solid rgba(255,255,255,0.06)',
                    }}
                  >
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        'border-radius': '50%',
                        background: config.color,
                        'box-shadow': `0 0 8px ${config.color}`,
                        'flex-shrink': 0,
                      }}
                    />
                    <span
                      style={{
                        'font-size': isMobile() ? '13px' : '14px',
                        'font-weight': '600',
                        color: 'white',
                      }}
                    >
                      {config.label}
                    </span>
                    <span
                      style={{
                        'font-size': isMobile() ? '10px' : '11px',
                        color: 'rgba(255,255,255,0.4)',
                        'margin-left': 'auto',
                        'text-align': 'right',
                      }}
                    >
                      {config.description}
                    </span>
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      'flex-direction': 'column',
                      gap: isMobile() ? '2px' : '4px',
                    }}
                  >
                    <For each={quadrantApps}>
                      {(app) => <AppCard app={app} />}
                    </For>
                  </div>
                </div>
              );
            }}
          </For>
        </div>
      </section>

      <Footer apps={apps} />
    </div>
  );
};

const PageLayout: Component<{ children: JSX.Element; title: string }> = (props) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobile, setIsMobile] = createSignal(window.innerWidth <= 768);

  createEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    onCleanup(() => window.removeEventListener('resize', handleResize));
  });

  return (
    <div
      style={{
        'min-height': '100vh',
        background: 'linear-gradient(180deg, #0F0F1A 0%, #1A1A2E 50%, #16213E 100%)',
        'font-family': "'Geist', system-ui, sans-serif",
        color: 'white',
      }}
    >
      {/* Simple header nav */}
      <nav
        style={{
          padding: isMobile() ? '12px 16px' : '16px 24px',
          display: 'flex',
          'align-items': 'center',
          gap: '16px',
          'border-bottom': '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <Link to="/"
          style={{
            display: 'flex',
            'align-items': 'center',
            gap: '8px',
            'text-decoration': 'none',
            color: 'white',
          }}
        >
          <div
            style={{
              width: '28px',
              height: '28px',
              'border-radius': '6px',
              background: 'linear-gradient(135deg, #FF6B6B 0%, #FFE66D 50%, #4ECDC4 100%)',
            }}
          />
          <span style={{ 'font-weight': '600', 'font-size': '14px' }}>TACo</span>
        </Link>
        <div style={{ 'margin-left': 'auto', display: 'flex', gap: '16px' }}>
          <Link to="/"
            style={{
              'font-size': '13px',
              color: location().pathname === '/' ? 'white' : 'rgba(255,255,255,0.5)',
              'text-decoration': 'none',
              transition: 'color 0.2s ease',
            }}
          >
            Home
          </Link>
          <Link to="/pricing"
            style={{
              'font-size': '13px',
              color: location().pathname === '/pricing' ? 'white' : 'rgba(255,255,255,0.5)',
              'text-decoration': 'none',
              transition: 'color 0.2s ease',
            }}
          >
            Pricing
          </Link>
        </div>
      </nav>

      <main
        style={{
          padding: isMobile() ? '24px 16px' : '40px 24px',
          'max-width': '800px',
          margin: '0 auto',
        }}
      >
        <h1
          style={{
            margin: '0 0 24px 0',
            'font-size': isMobile() ? '24px' : '32px',
            'font-weight': '700',
            color: 'white',
          }}
        >
          {props.title}
        </h1>
        {props.children}
      </main>

      <Footer apps={apps} compact />
    </div>
  );
};

export const App: Component = () => {
    return (
      <Outlet />
    );
  };
