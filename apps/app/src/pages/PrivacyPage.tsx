import { Component } from 'solid-js';

export const PrivacyPage: Component = () => {
  return (
    <div>
      <p style={{ 'font-size': '15px', 'line-height': '1.7', color: 'rgba(255,255,255,0.6)', margin: '0 0 24px 0' }}>
        Thoughtful App Co. builds local-first software. Your data lives on your device, not our servers.
      </p>

      <h2 style={{ 'font-size': '18px', color: 'white', margin: '24px 0 12px 0' }}>Data Collection</h2>
      <p style={{ 'font-size': '14px', 'line-height': '1.6', color: 'rgba(255,255,255,0.5)', margin: '0 0 16px 0' }}>
        We collect only what is strictly necessary to provide our services. This includes anonymous
        usage analytics and crash reports. We do not sell your data to third parties.
      </p>

      <h2 style={{ 'font-size': '18px', color: 'white', margin: '24px 0 12px 0' }}>Local-First Architecture</h2>
      <p style={{ 'font-size': '14px', 'line-height': '1.6', color: 'rgba(255,255,255,0.5)', margin: '0 0 16px 0' }}>
        By default, all application data is stored locally in your browser using IndexedDB. Optional
        cloud sync encrypts your data end-to-end before it leaves your device.
      </p>

      <h2 style={{ 'font-size': '18px', color: 'white', margin: '24px 0 12px 0' }}>Contact</h2>
      <p style={{ 'font-size': '14px', 'line-height': '1.6', color: 'rgba(255,255,255,0.5)', margin: 0 }}>
        For privacy-related inquiries, please contact us through our Support page.
      </p>
    </div>
  );
};
