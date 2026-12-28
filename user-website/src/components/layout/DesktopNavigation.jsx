import React from 'react';
import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { label: 'Home', path: '/' },
  { label: 'Shop', path: '/shop' },
  { label: 'Office & Briefcases', path: '/categories/office-bags' },
  { label: 'Laptop Bags', path: '/categories/laptop-bags' },
  { label: 'Backpacks', path: '/categories/backpacks' },
  { label: 'Travel', path: '/categories/travel-bags' },
];

export default function DesktopNavigation() {
  return (
    <nav className="desktop-nav" aria-label="Main Navigation">
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === '/'}
          className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}
