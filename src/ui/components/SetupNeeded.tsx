export function SetupNeeded() {
  return (
    <main className="centered">
      <h1>LinkVault isn't connected yet</h1>
      <p>
        Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> (in <code>.env.local</code>, or in your
        host's environment settings), then rebuild. The README has the steps.
      </p>
    </main>
  );
}
