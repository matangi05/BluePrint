import { useState } from "react";
import { login, register } from "../services/api.js";
import styles from "./AuthPage.module.css";

export default function AuthPage({ onAuthenticated, onBack, onSwitchMode, initialMode = "login", initialError = "" }) {
  const [isRegistering, setIsRegistering] = useState(initialMode === "register");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const authenticatedUser = isRegistering
        ? await register(username, password)
        : await login(username, password);
      onAuthenticated(authenticatedUser);
    } catch (requestError) {
      setError(requestError.response?.data?.error ?? "Could not connect to the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <a className={styles.brand} href="/" aria-label="BluePrint home">
          <span className={styles.brandMark}>B</span> BluePrint
        </a>
        <button className={styles.back} type="button" onClick={onBack}>← Back to home</button>
        <h1>{isRegistering ? "Create your account" : "Welcome back"}</h1>
        <p className={styles.intro}>Sign in to manage your PostgreSQL schema projects.</p>
        <form onSubmit={submit}>
          <label htmlFor="username">Username</label>
          <input
            id="username"
            autoComplete="username"
            minLength={3}
            maxLength={32}
            pattern="[A-Za-z0-9_]{3,32}"
            required
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            autoComplete={isRegistering ? "new-password" : "current-password"}
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          {isRegistering && <p className={styles.hint}>Use 3–32 letters, numbers, or underscores for your username. Passwords must be at least 8 characters.</p>}
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.submit} type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Please wait…" : isRegistering ? "Create account" : "Sign in"}
          </button>
        </form>
        <p className={styles.switch}>
          {isRegistering ? "Already have an account?" : "New to BluePrint?"}
          <button type="button" onClick={() => {
            const nextMode = isRegistering ? "login" : "register";
            setIsRegistering(nextMode === "register");
            setError("");
            onSwitchMode(nextMode);
          }}>
            {isRegistering ? "Sign in" : "Create an account"}
          </button>
        </p>
      </section>
    </main>
  );
}
