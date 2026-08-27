"use client";

import { useState, type FormEvent } from "react";

export function AddressForm({
  onAdd,
  disabled,
}: {
  onAdd: (query: string) => Promise<string | null>;
  disabled: boolean;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy || disabled) return;
    const query = value.trim();
    if (!query) return;
    setBusy(true);
    setError(null);
    const result = await onAdd(query);
    setBusy(false);
    if (result) setError(result);
    else setValue("");
  }

  return (
    <form onSubmit={handleSubmit} className="address-form">
      <input
        aria-label="Address"
        placeholder="Add address in San Pedro…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button type="submit" disabled={disabled || busy}>
        {busy ? "Adding…" : "Add & optimize"}
      </button>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  );
}
