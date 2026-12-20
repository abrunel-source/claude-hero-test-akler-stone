"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CHAPTERS, UNITS, type Chapter, type ChapterId } from "@/lib/chapters";
import { mountCinema, type Cinema } from "@/lib/cinema-engine";
import Blueprint from "./Blueprint";
import { GLASS } from "./glass";
import Modal, { CloseButton } from "./Modal";
import ViewingForm from "./ViewingForm";

type Panel = null | "menu" | "viewing";

function Mark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 21V11a8 8 0 0 1 16 0v10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M8 21V12a4 4 0 0 1 8 0v9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export default function CinemaWalkthrough() {
  const [panel, setPanel] = useState<Panel>(null);
  const [unit, setUnit] = useState<string>(UNITS[1].id);
  const [active, setActive] = useState<ChapterId>("arrival");
  const runwayRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const blueprintRef = useRef<HTMLDivElement>(null);
  const unitsRef = useRef<HTMLDivElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const bubbleRefs = useRef<Partial<Record<ChapterId, HTMLElement | null>>>({});
  const cinemaRef = useRef<Cinema | null>(null);

  useEffect(() => {
    const runway = runwayRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    const blueprint = blueprintRef.current;
    if (!runway || !stage || !canvas || !blueprint) return;
    const cinema = mountCinema({
      runway,
      stage,
      canvas,
      blueprint,
      bubbles: bubbleRefs.current,
      units: unitsRef.current,
      readout: readoutRef.current,
      onChapter: setActive,
    });
    cinemaRef.current = cinema;
    return () => {
      cinema.destroy();
      cinemaRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (panel) cinemaRef.current?.pause();
    else cinemaRef.current?.resume();
  }, [panel]);

  const close = useCallback(() => setPanel(null), []);
  const goTo = (chapter: Chapter) => cinemaRef.current?.scrollToChapter(chapter);
  const openViewing = (preset?: string) => {
    if (preset) setUnit(preset);
    setPanel("viewing");
  };

  return (
    <main>
      <div ref={runwayRef} className="relative h-[800vh]" data-testid="runway">
        <section
          ref={stageRef}
          className="sticky top-0 h-[100svh] min-h-[560px] touch-pan-y overflow-hidden bg-[#1b1a18]"
          data-testid="stage"
          data-frame-index="0"
          data-active-chapter="arrival"
          data-scroll-progress="0.00"
          data-blueprint-opacity="1.00"
          aria-label="The Akler Residence scroll walkthrough"
        >
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Cinematic walkthrough of The Akler Residence"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <Blueprint ref={blueprintRef} />

          <div className="pointer-events-none absolute inset-0 z-10">
            {CHAPTERS.map((c) => (
              <div
                key={c.id}
                ref={(el) => {
                  bubbleRefs.current[c.id] = el;
                }}
                data-story-bubble={c.id}
                style={{ opacity: 0, visibility: "hidden" }}
                className={`absolute bottom-5 left-4 right-16 rounded-[20px] p-4 md:bottom-8 md:left-9 md:right-auto md:w-[340px] ${
                  c.id === "golden-hour" ? "max-md:bottom-auto max-md:top-[84px]" : ""
                } ${GLASS}`}
              >
                <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#6a5a43]">
                  {c.number} · {c.title}
                </p>
                <p className="mt-1.5 text-[13px] leading-[1.45] text-[#33363c]">{c.body}</p>
                <p className="mt-3 inline-block rounded-full bg-[#18191C] px-3 py-1 text-[11px] font-medium tracking-[0.02em] text-white">
                  {c.pill}
                </p>
              </div>
            ))}
          </div>

          <div
            ref={unitsRef}
            data-units
            style={{ opacity: 0, visibility: "hidden" }}
            className="absolute inset-x-0 bottom-4 z-20 px-3 md:inset-x-auto md:bottom-8 md:right-24 md:px-0"
          >
            <ul
              className={`grid grid-cols-3 gap-2 rounded-[22px] p-2 md:gap-3 md:p-3 ${GLASS}`}
              aria-label="Unit availability"
              data-testid="unit-cards"
            >
              {UNITS.map((u) => (
                <li
                  key={u.id}
                  className="flex min-w-0 flex-col justify-between rounded-2xl bg-white/70 p-2.5 md:w-[180px] md:p-3"
                >
                  <span>
                    <span className="block text-[10px] uppercase tracking-[0.1em] text-[#6a5a43]">Available</span>
                    <span className="mt-0.5 block text-[12px] font-medium leading-tight tracking-[-0.01em] md:text-[14px]">
                      {u.label} · {u.size}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => openViewing(u.id)}
                    data-testid={`unit-${u.id}`}
                    className="mt-2 h-8 rounded-full bg-[#18191C] px-3 text-[11px] font-medium text-white transition hover:bg-[#33363c]"
                  >
                    Enquire
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-1.5 px-3 pt-5 md:px-9 md:pt-7">
            <Link
              href="/"
              prefetch={false}
              className={`flex h-11 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[14px] font-medium tracking-[-0.02em] md:px-4 md:text-[15px] ${GLASS}`}
            >
              <span className="max-sm:hidden">
                <Mark />
              </span>
              Akler &amp; Stone
            </Link>
            <nav className="flex items-center gap-2" aria-label="Primary">
              <button
                type="button"
                onClick={() => openViewing()}
                data-testid="book-viewing-top"
                className="flex h-11 items-center whitespace-nowrap rounded-full bg-[#18191C] px-3 text-[10px] md:px-4 md:text-[11px] font-medium uppercase tracking-[0.06em] text-white transition hover:bg-[#33363c]"
              >
                Book Viewing
              </button>
              <button
                type="button"
                onClick={() => setPanel("menu")}
                data-testid="menu-open"
                className={`flex h-11 items-center gap-2 rounded-full pl-3 pr-1.5 text-[10px] md:gap-3 md:pl-4 md:text-[11px] font-medium uppercase tracking-[0.06em] ${GLASS}`}
              >
                Menu
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#18191C]" aria-hidden="true">
                  <span className="flex gap-[3px]">
                    <i className="block h-[4px] w-[4px] rounded-full bg-white" />
                    <i className="block h-[4px] w-[4px] rounded-full bg-white" />
                  </span>
                </span>
              </button>
            </nav>
          </header>

          <nav
            data-chapter-rail
            aria-label="Chapters"
            className={`absolute right-2 top-1/2 z-20 flex -translate-y-1/2 flex-col items-end gap-1 rounded-[22px] p-1 md:right-5 md:p-1.5 ${GLASS}`}
          >
            {CHAPTERS.map((c) => (
              <button
                key={c.id}
                type="button"
                data-stop={c.id}
                aria-label={`${c.number} ${c.label}`}
                aria-current={active === c.id ? "true" : undefined}
                onClick={() => goTo(c)}
                className="group flex h-8 min-w-8 items-center justify-center gap-2 rounded-full px-1.5 text-[11px] font-medium tracking-[0.02em] text-[#4b4f57] transition hover:bg-white aria-[current=true]:bg-[#18191C] aria-[current=true]:text-white md:justify-end md:px-3"
              >
                <span className="hidden md:inline" aria-hidden="true">
                  {c.number} {c.label}
                </span>
                <span className="block h-2 w-2 rounded-full bg-current opacity-80 md:hidden" aria-hidden="true" />
              </button>
            ))}
            <span
              ref={readoutRef}
              data-rail-progress
              className="hidden w-full px-3 pb-1 pt-0.5 text-right text-[10px] tracking-[0.1em] text-[#4b4f57] md:block"
              aria-hidden="true"
            >
              0%
            </span>
          </nav>
        </section>
      </div>

      <footer className="bg-[#18191C] px-6 py-8 text-[12px] leading-relaxed text-[#b9bcc3]">
        <p>The Akler Residence by Akler &amp; Stone. An interactive preview: no enquiry is sent or stored.</p>
      </footer>

      <Modal open={panel === "menu"} onClose={close} label="Navigation" variant="drawer" testId="menu-drawer">
        <div className="flex items-center justify-between">
          <span className="text-[13px] uppercase tracking-[0.06em] text-[#4b4f57]">Menu</span>
          <CloseButton onClick={close} testId="menu-close" />
        </div>
        <ul className="mt-10 space-y-1">
          {CHAPTERS.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                data-menu-chapter={c.id}
                onClick={() => {
                  close();
                  goTo(c);
                }}
                className="block py-1 text-left text-[clamp(1.6rem,5vw,2.4rem)] font-medium tracking-[-0.04em] text-[#18191C] transition hover:translate-x-1 hover:text-[#585D66]"
              >
                {c.number} {c.label}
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
        <ViewingForm initialUnit={unit} onClose={close} />
      </Modal>
    </main>
  );
}
