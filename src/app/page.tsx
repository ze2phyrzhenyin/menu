export default function HomePage() {
  return (
    <main className="ops-page">
      <section className="ops-card">
        <div className="ops-card-header">
          <div>
            <p className="eyebrow">Smart Menu MVP</p>
            <h1>Local preview entry</h1>
            <p className="muted">Open the Au Gascon workflow directly with seeded guest, staff, kitchen, and admin data.</p>
          </div>
          <a className="primary-button" href="/fr/r/au-gascon/t/T01">
            Open Au Gascon menu
          </a>
        </div>
      </section>

      <section className="ops-grid" aria-label="Preview routes">
        <article className="ops-card">
          <h2>Au Gascon guest</h2>
          <p className="muted">Current 181-item imported menu, table T01.</p>
          <a className="primary-button" href="/fr/r/au-gascon/t/T01">
            Guest menu
          </a>
        </article>
        <article className="ops-card">
          <h2>Au Gascon review</h2>
          <p className="muted">Admin compliance review, sign-off exports, and publish gate for the imported menu.</p>
          <a className="secondary-button" href="/fr/admin/menu-review?restaurantSlug=au-gascon">
            Admin review
          </a>
        </article>
        <article className="ops-card">
          <h2>Operations login</h2>
          <p className="muted">Demo password: demo-password-replace-before-use.</p>
          <div className="inline-actions ops-actions">
            <a className="secondary-button" href="/fr/admin/login?restaurantSlug=au-gascon">
              Admin
            </a>
            <a className="secondary-button" href="/fr/staff/login?restaurantSlug=au-gascon">
              Staff
            </a>
            <a className="secondary-button" href="/fr/kitchen/login?restaurantSlug=au-gascon">
              Kitchen
            </a>
          </div>
        </article>
      </section>
    </main>
  );
}
