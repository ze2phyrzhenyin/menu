import type { ReactNode } from "react";

export function MobilePageShell({
  eyebrow,
  title,
  subtitle,
  actions,
  children
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mobile-shell">
      <header className="mobile-header">
        <div className="mobile-header-main">
          <div className="mobile-title-block">
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h1 className="page-title">{title}</h1>
            {subtitle ? <p className="muted">{subtitle}</p> : null}
          </div>
          {actions ? <div className="mobile-actions">{actions}</div> : null}
        </div>
      </header>
      <div className="mobile-content">{children}</div>
    </main>
  );
}
