import { Component } from 'solid-js';

export const TermsPage: Component = () => {
  return (
    <div>
      <p style={{ 'font-size': '15px', 'line-height': '1.7', color: 'rgba(255,255,255,0.6)', margin: '0 0 24px 0' }}>
        By using Thoughtful App Co. applications, you agree to the following terms.
      </p>

      <h2 style={{ 'font-size': '18px', color: 'white', margin: '24px 0 12px 0' }}>Usage</h2>
      <p style={{ 'font-size': '14px', 'line-height': '1.6', color: 'rgba(255,255,255,0.5)', margin: '0 0 16px 0' }}>
        Our applications are provided as-is for personal and professional productivity. You may not
        use them for unlawful purposes or attempt to reverse-engineer our software.
      </p>

      <h2 style={{ 'font-size': '18px', color: 'white', margin: '24px 0 12px 0' }}>Open Source</h2>
      <p style={{ 'font-size': '14px', 'line-height': '1.6', color: 'rgba(255,255,255,0.5)', margin: '0 0 16px 0' }}>
        Many of our components are open source and available under permissive licenses. See our GitHub
        repository for licensing details per project.
      </p>

      <h2 style={{ 'font-size': '18px', color: 'white', margin: '24px 0 12px 0' }}>Liability</h2>
      <p style={{ 'font-size': '14px', 'line-height': '1.6', color: 'rgba(255,255,255,0.5)', margin: 0 }}>
        Thoughtful App Co. is not liable for data loss. Because our apps are local-first, you are
        responsible for your own backups. We provide export tools to make this easy.
      </p>
    </div>
  );
};
