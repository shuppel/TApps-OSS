import { Component, createSignal, createEffect, onCleanup } from 'solid-js';

export const PartnersPage: Component = () => {
  const [isMobile, setIsMobile] = createSignal(window.innerWidth <= 768);

  createEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    onCleanup(() => window.removeEventListener('resize', handleResize));
  });

  return (
    <div>
      <p
        style={{
          margin: '0 0 24px 0',
          'font-size': isMobile() ? '14px' : '16px',
          'line-height': '1.6',
          color: 'rgba(255,255,255,0.6)',
        }}
      >
        We're grateful for the support of partners helping us build thoughtful, human-first
        technology.
      </p>

      {/* Partners Grid */}
      <div
        style={{
          display: 'grid',
          'grid-template-columns': isMobile() ? '1fr' : 'repeat(2, minmax(0, 1fr))',
          gap: isMobile() ? '12px' : '16px',
        }}
      >
        {/* ElevenLabs */}
        <a
          href="https://elevenlabs.io/startup-grants"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            'border-radius': '12px',
            padding: '16px',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'text-decoration': 'none',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
          }}
        >
          <img
            src="https://eleven-public-cdn.elevenlabs.io/payloadcms/cy7rxce8uki-IIElevenLabsGrants%201.webp"
            alt="ElevenLabs"
            style={{
              width: '250px',
              'max-width': '100%',
              height: 'auto',
              display: 'block',
            }}
          />
        </a>

        {/* Cloudflare */}
        <a
          href="https://www.cloudflare.com"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
            'border-radius': '12px',
            padding: '16px',
            display: 'flex',
            'align-items': 'center',
            'justify-content': 'center',
            'text-decoration': 'none',
            gap: '12px',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.06)';
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
          }}
        >
          <img
            src="https://cdn.simpleicons.org/cloudflare/F38020"
            alt="Cloudflare"
            style={{ width: '40px', height: '40px', display: 'block' }}
          />
          <span
            style={{
              color: 'white',
              'font-size': isMobile() ? '15px' : '16px',
              'font-weight': '600',
            }}
          >
            Cloudflare
          </span>
        </a>
      </div>

      {/* Become a Partner CTA */}
      <div
        style={{
          'margin-top': '32px',
          padding: isMobile() ? '20px' : '24px',
          background: 'rgba(255,255,255,0.02)',
          border: '1px solid rgba(255,255,255,0.06)',
          'border-radius': '12px',
          'text-align': 'center',
        }}
      >
        <h3
          style={{
            margin: '0 0 8px 0',
            'font-size': isMobile() ? '16px' : '18px',
            'font-weight': '600',
            color: 'white',
          }}
        >
          Become a Partner
        </h3>
        <p
          style={{
            margin: '0 0 16px 0',
            'font-size': isMobile() ? '13px' : '14px',
            'line-height': '1.5',
            color: 'rgba(255,255,255,0.5)',
          }}
        >
          Interested in partnering with Thoughtful App Co? We're always looking for
          organizations that share our vision of human-first technology.
        </p>
        <a
          href="mailto:partnerships@thoughtfulapp.co"
          style={{
            display: 'inline-flex',
            'align-items': 'center',
            gap: '8px',
            padding: '10px 20px',
            background: 'rgba(255,255,255,0.08)',
            border: '1px solid rgba(255,255,255,0.15)',
            'border-radius': '8px',
            color: 'white',
            'font-size': '14px',
            'font-weight': '500',
            'text-decoration': 'none',
            transition: 'all 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.12)';
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.25)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255,255,255,0.08)';
            e.currentTarget.style.borderColor = 'rgba(255,255,255,0.15)';
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
            <polyline points="22,6 12,13 2,6" />
          </svg>
          Contact Us
        </a>
      </div>
    </div>
  );
};
