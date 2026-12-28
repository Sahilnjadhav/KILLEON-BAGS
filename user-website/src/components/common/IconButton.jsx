import React from 'react';
import { Link } from 'react-router-dom';

export default function IconButton({
  icon: Icon,
  to,
  onClick,
  badgeCount,
  ariaLabel,
  className = '',
  size = 20,
  variant = 'ghost',
  ...rest
}) {
  const content = (
    <>
      <Icon size={size} aria-hidden="true" />
      {typeof badgeCount === 'number' && badgeCount > 0 && (
        <span className="badge-count" aria-hidden="true">
          {badgeCount > 99 ? '99+' : badgeCount}
        </span>
      )}
      <span className="sr-only">{ariaLabel}</span>
    </>
  );

  const classes = `action-icon-btn ${className}`.trim();

  if (to) {
    return (
      <Link to={to} className={classes} aria-label={ariaLabel} {...rest}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      aria-label={ariaLabel}
      {...rest}
    >
      {content}
    </button>
  );
}
