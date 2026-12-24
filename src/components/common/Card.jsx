export function Card({ title, subtitle, actions, children, className = '', as: Tag = 'section', ...props }) {
  return (
    <Tag className={`card ${className}`} {...props}>
      {(title || actions) && (
        <header className="card-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      {children}
    </Tag>
  );
}
