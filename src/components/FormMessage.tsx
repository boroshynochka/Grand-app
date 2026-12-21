export function FormMessage({ state }: { state?: { error?: string; ok?: string } }) {
  if (!state?.error && !state?.ok) return null;
  return (
    <p role="status" className={`text-sm ${state.error ? "text-red-700" : "text-green-700"}`}>
      {state.error ?? state.ok}
    </p>
  );
}
