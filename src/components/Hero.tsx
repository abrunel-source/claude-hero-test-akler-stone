"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import BuildingScene from "./BuildingScene";
import Modal, { CloseButton } from "./Modal";
import ProjectArt from "./ProjectArt";
import SelectedWorks from "./SelectedWorks";
import { CALLOUTS, STAGE_LABELS } from "@/lib/building";
import { PROJECTS } from "@/lib/projects";

type Panel = null | "menu" | "inquiry" | "project";

const NAV: [string, string][] = [
  ["Studio", "#studio"],
  ["Projects", "#selected-works"],
  ["Practice", "#studio"],
  ["Journal", "#studio"],
  ["Contact", "#studio"],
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

function Pill({
  children,
  onClick,
  dark,
  testId,
}: {
  children: React.ReactNode;
  onClick: () => void;
  dark?: boolean;
  testId: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-testid={testId}
      className={
        "flex h-10 items-center gap-3 rounded-full pl-4 pr-1.5 text-[11px] font-medium uppercase tracking-[0.02em] transition " +
        (dark ? "bg-[#0B0B0D] text-white hover:bg-[#2a2c31]" : "bg-[#E3E6E9] text-[#18191C] hover:bg-[#d8dce0]")
      }
    >
      {children}
    </button>
  );
}

export default function Hero() {
  const [panel, setPanel] = useState<Panel>(null);
  const [index, setIndex] = useState(0);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const close = useCallback(() => setPanel(null), []);
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const project = PROJECTS[index];

  const step = (d: number) => setIndex((i) => (i + d + PROJECTS.length) % PROJECTS.length);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    const name = String(data.get("name") ?? "").trim();
    if (!name) return setError("Please add your name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Please enter a valid email address.");
    setError("");
    setSent(true);
  };

  const openInquiry = () => {
    setSent(false);
    setError("");
    setPanel("inquiry");
  };

  return (
    <main>
      <div ref={wrapRef} className="relative h-[350vh]" data-testid="hero-scroll">
        <section
          ref={stageRef}
          className="sticky top-0 flex h-[100svh] min-h-[640px] flex-col overflow-hidden bg-[linear-gradient(160deg,#F6F7F8_0%,#EBEEF0_100%)] px-5 pb-5 pt-5 md:px-9 md:pb-8 md:pt-7"
          data-testid="hero"
          data-scroll-stage="stage-1"
          data-scroll-progress="0.00"
        >
          <BuildingScene wrapRef={wrapRef} stageRef={stageRef} />

          <div className="pointer-events-none absolute inset-0 z-10" data-testid="callouts">
            {CALLOUTS.map((c) => (
              <div
                key={c.id}
                data-callout-pin={c.id}
                className="absolute left-0 top-0 flex items-center gap-2 opacity-0 will-change-transform"
              >
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#18191C] ring-4 ring-white/70" />
                <span className="whitespace-nowrap rounded-full bg-white/85 px-3 py-1.5 text-[11px] font-medium tracking-[-0.01em] text-[#18191C] backdrop-blur-md">
                  {c.label}
                </span>
              </div>
            ))}
          </div>

          <div
            data-stage-rail
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-[62%] z-10 flex items-center gap-3 md:right-5"
          >
            <span data-stage-label className="hidden text-[10px] uppercase tracking-[0.08em] text-[#4b4f57] md:block">
              {STAGE_LABELS[1]}
            </span>
            <span className="relative block h-40 w-px bg-[#18191C]/20">
              <span className="absolute left-0 top-0 block w-px bg-[#18191C]" style={{ height: "var(--rail, 0%)" }} />
            </span>
          </div>

          <header className="relative z-10 flex items-center justify-between">
            <a
              href="#top"
              className="flex items-center gap-2 text-[15px] font-medium tracking-[-0.02em] text-[#18191C]"
            >
              <Mark />
              Akler &amp; Stone
            </a>
            <nav className="flex items-center gap-2" aria-label="Primary">
              <span className="hidden sm:block">
                <Pill onClick={openInquiry} testId="start-project-top">
                  Start a project
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-white">
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <rect x="1.5" y="2.5" width="9" height="7" rx="1.5" stroke="#18191C" strokeWidth="1.2" />
                    </svg>
                  </span>
                </Pill>
              </span>
              <Pill dark onClick={() => setPanel("menu")} testId="menu-open">
                Menu
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/15">
                  <span className="flex gap-[3px]">
                    <i className="block h-[4px] w-[4px] rounded-full bg-white" />
                    <i className="block h-[4px] w-[4px] rounded-full bg-white" />
                  </span>
                </span>
              </Pill>
            </nav>
          </header>

          <div className="relative z-10 mt-6 md:mt-8">
            <h1
              id="top"
              style={{ opacity: "var(--headline-o, 1)" }}
              className="max-w-[14ch] text-[clamp(2.7rem,7.7vw,8.6rem)] font-medium leading-[0.94] tracking-[-0.04em] text-[#18191C] md:max-w-none"
            >
              <span className="block whitespace-nowrap">Shaping Spaces</span>
              <span className="block whitespace-nowrap">
                That
                <ArchGlyph />
                Endure
              </span>
            </h1>
            <p
              style={{ opacity: "var(--thesis-o, 0)" }}
              className="pointer-events-none absolute left-0 top-0 max-w-[22ch] text-[clamp(1.5rem,3.4vw,3.2rem)] font-medium leading-[1.04] tracking-[-0.03em] text-[#18191C] md:max-w-[26ch]"
              data-testid="thesis"
            >
              Structure first, light second. A frame drawn once and built to hold.
            </p>
          </div>

          <div className="flex flex-1 items-end justify-center pb-4">
            <p
              style={{ opacity: "var(--cue-o, 1)" }}
              className="pointer-events-none flex flex-col items-center gap-2 text-[11px] uppercase tracking-[0.1em] text-[#4b4f57]"
              data-testid="scroll-cue"
            >
              Scroll to explore
              <span className="block h-8 w-px bg-[#18191C]/50" />
            </p>
          </div>

          <div className="relative z-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-[330px]">
              <p className="text-[13px] leading-[1.45] tracking-[-0.01em] text-[#2b2d33]">
                Architecture that places people first.
                <br />
                We design homes, workplaces and public
                <br />
                spaces built with care, to last.
              </p>
              <div className="mt-4 flex items-center gap-2">
                <button
                  type="button"
                  onClick={openInquiry}
                  data-testid="start-project-bottom"
                  className="h-11 rounded-full bg-[#2a2c31] px-6 text-[13px] font-medium tracking-[-0.01em] text-white transition hover:bg-[#0B0B0D]"
                >
                  Start Project
                </button>
                <button
                  type="button"
                  aria-label="Open project index"
                  data-testid="index-toggle"
                  onClick={() => setPanel("menu")}
                  className="grid h-11 w-11 place-items-center rounded-full bg-[#E3E6E9] text-[#18191C] transition hover:bg-[#d8dce0]"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <rect x="2" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="9" y="2" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="2" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3" />
                    <rect x="9" y="9" width="5" height="5" rx="1" stroke="currentColor" strokeWidth="1.3" />
                  </svg>
                </button>
                <a
                  href="#selected-works"
                  aria-label="Scroll to selected works"
                  data-testid="scroll-down"
                  className="grid h-11 w-11 place-items-center rounded-full bg-[#E3E6E9] text-[#18191C] transition hover:bg-[#d8dce0]"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path
                      d="M8 3v10M3.5 8.5 8 13l4.5-4.5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
              </div>
            </div>

            <aside
              className="flex w-full items-stretch gap-2 md:w-[min(46vw,440px)]"
              aria-label="Featured project"
              data-testid="feature-card"
            >
              <div className="flex min-w-0 flex-1 flex-col justify-between rounded-[22px] border border-white/70 bg-white/55 p-4 backdrop-blur-md">
                <div>
                  <h2
                    className="text-[15px] font-medium leading-tight tracking-[-0.02em] text-[#18191C]"
                    data-testid="feature-title"
                  >
                    {project.title}
                  </h2>
                  <p className="mt-1.5 text-[12px] leading-[1.4] text-[#4b4f57]">{project.blurb}</p>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Previous project"
                    data-testid="feature-prev"
                    onClick={() => step(-1)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-[#E3E6E9] text-[#18191C] hover:bg-[#d8dce0]"
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path
                        d="M7.5 2 3.5 6l4 4"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    type="button"
                    aria-label="Next project"
                    data-testid="feature-next"
                    onClick={() => step(1)}
                    className="grid h-8 w-8 place-items-center rounded-full bg-[#E3E6E9] text-[#18191C] hover:bg-[#d8dce0]"
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path
                        d="M4.5 2 8.5 6l-4 4"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <span
                    className="ml-auto text-[11px] tabular-nums tracking-[0.04em] text-[#4b4f57]"
                    data-testid="feature-index"
                  >
                    {String(index + 1).padStart(2, "0")} / {String(PROJECTS.length).padStart(2, "0")}
                  </span>
                </div>
              </div>
              <div className="relative h-[132px] w-[132px] shrink-0 overflow-hidden rounded-[22px] md:h-[140px] md:w-[140px]">
                <ProjectArt id={project.id} className="h-full w-full" />
                <button
                  type="button"
                  aria-label={`Open ${project.title}`}
                  data-testid="feature-open"
                  onClick={() => setPanel("project")}
                  className="absolute bottom-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-[#0B0B0D] text-white transition hover:scale-105"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                    <path
                      d="M3 9 9 3M4 3h5v5"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </div>
            </aside>
          </div>
        </section>
      </div>

      <SelectedWorks
        onOpenProject={(i) => {
          setIndex(i);
          setPanel("project");
        }}
        onStart={openInquiry}
      />

      <Modal open={panel === "menu"} onClose={close} label="Navigation" variant="drawer" testId="menu-drawer">
        <div className="flex items-center justify-between">
          <span className="text-[13px] uppercase tracking-[0.06em] text-[#4b4f57]">Menu</span>
          <CloseButton onClick={close} testId="menu-close" />
        </div>
        <ul className="mt-10 space-y-1">
          {NAV.map(([item, href]) => (
            <li key={item}>
              <a
                href={href}
                onClick={close}
                className="block py-1 text-[clamp(2rem,5vw,2.8rem)] font-medium tracking-[-0.04em] text-[#18191C] transition hover:translate-x-1 hover:text-[#585D66]"
              >
                {item}
              </a>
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

      <Modal open={panel === "inquiry"} onClose={close} label="Project inquiry" testId="inquiry-modal">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-medium tracking-[-0.03em] text-[#18191C]">Start a project</h2>
            <p className="mt-1 text-[13px] text-[#4b4f57]">
              Interactive preview: the form is validated here but not sent anywhere.
            </p>
          </div>
          <CloseButton onClick={close} testId="inquiry-close" />
        </div>
        {sent ? (
          <div className="mt-8 rounded-2xl bg-white p-6" role="status" data-testid="inquiry-confirmation">
            <p className="text-lg font-medium tracking-[-0.02em] text-[#18191C]">Inquiry preview complete.</p>
            <p className="mt-1 text-[13px] text-[#4b4f57]">
              This is an interactive studio inquiry preview. Nothing was sent and nothing was stored.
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
          <form onSubmit={submit} noValidate className="mt-6 space-y-4" data-testid="inquiry-form">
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
            <label className="block text-[12px] font-medium uppercase tracking-[0.05em] text-[#4b4f57]">
              Project type
              <select
                name="type"
                className="mt-1.5 h-11 w-full rounded-xl border border-[#D8DCE0] bg-white px-3 text-[15px] normal-case tracking-normal text-[#18191C] outline-none focus:border-[#18191C]"
              >
                <option>Private home</option>
                <option>Workplace</option>
                <option>Public building</option>
                <option>Masterplan</option>
              </select>
            </label>
            <label className="block text-[12px] font-medium uppercase tracking-[0.05em] text-[#4b4f57]">
              Message
              <textarea
                name="message"
                rows={3}
                className="mt-1.5 w-full rounded-xl border border-[#D8DCE0] bg-white px-3 py-2 text-[15px] normal-case tracking-normal text-[#18191C] outline-none focus:border-[#18191C]"
              />
            </label>
            {error && (
              <p role="alert" className="text-[13px] text-[#9b1c1c]" data-testid="inquiry-error">
                {error}
              </p>
            )}
            <button
              type="submit"
              data-testid="inquiry-submit"
              className="h-11 rounded-full bg-[#0B0B0D] px-6 text-[13px] font-medium text-white transition hover:bg-[#2a2c31]"
            >
              Preview inquiry
            </button>
          </form>
        )}
      </Modal>

      <Modal open={panel === "project"} onClose={close} label={project.title} testId="project-modal">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[12px] uppercase tracking-[0.06em] text-[#7a7f88]">
              {project.place}, {project.year}
            </p>
            <h2 className="mt-1 text-2xl font-medium tracking-[-0.03em] text-[#18191C]">{project.title}</h2>
          </div>
          <CloseButton onClick={close} testId="project-close" />
        </div>
        <div className="mt-5 overflow-hidden rounded-2xl">
          <ProjectArt id={project.id} className="aspect-[4/3] w-full" />
        </div>
        <p className="mt-5 text-[14px] leading-relaxed text-[#4b4f57]">{project.detail}</p>
        <dl className="mt-5 grid grid-cols-3 gap-3 text-[12px]">
          {project.facts.map(([k, v]) => (
            <div key={k} className="rounded-xl bg-white p-3">
              <dt className="text-[#7a7f88]">{k}</dt>
              <dd className="mt-0.5 font-medium text-[#18191C]">{v}</dd>
            </div>
          ))}
        </dl>
      </Modal>
    </main>
  );
}
