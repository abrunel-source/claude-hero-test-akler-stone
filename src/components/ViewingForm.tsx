"use client";

import { useState, type FormEvent } from "react";
import { UNITS } from "@/lib/chapters";
import { CloseButton } from "./Modal";

const FIELD =
  "mt-1.5 h-11 w-full rounded-xl border border-[#D8DCE0] bg-white px-3 text-[15px] normal-case tracking-normal text-[#18191C] outline-none focus:border-[#18191C]";
const LABEL = "block text-[12px] font-medium uppercase tracking-[0.05em] text-[#4b4f57]";

/** Interactive preview of the viewing request: validates and confirms on screen, sends nothing. */
export default function ViewingForm({ initialUnit, onClose }: { initialUnit: string; onClose: () => void }) {
  const [unit, setUnit] = useState(initialUnit);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const chosen = UNITS.find((u) => u.id === unit) ?? UNITS[1];

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    if (!name) return setError("Please add your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Please enter a valid email address.");
    setError("");
    setSent(true);
  };

  return (
    <>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-medium tracking-[-0.03em] text-[#18191C]">Book a Private Viewing</h2>
          <p className="mt-1 text-[13px] text-[#4b4f57]">
            Interactive preview: the form is validated here but not sent anywhere.
          </p>
        </div>
        <CloseButton onClick={onClose} testId="viewing-close" />
      </div>
      {sent ? (
        <div className="mt-8 rounded-2xl bg-white p-6" role="status" data-testid="viewing-confirmation">
          <p className="text-lg font-medium tracking-[-0.02em] text-[#18191C]">Viewing request preview complete.</p>
          <p className="mt-1 text-[13px] text-[#4b4f57]">
            This is an interactive preview for the {chosen.label} ({chosen.size}). Nothing was sent and nothing was
            stored.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-5 h-10 rounded-full bg-[#0B0B0D] px-5 text-[13px] font-medium text-white"
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-6 space-y-4" data-testid="viewing-form">
          <label className={LABEL}>
            Residence
            <select
              name="unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              data-testid="viewing-unit"
              className={FIELD}
            >
              {UNITS.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.label} · {u.size}
                </option>
              ))}
            </select>
          </label>
          <label className={LABEL}>
            Name
            <input name="name" autoComplete="name" className={FIELD} />
          </label>
          <label className={LABEL}>
            Email
            <input name="email" type="email" autoComplete="email" className={FIELD} />
          </label>
          {error && (
            <p role="alert" className="text-[13px] text-[#9b1c1c]" data-testid="viewing-error">
              {error}
            </p>
          )}
          <button
            type="submit"
            data-testid="viewing-submit"
            className="h-11 rounded-full bg-[#0B0B0D] px-6 text-[13px] font-medium text-white transition hover:bg-[#2a2c31]"
          >
            Request viewing
          </button>
        </form>
      )}
    </>
  );
}
