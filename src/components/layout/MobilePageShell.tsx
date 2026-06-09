import type { ReactNode } from "react";

export function MobilePageShell({
  eyebrow,
  title,
  subtitle,
  actions,
  variant = "default",
  children
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  variant?: "default" | "restaurant";
  children: ReactNode;
}) {
  const shellClassName = variant === "restaurant" ? "mobile-shell mobile-shell-restaurant" : "mobile-shell";

  return (
    <main className={shellClassName}>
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
