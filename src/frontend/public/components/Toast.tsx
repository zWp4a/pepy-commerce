export function Toast({ message }: { message: string | null }) {
  return (
    <div className={`toast${message ? " is-on" : ""}`} role="status" aria-live="polite">
      {message ?? ""}
    </div>
  );
}
