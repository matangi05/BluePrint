import { useEffect, useState } from "react";
import AuthPage from "./pages/AuthPage.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import ProjectsPage from "./pages/ProjectsPage.jsx";
import SchemaDesignerPage from "./pages/SchemaDesignerPage.jsx";
import { getCurrentUser, logout } from "./services/api.js";

function App() {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [authMode, setAuthMode] = useState(null);
  const [selection, setSelection] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getCurrentUser()
      .then((currentUser) => {
        if (!cancelled) setUser(currentUser);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error.response?.status !== 401) {
          setAuthError("Could not connect to the API. Start the server and try again.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      console.error("Could not end the server session:", error);
    }
    setSelection(null);
    setAuthMode(null);
    setUser(null);
  }

  if (isLoading) {
    return <main className="app-loading">Loading BluePrint…</main>;
  }
  if (!user) {
    if (!authMode) {
      return <LandingPage
        initialError={authError}
        onSignIn={() => setAuthMode("login")}
        onSignUp={() => setAuthMode("register")}
      />;
    }
    return <AuthPage
      initialMode={authMode}
      initialError={authError}
      onBack={() => setAuthMode(null)}
      onSwitchMode={setAuthMode}
      onAuthenticated={(authenticatedUser) => {
        setAuthError("");
        setUser(authenticatedUser);
      }}
    />;
  }
  if (selection) {
    return (
      <SchemaDesignerPage
        key={selection.workspace.id}
        user={user}
        workspace={selection.workspace}
        project={selection.project}
        onBack={() => setSelection(null)}
      />
    );
  }
  return (
    <ProjectsPage
      user={user}
      onLogout={handleLogout}
      onOpenWorkspace={(project, workspace) => setSelection({ project, workspace })}
    />
  );
}

export default App;
