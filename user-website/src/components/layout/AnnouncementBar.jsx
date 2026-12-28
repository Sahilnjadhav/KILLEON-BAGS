import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Phone, HelpCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export default function AnnouncementBar() {
  const { brand } = useApp();

  return (
    <aside className="announcement-bar" aria-label="Special Offers">
      <div className="announcement-bar-content">
        <div className="announcement-bar-left">
          <Sparkles size={14} color="var(--color-warm-accent)" aria-hidden="true" />
          <span className="sr-only">Notice:</span>
        </div>

        <div className="announcement-bar-center">
          <span>{brand.announcementText}</span>
          <Link to="/offers" className="announcement-bar-link">
            Shop Deals
          </Link>
        </div>

        <div className="announcement-bar-right">
          <Link
            to="/contact"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            <Phone size={12} aria-hidden="true" />
            <span>{brand.supportPhone}</span>
          </Link>
          <span>|</span>
          <Link
            to="/faq"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
          >
            <HelpCircle size={12} aria-hidden="true" />
            <span>Help</span>
          </Link>
        </div>
      </div>
    </aside>
  );
}
