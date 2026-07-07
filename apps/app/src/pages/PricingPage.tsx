import { Component } from 'solid-js';

export const PricingPage: Component = () => {
  return (
    <div>
      <p style={{ 'font-size': '15px', 'line-height': '1.7', color: 'rgba(255,255,255,0.6)', margin: '0 0 24px 0' }}>
        Thoughtful App Co. is committed to accessible, fair pricing. Every app in our marketplace
        respects your wallet as much as your attention.
      </p>

      <div
        style={{
          display: 'grid',
          'grid-template-columns': window.innerWidth <= 768 ? '1fr' : 'repeat(3, 1fr)',
          gap: '16px',
          'margin-bottom': '32px',
        }}
      >
        <div
          style={{
            padding: '24px',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.06)',
            'border-radius': '12px',
          }}
        >
          <h3 style={{ margin: '0 0 8px 0', 'font-size': '18px', color: 'white' }}>Free</h3>
          <p style={{ margin: 0, 'font-size': '13px', color: 'rgba(255,255,255,0.5)', 'line-height': '1.5' }}>
            Core features for every app, forever free. No ads, no data mining.
          </p>
        </div>
        <div
          style={{
            padding: '24px',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.06)',
            'border-radius': '12px',
          }}
        >
          <h3 style={{ margin: '0 0 8px 0', 'font-size': '18px', color: 'white' }}>Supporter</h3>
          <p style={{ margin: 0, 'font-size': '13px', color: 'rgba(255,255,255,0.5)', 'line-height': '1.5' }}>
            Pay what you want. Unlock advanced features and support development.
          </p>
        </div>
        <div
          style={{
            padding: '24px',
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.06)',
            'border-radius': '12px',
          }}
        >
          <h3 style={{ margin: '0 0 8px 0', 'font-size': '18px', color: 'white' }}>Enterprise</h3>
          <p style={{ margin: 0, 'font-size': '13px', color: 'rgba(255,255,255,0.5)', 'line-height': '1.5' }}>
            Custom deployments, priority support, and SLA guarantees.
          </p>
        </div>
      </div>

      <p style={{ 'font-size': '13px', color: 'rgba(255,255,255,0.4)', 'line-height': '1.6' }}>
        Detailed pricing for each app is available on its respective page. We do not use dark patterns,
        forced annual billing, or artificial feature gating. If you need assistance, please reach out
        via our Support page.
      </p>
    </div>
  );
};
