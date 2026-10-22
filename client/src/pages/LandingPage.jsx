import styles from "./LandingPage.module.css";

export default function LandingPage({ initialError = "", onSignIn, onSignUp }) {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/" aria-label="BluePrint home">
          <span>B</span> BluePrint
        </a>
        <nav aria-label="Account">
          <button type="button" className={styles.signIn} onClick={onSignIn}>Sign in</button>
          <button type="button" className={styles.signUp} onClick={onSignUp}>Get started</button>
        </nav>
      </header>
      <section className={styles.hero}>
        <div className={styles.copy}>
          <p className={styles.eyebrow}>DESIGN YOUR DATA, VISUALLY</p>
          <h1>From database idea to a schema you can <span>see.</span></h1>
          <p className={styles.description}>
            Map tables, connect relationships, and validate your PostgreSQL design
            on a canvas built to make the structure clear.
          </p>
          <div className={styles.actions}>
            <button type="button" className={styles.signUp} onClick={onSignUp}>Create your free account <span>→</span></button>
            <button type="button" className={styles.textAction} onClick={onSignIn}>Already have an account? Sign in</button>
          </div>
          {initialError && <p className={styles.error} role="status">{initialError}</p>}
          <ul className={styles.highlights}>
            <li>Visual ER diagrams</li>
            <li>Relationship validation</li>
            <li>PostgreSQL SQL export</li>
          </ul>
        </div>
        <div className={styles.preview} aria-label="Example schema diagram">
          <div className={styles.previewTop}><span /><span /><span /><small>Product schema</small></div>
          <div className={styles.diagram}>
            <article className={styles.table}>
              <strong><i>▦</i> users</strong>
              <span><b>◆</b> id <small>UUID · PRIMARY KEY</small></span>
              <span>email <small>VARCHAR · UNIQUE</small></span>
              <span>created_at <small>TIMESTAMPTZ</small></span>
            </article>
            <div className={styles.edge}><span>owner_id → id</span></div>
            <article className={`${styles.table} ${styles.secondTable}`}>
              <strong><i>▦</i> projects</strong>
              <span><b>◆</b> id <small>UUID · PRIMARY KEY</small></span>
              <span>owner_id <small>UUID · FOREIGN KEY</small></span>
              <span>name <small>TEXT</small></span>
            </article>
            <div className={styles.canvasNote}><span>✓</span> Relationships validated</div>
          </div>
        </div>
      </section>
      <footer className={styles.footer}>A clear picture of your PostgreSQL schema.</footer>
    </main>
  );
}
