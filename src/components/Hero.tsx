"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import BuildingScene from "./BuildingScene";
import Modal, { CloseButton } from "./Modal";
import { STOPS, STORIES, UNITS, type StopId } from "@/lib/residence";

type Panel = null | "menu" | "viewing";

const NAV: [string, StopId][] = [
  ["The Residence", "blueprint"],
  ["Amenities", "lounge"],
  ["Show Apartment", "apartment"],
  ["Availability", "enquire"],
];

function Mark({ className = "" }: { className?: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 21V11a8 8 0 0 1 16 0v10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 21V12a4 4 0 0 1 8 0v9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function ArchGlyph() {
  return (
    <svg
      viewBox="0 0 60 60"
      className="mx-[0.02em] inline-block h-[0.74em] w-[0.74em] translate-y-[0.06em] align-baseline"
      aria-hidden="true"
    >
      <path
        d="M10 58 V34 C10 10 50 10 50 34 V48"
        fill="none"
        stroke="#0B0B0D"
        strokeWidth="14"
        strokeLinecap="butt"
        strokeLinejoin="round"
      />
    </svg>
  );
}

const GLASS =
  "border border-white/50 bg-white/72 backdrop-blur-xl text-[#18191C] shadow-[0_8px_30px_rgba(20,18,14,0.18)]";

export default function Hero() {
  const [panel, setPanel] = useState<Panel>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [unit, setUnit] = useState<string>(UNITS[1].id);
  const close = useCallback(() => setPanel(null), []);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);

  const goTo = (id: StopId) => {
    const wrap = wrapRef.current;
    const stage = stageRef.current;
    const stop = STOPS.find((s) => s.id === id);
    if (!wrap || !stage || !stop) return;
    const top = wrap.getBoundingClientRect().top + window.scrollY;
    const range = wrap.offsetHeight - stage.offsetHeight;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: top + stop.p * range, behavior: reduced ? "auto" : "smooth" });
  };

  const openViewing = (preset?: string) => {
    if (preset) setUnit(preset);
    setSent(false);
    setError("");
    setPanel("viewing");
  };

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

  const chosen = UNITS.find((u) => u.id === unit) ?? UNITS[1];

  return (
    <main>
      <div ref={wrapRef} className="relative h-[1000vh]" data-testid="hero-scroll">
        <section
          ref={stageRef}
          className="sticky top-0 h-[100svh] min-h-[560px] overflow-hidden bg-[#F5F6F7]"
          data-testid="hero"
          data-active-stop="blueprint"
          data-scroll-progress="0.00"
          aria-label="The Akler Residence scroll walkthrough"
        >
          <BuildingScene wrapRef={wrapRef} stageRef={stageRef} />

          <div className="pointer-events-none absolute inset-0 z-10" data-testid="callouts">
            {(Object.keys(STORIES) as StopId[]).map((id) => {
              const s = STORIES[id];
              if (!s) return null;
              return (
                <div key={id}>
                  <span
                    data-story-dot={id}
                    style={{ opacity: 0 }}
                    className="absolute left-0 top-0 -ml-[7px] -mt-[7px] block h-[14px] w-[14px] rounded-full bg-white shadow-[0_0_0_5px_rgba(255,255,255,0.35)] will-change-transform max-sm:hidden"
                  />
                  <div
                    data-story-bubble={id}
                    style={{ opacity: 0, visibility: "hidden" }}
                    className={`absolute left-0 top-0 w-[320px] rounded-[20px] p-4 will-change-transform max-sm:bottom-[104px]! max-sm:left-4! max-sm:right-4! max-sm:top-auto! max-sm:w-auto! ${GLASS}`}
                  >
                    <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#6a5a43]">{s.tag}</p>
                    <p className="mt-1 text-[17px] font-medium leading-tight tracking-[-0.02em]">{s.title}</p>
                    <p className="mt-1.5 text-[13px] leading-[1.45] text-[#33363c]">{s.body}</p>
                    <p className="mt-3 inline-block rounded-full bg-[#18191C] px-3 py-1 text-[11px] font-medium tracking-[0.02em] text-white">
                      {s.pill}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between px-5 pt-5 md:px-9 md:pt-7">
            <a
              href="#top"
              className={`flex h-11 items-center gap-2 rounded-full px-4 text-[15px] font-medium tracking-[-0.02em] ${GLASS}`}
            >
              <Mark />
              Akler &amp; Stone
            </a>
            <nav className="flex items-center gap-2" aria-label="Primary">
              <button
                type="button"
                onClick={() => openViewing()}
                data-testid="book-viewing-top"
                className="flex h-11 items-center rounded-full bg-[#18191C] px-4 text-[11px] font-medium uppercase tracking-[0.06em] text-white transition hover:bg-[#33363c]"
              >
                Book Viewing
              </button>
              <button
                type="button"
                onClick={() => setPanel("menu")}
                data-testid="menu-open"
                className={`flex h-11 items-center gap-3 rounded-full pl-4 pr-1.5 text-[11px] font-medium uppercase tracking-[0.06em] ${GLASS}`}
              >
                Menu
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#18191C]">
                  <span className="flex gap-[3px]">
                    <i className="block h-[4px] w-[4px] rounded-full bg-white" />
                    <i className="block h-[4px] w-[4px] rounded-full bg-white" />
                  </span>
                </span>
              </button>
            </nav>
          </header>

          <div
            style={{ opacity: "var(--headline-o, 1)" }}
            className="pointer-events-none absolute inset-x-0 top-[96px] z-10 px-5 md:top-[110px] md:px-9"
          >
            <h1
              id="top"
              className="max-w-[14ch] text-[clamp(2.6rem,7.2vw,8rem)] font-medium leading-[0.94] tracking-[-0.04em] text-[#18191C] md:max-w-none"
            >
              <span className="block whitespace-nowrap">Shaping Spaces</span>
              <span className="block whitespace-nowrap">
                That
                <ArchGlyph />
                Endure
              </span>
            </h1>
            <p className="mt-4 text-[13px] font-medium uppercase tracking-[0.14em] text-[#4b4f57]">
              The Akler Residence
            </p>
          </div>

          <p
            style={{ opacity: "var(--headline-o, 1)" }}
            className="pointer-events-none absolute inset-x-0 bottom-[84px] z-10 flex flex-col items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-[#4b4f57] md:bottom-8"
            data-testid="scroll-cue"
          >
            Scroll to explore
            <span className="block h-8 w-px bg-[#18191C]/50" />
          </p>

          <div
            data-units
            style={{ opacity: 0, visibility: "hidden" }}
            className="absolute inset-x-0 bottom-[68px] z-20 flex flex-col items-stretch gap-3 px-3 md:bottom-8 md:flex-row md:items-end md:justify-between md:px-9"
          >
            <ul
              className={`flex w-full gap-2 rounded-[22px] p-2 md:w-auto md:gap-3 md:p-3 ${GLASS}`}
              aria-label="Unit availability"
              data-testid="unit-cards"
            >
              {UNITS.map((u) => (
                <li key={u.id} className="min-w-0 flex-1 md:w-[170px] md:flex-none">
                  <button
                    type="button"
                    onClick={() => openViewing(u.id)}
                    data-testid={`unit-${u.id}`}
                    className="w-full rounded-2xl bg-white/70 px-2 py-2.5 text-left transition hover:bg-white md:px-4 md:py-3"
                  >
                    <span className="block text-[10px] uppercase tracking-[0.1em] text-[#6a5a43]">Available</span>
                    <span className="mt-0.5 block text-[12px] font-medium leading-tight tracking-[-0.01em] md:text-[15px]">
                      {u.label} · {u.size}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => openViewing()}
              data-testid="book-viewing-cta"
              className="h-12 rounded-full bg-[#18191C] px-7 text-[13px] font-medium tracking-[-0.01em] text-white shadow-[0_8px_30px_rgba(20,18,14,0.28)] transition hover:bg-[#33363c] md:mr-14"
            >
              Book a Private Viewing
            </button>
          </div>

          <nav
            data-chapter-rail
            aria-label="Chapters"
            className={`absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-full p-1 md:bottom-auto md:left-auto md:right-5 md:top-1/2 md:-translate-y-1/2 md:translate-x-0 md:flex-col md:items-end md:gap-1 md:p-1.5 ${GLASS}`}
          >
            {STOPS.map((s) => (
              <button
                key={s.id}
                type="button"
                data-stop={s.id}
                aria-label={s.label}
                onClick={() => goTo(s.id)}
                className="group flex h-8 min-w-8 items-center justify-center gap-2 rounded-full px-1.5 text-[11px] font-medium tracking-[0.02em] text-[#4b4f57] transition hover:bg-white aria-[current=true]:bg-[#18191C] aria-[current=true]:text-white md:h-8 md:justify-end md:px-3"
              >
                <span className="hidden md:inline" aria-hidden="true">
                  {s.label}
                </span>
                <span
                  className="block h-2 w-2 rounded-full bg-current opacity-70 group-aria-[current=true]:opacity-100 md:hidden"
                  aria-hidden="true"
                />
              </button>
            ))}
          </nav>
        </section>
      </div>

      <footer className="bg-[#18191C] px-6 py-8 text-[12px] leading-relaxed text-[#b9bcc3]">
        <p>
          The Akler Residence by Akler &amp; Stone. An interactive preview: no enquiry is sent or stored. Textures: CC0
          Poly Haven.
        </p>
      </footer>

      <Modal open={panel === "menu"} onClose={close} label="Navigation" variant="drawer" testId="menu-drawer">
        <div className="flex items-center justify-between">
          <span className="text-[13px] uppercase tracking-[0.06em] text-[#4b4f57]">Menu</span>
          <CloseButton onClick={close} testId="menu-close" />
        </div>
        <ul className="mt-10 space-y-1">
          {NAV.map(([item, stop]) => (
            <li key={item}>
              <button
                type="button"
                onClick={() => {
                  close();
                  goTo(stop);
                }}
                className="block py-1 text-left text-[clamp(1.8rem,5vw,2.6rem)] font-medium tracking-[-0.04em] text-[#18191C] transition hover:translate-x-1 hover:text-[#585D66]"
              >
                {item}
              </button>
            </li>
          ))}
        </ul>
        <dl className="mt-auto space-y-4 pt-12 text-[13px] text-[#4b4f57]">
          <div>
            <dt className="uppercase tracking-[0.06em] text-[#7a7f88]">Practice</dt>
            <dd>Architecture, interiors and masterplanning. Founded 2011.</dd>
          </div>
          <div>
            <dt className="uppercase tracking-[0.06em] text-[#7a7f88]">Studios</dt>
            <dd>Cape Town and Aarau</dd>
          </div>
          <div>
            <dt className="uppercase tracking-[0.06em] text-[#7a7f88]">Enquiries</dt>
            <dd>studio@aklerandstone.example</dd>
          </div>
        </dl>
      </Modal>

      <Modal open={panel === "viewing"} onClose={close} label="Book a Private Viewing" testId="viewing-modal">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-medium tracking-[-0.03em] text-[#18191C]">Book a Private Viewing</h2>
            <p className="mt-1 text-[13px] text-[#4b4f57]">
              Interactive preview: the form is validated here but not sent anywhere.
            </p>
          </div>
          <CloseButton onClick={close} testId="viewing-close" />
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
              onClick={close}
              className="mt-5 h-10 rounded-full bg-[#0B0B0D] px-5 text-[13px] font-medium text-white"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="mt-6 space-y-4" data-testid="viewing-form">
            <label className="block text-[12px] font-medium uppercase tracking-[0.05em] text-[#4b4f57]">
              Residence
              <select
                name="unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                data-testid="viewing-unit"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8DCE0] bg-white px-3 text-[15px] normal-case tracking-normal text-[#18191C] outline-none focus:border-[#18191C]"
              >
                {UNITS.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label} · {u.size}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[12px] font-medium uppercase tracking-[0.05em] text-[#4b4f57]">
              Name
              <input
                name="name"
                autoComplete="name"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8DCE0] bg-white px-3 text-[15px] normal-case tracking-normal text-[#18191C] outline-none focus:border-[#18191C]"
              />
            </label>
            <label className="block text-[12px] font-medium uppercase tracking-[0.05em] text-[#4b4f57]">
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8DCE0] bg-white px-3 text-[15px] normal-case tracking-normal text-[#18191C] outline-none focus:border-[#18191C]"
              />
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
      </Modal>
    </main>
  );
}
