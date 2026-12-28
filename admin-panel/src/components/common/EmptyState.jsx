/**
 * Reusable EmptyState component.
 *
 * Props:
 *  - icon: Lucide React icon component
 *  - title: string
 *  - description: string
 *  - action: ReactNode (optional button/link)
 */
export default function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && (
        <div className="empty-state-icon" aria-hidden="true">
          <Icon size={26} strokeWidth={1.5} />
        </div>
      )}
      {title && <div className="empty-state-title">{title}</div>}
      {description && <p className="empty-state-desc">{description}</p>}
      {action}
    </div>
  );
}
