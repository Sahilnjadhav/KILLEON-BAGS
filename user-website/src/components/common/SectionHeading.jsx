import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

export default function SectionHeading({
  subtitle,
  title,
  description,
  actionText,
  actionTo,
  align = 'left',
  className = '',
}) {
  return (
    <div
      className={`section-heading-container ${className}`}
      style={{ textAlign: align === 'center' ? 'center' : 'left' }}
    >
      <div className="section-heading-wrapper" style={{ justifyContent: align === 'center' ? 'center' : 'space-between' }}>
        <div>
          {subtitle && <p className="section-subtitle">{subtitle}</p>}
          <h2 className="section-title">{title}</h2>
          {description && <p className="section-description">{description}</p>}
        </div>

        {actionText && actionTo && (
          <Link
            to={actionTo}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.875rem',
              fontWeight: '600',
              color: 'var(--color-warm-accent)',
              textDecoration: 'none',
              padding: '4px 0',
            }}
          >
            <span>{actionText}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}
