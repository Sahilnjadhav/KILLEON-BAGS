// Reusable StatusBadge component with case-insensitive and alias mapping
export default function StatusBadge({ status }) {
  const map = {
    active:          { label: 'Active',          css: 'status-success'  },
    inactive:        { label: 'Inactive',        css: 'status-neutral'  },
    draft:           { label: 'Draft',           css: 'status-neutral'  },
    pending:         { label: 'Pending',         css: 'status-warning'  },
    placed:          { label: 'Placed',          css: 'status-info'     },
    processing:      { label: 'Processing',      css: 'status-info'     },
    confirmed:       { label: 'Confirmed',       css: 'status-warning'  },
    shipped:         { label: 'Shipped',         css: 'status-info'     },
    'out for delivery': { label: 'Out for Delivery', css: 'status-warning' },
    'out_for_delivery': { label: 'Out for Delivery', css: 'status-warning' },
    delivered:       { label: 'Delivered',       css: 'status-success'  },
    cancelled:       { label: 'Cancelled',       css: 'status-error'    },
    refunded:        { label: 'Refunded',        css: 'status-neutral'  },
    paid:            { label: 'Paid',            css: 'status-success'  },
    'pending delivery': { label: 'Pending Delivery', css: 'status-warning' },
    'low-stock':     { label: 'Low Stock',       css: 'status-warning'  },
    'critical-stock':{ label: 'Critical Stock',  css: 'status-error'    },
    'in-stock':      { label: 'In Stock',        css: 'status-success'  },
    'out-of-stock':  { label: 'Out of Stock',    css: 'status-error'    },
  };

  const key = String(status || '').trim().toLowerCase();
  const config = map[key] || {
    label: status ? String(status).charAt(0).toUpperCase() + String(status).slice(1) : 'Status',
    css: 'status-neutral',
  };

  return (
    <span className={`status-badge ${config.css}`}>
      {config.label}
    </span>
  );
}

