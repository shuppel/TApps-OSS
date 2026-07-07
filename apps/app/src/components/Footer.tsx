import { Component, For, Show } from 'solid-js';
import { Link } from '@tanstack/solid-router';

interface AppInfo {
  id: string;
  name: string;
  description?: string;
  color: string;
}

interface FooterProps {
  apps: AppInfo[];
  compact?: boolean;
}

const ExternalLinkIcon: Component<{ size?: number }> = (props) => {
  const size = () => props.size ?? 12;
  return (
    <svg
      width={size()}
      height={size()}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      style={{ 'margin-left': '4px', opacity: 0.5 }}
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
};

export const Footer: Component<FooterProps> = (props) => {
  const isMobile = () => window.innerWidth <= 768;

  return (
    <footer
      style={{
        padding: isMobile() ? '32px 16px 24px' : '48px 24px 32px',
        background: 'rgba(0,0,0,0.3)',
        'border-top': '1px solid rgba(255,255,255,0.08)',
      }}
    >
      <div
        style={{
          'max-width': '1200px',
          margin: '0 auto',
        }}
      >
        <div
          style={{
            display: 'grid',
            'grid-template-columns': isMobile() ? '1fr' : 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: isMobile() ? '24px' : '40px',
            'margin-bottom': isMobile() ? '24px' : '40px',
          }}
        >
          {/* Brand Column */}
          <div>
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
                  width: '32px',
                  height: '32px',
                  'border-radius': '8px',
                  background: 'linear-gradient(135deg, #FF6B6B 0%, #FFE66D 50%, #4ECDC4 100%)',
                }}
              />
              <span
                style={{
                  'font-size': '16px',
                  'font-weight': '600',
                  color: 'white',
                }}
              >
                Thoughtful App Co.
              </span>
            </div>
            <p
              style={{
                margin: '0 0 16px 0',
                'font-size': '13px',
                'line-height': '1.5',
                color: 'rgba(255,255,255,0.5)',
                'max-width': '280px',
              }}
            >
              Building technology that enables, not enslaves. An open contribution venture studio.
            </p>

            {/* Social Links */}
            <div style={{ display: 'flex', gap: '10px' }}>
              <a
                href="https://github.com/Thoughtful-App-Co"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="GitHub"
                style={{
                  width: '32px',
                  height: '32px',
                  'border-radius': '8px',
                  background: 'rgba(255,255,255,0.08)',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  color: 'rgba(255,255,255,0.6)',
                  transition: 'all 0.2s ease',
                  'text-decoration': 'none',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.15)';
                  e.currentTarget.style.color = 'white';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
                  e.currentTarget.style.color = 'rgba(255,255,255,0.6)';
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                </svg>
              </a>
              <a
                href="https://discord.gg"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Discord"
                style={{
                  width: '32px',
                  height: '32px',
                  'border-radius': '8px',
                  background: 'rgba(255,255,255,0.08)',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  color: 'rgba(255,255,255,0.6)',
                  transition: 'all 0.2s ease',
                  'text-decoration': 'none',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.15)';
                  e.currentTarget.style.color = 'white';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
                  e.currentTarget.style.color = 'rgba(255,255,255,0.6)';
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0a12.64 12.64 0 0 0-.617-1.25a.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057a19.9 19.9 0 0 0 5.993 3.03a.078.078 0 0 0 .084-.028a14.09 14.09 0 0 0 1.226-1.994a.076.076 0 0 0-.041-.106a13.107 13.107 0 0 1-1.872-.892a.077.077 0 0 1-.008-.128a10.2 10.2 0 0 0 .372-.292a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127a12.299 12.299 0 0 1-1.873.892a.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028a19.839 19.839 0 0 0 6.002-3.03a.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.956-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419c0-1.333.955-2.419 2.157-2.419c1.21 0 2.176 1.096 2.157 2.42c0 1.333-.946 2.418-2.157 2.418z" />
                </svg>
              </a>
              <a
                href="https://bsky.app"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Bluesky"
                style={{
                  width: '32px',
                  height: '32px',
                  'border-radius': '8px',
                  background: 'rgba(255,255,255,0.08)',
                  display: 'flex',
                  'align-items': 'center',
                  'justify-content': 'center',
                  color: 'rgba(255,255,255,0.6)',
                  transition: 'all 0.2s ease',
                  'text-decoration': 'none',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.15)';
                  e.currentTarget.style.color = 'white';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
                  e.currentTarget.style.color = 'rgba(255,255,255,0.6)';
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Apps Column */}
          <div>
            <h4
              style={{
                margin: '0 0 12px 0',
                'font-size': '11px',
                'font-weight': '600',
                'letter-spacing': '1px',
                'text-transform': 'uppercase',
                color: 'rgba(255,255,255,0.4)',
              }}
            >
              Apps
            </h4>
            <ul
              style={{
                margin: 0,
                padding: 0,
                'list-style': 'none',
                display: 'flex',
                'flex-direction': 'column',
                gap: '8px',
              }}
            >
              <For each={props.apps}>
                {(app) => {
                  const url = `https://${app.id === 'braingate' ? 'brain-gate' : app.id}.ta-co.ai`;
                  return (
                    <li>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          'font-size': '13px',
                          color: 'rgba(255,255,255,0.6)',
                          'text-decoration': 'none',
                          transition: 'color 0.2s ease',
                          display: 'inline-flex',
                          'align-items': 'center',
                          gap: '8px',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = 'white';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = 'rgba(255,255,255,0.6)';
                        }}
                      >
                        <span
                          style={{
                            width: '6px',
                            height: '6px',
                            'border-radius': '50%',
                            background: app.color,
                          }}
                        />
                        {app.name}
                        <Show when={app.description}>
                          <span
                            style={{
                              'font-size': '11px',
                              color: 'rgba(255,255,255,0.3)',
                            }}
                          >
                            — {app.description}
                          </span>
                        </Show>
                        <ExternalLinkIcon />
                      </a>
                    </li>
                  );
                }}
              </For>
            </ul>
          </div>

          {/* Resources Column */}
          <div>
            <h4
              style={{
                margin: '0 0 12px 0',
                'font-size': '11px',
                'font-weight': '600',
                'letter-spacing': '1px',
                'text-transform': 'uppercase',
                color: 'rgba(255,255,255,0.4)',
              }}
            >
              Resources
            </h4>
            <ul
              style={{
                margin: 0,
                padding: 0,
                'list-style': 'none',
                display: 'flex',
                'flex-direction': 'column',
                gap: '8px',
              }}
            >
              <li>
                <a
                  href="https://github.com/Thoughtful-App-Co/TACo"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    'font-size': '13px',
                    color: 'rgba(255,255,255,0.6)',
                    'text-decoration': 'none',
                    transition: 'color 0.2s ease',
                    display: 'inline-flex',
                    'align-items': 'center',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'white')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
                >
                  Source Code
                  <ExternalLinkIcon />
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/Thoughtful-App-Co/TACo/issues"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    'font-size': '13px',
                    color: 'rgba(255,255,255,0.6)',
                    'text-decoration': 'none',
                    transition: 'color 0.2s ease',
                    display: 'inline-flex',
                    'align-items': 'center',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'white')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
                >
                  Report an Issue
                  <ExternalLinkIcon />
                </a>
              </li>
              <li>
                <Link to="/investors"
                  style={{
                    'font-size': '13px',
                    color: 'rgba(255,255,255,0.6)',
                    'text-decoration': 'none',
                    transition: 'color 0.2s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'white')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
                >
                  Investors
                </Link>
              </li>
              <li>
                <Link to="/partners"
                  style={{
                    'font-size': '13px',
                    color: 'rgba(255,255,255,0.6)',
                    'text-decoration': 'none',
                    transition: 'color 0.2s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'white')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
                >
                  Partners
                </Link>
              </li>
              <li>
                <Link to="/support"
                  style={{
                    'font-size': '13px',
                    color: 'rgba(255,255,255,0.6)',
                    'text-decoration': 'none',
                    transition: 'color 0.2s ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.color = 'white')}
                  onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
                >
                  Support
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div
          style={{
            'padding-top': isMobile() ? '16px' : '20px',
            'border-top': '1px solid rgba(255,255,255,0.08)',
            display: 'flex',
            'flex-direction': isMobile() ? 'column' : 'row',
            'justify-content': isMobile() ? 'center' : 'space-between',
            'align-items': 'center',
            'flex-wrap': 'wrap',
            gap: isMobile() ? '10px' : '12px',
            'text-align': isMobile() ? 'center' : 'left',
          }}
        >
          <p
            style={{
              margin: 0,
              'font-size': isMobile() ? '11px' : '12px',
              color: 'rgba(255,255,255,0.3)',
            }}
          >
            &copy; {new Date().getFullYear()} Thoughtful App Co.
            {isMobile() ? '' : ' Technology for Human Good.'}
          </p>
          <div
            style={{
              display: 'flex',
              gap: isMobile() ? '14px' : '20px',
            }}
          >
            <Link to="/pricing"
              style={{
                'font-size': '12px',
                color: 'rgba(255,255,255,0.3)',
                'text-decoration': 'none',
                transition: 'color 0.2s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.3)')}
            >
              Pricing
            </Link>
            <Link to="/privacy"
              style={{
                'font-size': '12px',
                color: 'rgba(255,255,255,0.3)',
                'text-decoration': 'none',
                transition: 'color 0.2s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.3)')}
            >
              Privacy
            </Link>
            <Link to="/terms"
              style={{
                'font-size': '12px',
                color: 'rgba(255,255,255,0.3)',
                'text-decoration': 'none',
                transition: 'color 0.2s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.6)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'rgba(255,255,255,0.3)')}
            >
              Terms
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
