import { Component } from 'solid-js';

export const InvestorsPage: Component = () => {
  return (
    <div>
      <p style={{ 'font-size': '15px', 'line-height': '1.7', color: 'rgba(255,255,255,0.6)', margin: '0 0 24px 0' }}>
        Thoughtful App Co. is an open contribution venture studio building human-first technology.
      </p>

      <h2 style={{ 'font-size': '18px', color: 'white', margin: '24px 0 12px 0' }}>Mission</h2>
      <p style={{ 'font-size': '14px', 'line-height': '1.6', color: 'rgba(255,255,255,0.5)', margin: '0 0 16px 0' }}>
        We believe technology should enable human potential, not exploit it. Our marketplace of
        applications prioritizes local-first data, ethical design, and transparent business models.
      </p>

      <h2 style={{ 'font-size': '18px', color: 'white', margin: '24px 0 12px 0' }}>Traction</h2>
      <p style={{ 'font-size': '14px', 'line-height': '1.6', color: 'rgba(255,255,255,0.5)', margin: '0 0 16px 0' }}>
        Multiple applications in active alpha and beta, with a growing community of contributors
        and early adopters. Open source core with commercial app marketplace.
      </p>

      <h2 style={{ 'font-size': '18px', color: 'white', margin: '24px 0 12px 0' }}>Contact</h2>
      <p style={{ 'font-size': '14px', 'line-height': '1.6', color: 'rgba(255,255,255,0.5)', margin: 0 }}>
        For investment inquiries, please reach out through our Support page or Discord community.
      </p>
    </div>
  );
};
