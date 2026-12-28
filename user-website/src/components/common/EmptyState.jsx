import React from 'react';
import Button from './Button';
import { ShoppingBag } from 'lucide-react';

export default function EmptyState({
  icon: Icon = ShoppingBag,
  title = 'No items found',
  description = 'Explore our collection of handcrafted bags and everyday carry essentials.',
  actionText = 'Start Shopping',
  actionTo = '/shop',
  onAction,
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '4rem 1.5rem',
        maxWidth: '480px',
        margin: '0 auto',
      }}
    >
      <div
        style={{
          width: '72px',
          height: '72px',
          borderRadius: 'var(--radius-full)',
          backgroundColor: 'var(--color-cream-bg)',
          border: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--color-warm-accent)',
          marginBottom: '1.25rem',
        }}
      >
        <Icon size={32} aria-hidden="true" />
      </div>

      <h3
        style={{
          fontSize: '1.35rem',
          color: 'var(--color-primary-chocolate)',
          marginBottom: '0.5rem',
        }}
      >
        {title}
      </h3>

      <p
        style={{
          fontSize: '0.9375rem',
          color: 'var(--color-text-secondary)',
          lineHeight: 1.6,
          marginBottom: '1.75rem',
        }}
      >
        {description}
      </p>

      {actionText && (
        <Button to={actionTo} onClick={onAction} variant="primary" size="md">
          {actionText}
        </Button>
      )}
    </div>
  );
}
