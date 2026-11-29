import React from 'react';
import { MapPin, Building2 } from 'lucide-react';

interface FooterProps {
  onNavigate?: (view: string) => void;
}

export const Footer: React.FC<FooterProps> = () => {
  return (
    <footer
      style={{
        width: '100%',
        boxSizing: 'border-box',
        borderTop: '1px solid var(--border-color)',
        backgroundColor: 'rgba(3, 7, 18, 0.96)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        color: 'var(--text-muted)',
        marginTop: 'auto'
      }}
    >
      <div
        style={{
          maxWidth: '1280px',
          margin: '0 auto',
          padding: '1.25rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        {/* Institutional Identity & Campus Location */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--text-main)', fontWeight: 600, fontSize: '0.85rem' }}>
            <Building2 size={15} style={{ color: 'var(--accent-cyan)' }} />
            <span>Dhaanish Chennai College of Engineering (DACE)</span>
          </div>
          <span style={{ color: 'rgba(255, 255, 255, 0.15)' }}>•</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.775rem', color: 'var(--text-muted)' }}>
            <MapPin size={13} style={{ color: 'var(--accent-cyan)' }} />
            <span>Padappai, Chennai – 601301</span>
          </div>
        </div>

        {/* Minimal Copyright */}
        <div style={{ fontSize: '0.75rem', color: 'var(--text-subtle)' }}>
          © {new Date().getFullYear()} Smart Complaint — Impact-First Incident Intelligence.
        </div>
      </div>
    </footer>
  );
};

export default Footer;
