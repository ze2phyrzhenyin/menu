export default function LocaleHomePage({ params }: { params: { locale: string } }) {
  const locale = params.locale;
  return (
    <main className="ops-page">
      <section className="ops-card">
        <div className="ops-card-header">
          <div>
            <p className="eyebrow">Smart Menu MVP</p>
            <h1>Public demo entry</h1>
            <p className="muted">Locale: {locale}. Open a no-login Au Gascon operations walkthrough.</p>
          </div>
          <a className="primary-button" href={`/${locale}/demo/operations`}>
            Demo operations
          </a>
        </div>
      </section>

      <section className="ops-grid" aria-label="Preview routes">
        <article className="ops-card">
          <h2>No-login operations</h2>
          <p className="muted">Browser-only walkthrough. No database, staff account, payment, POS, or real kitchen ticket.</p>
          <a className="primary-button" href={`/${locale}/demo/operations`}>
            Demo operations
          </a>
        </article>
        <article className="ops-card">
          <h2>Au Gascon guest</h2>
          <p className="muted">Current 181-item imported menu, table T01.</p>
          <a className="primary-button" href={`/${locale}/r/au-gascon/t/T01`}>
            Guest menu
          </a>
        </article>
        <article className="ops-card">
          <h2>Au Gascon review</h2>
          <p className="muted">Admin compliance review, sign-off exports, and publish gate for the imported menu.</p>
          <a className="secondary-button" href={`/${locale}/admin/menu-review?restaurantSlug=au-gascon`}>
            Admin review
          </a>
        </article>
        <article className="ops-card">
          <h2>Operations login</h2>
          <p className="muted">Protected staff, kitchen, and admin routes for database-backed validation.</p>
          <div className="inline-actions ops-actions">
            <a className="secondary-button" href={`/${locale}/admin/login?restaurantSlug=au-gascon`}>
              Admin
            </a>
            <a className="secondary-button" href={`/${locale}/staff/login?restaurantSlug=au-gascon`}>
              Staff
            </a>
            <a className="secondary-button" href={`/${locale}/kitchen/login?restaurantSlug=au-gascon`}>
              Kitchen
            </a>
          </div>
        </article>
      </section>
    </main>
  );
}
