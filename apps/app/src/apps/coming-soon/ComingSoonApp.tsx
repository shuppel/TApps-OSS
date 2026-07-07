interface ComingSoonAppProps {
  appId: string;
  name: string;
  description: string;
}

export default function ComingSoonApp(props: ComingSoonAppProps) {
  return (
    <div
      style={{
        'min-height': '100vh',
        background: 'linear-gradient(180deg, #0F0F1A 0%, #1A1A2E 50%, #16213E 100%)',
        'font-family': "'Geist', system-ui, sans-serif",
        color: 'white',
        display: 'flex',
        'flex-direction': 'column',
        'align-items': 'center',
        'justify-content': 'center',
        padding: '24px',
        'text-align': 'center',
      }}
    >
      <h1 style={{ margin: '0 0 16px 0', 'font-size': '32px', 'font-weight': 700 }}>
        {props.name}
      </h1>
      <p style={{ margin: '0 0 32px 0', 'font-size': '16px', color: 'rgba(255,255,255,0.6)', 'max-width': '400px' }}>
        {props.description}
      </p>
      <p style={{ 'font-size': '14px', color: 'rgba(255,255,255,0.4)' }}>Coming soon — open-source contributions welcome.</p>
    </div>
  );
}
