import ProjectArt from "./ProjectArt";
import { PROJECTS } from "@/lib/projects";

const METRICS: [string, string][] = [
  ["2011", "Founded"],
  ["2", "Studios, Cape Town and Aarau"],
  ["2 590 m2", "Built across featured projects"],
];

type Props = {
  onOpenProject: (index: number) => void;
  onStart: () => void;
};

export default function SelectedWorks({ onOpenProject, onStart }: Props) {
  return (
    <>
      <section
        id="selected-works"
        data-section="selected-works"
        data-testid="selected-works"
        className="bg-[#111214] px-5 pb-24 pt-24 text-[#F2F3F4] md:px-9 md:pb-32 md:pt-32"
      >
        <div className="mx-auto max-w-[1280px]">
          <p className="text-[12px] uppercase tracking-[0.08em] text-[#8A8F98]">Studio showcase</p>
          <h2 className="mt-3 text-[clamp(2.4rem,6vw,5.6rem)] font-medium leading-[0.98] tracking-[-0.04em]">
            Selected Works
          </h2>

          <ul className="mt-14 grid gap-6 md:grid-cols-3">
            {PROJECTS.map((project, i) => (
              <li key={project.id}>
                <button
                  type="button"
                  onClick={() => onOpenProject(i)}
                  data-testid={`work-${project.id}`}
                  className="group block w-full text-left"
                >
                  <span className="block overflow-hidden rounded-[20px]">
                    <ProjectArt
                      id={project.id}
                      className="aspect-[4/3] w-full transition duration-500 group-hover:scale-[1.03]"
                    />
                  </span>
                  <span className="mt-4 flex items-baseline justify-between gap-3">
                    <span className="text-[18px] font-medium tracking-[-0.02em]">{project.title}</span>
                    <span className="text-[12px] tabular-nums text-[#8A8F98]">{project.year}</span>
                  </span>
                  <span className="mt-1 block text-[13px] leading-[1.45] text-[#A9AEB6]">{project.blurb}</span>
                </button>
              </li>
            ))}
          </ul>

          <dl className="mt-20 grid gap-8 border-t border-white/10 pt-10 md:grid-cols-3">
            {METRICS.map(([value, label]) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className="mt-1 text-[13px] text-[#A9AEB6]">{label}</dt>
                <dd className="text-[clamp(1.8rem,3.4vw,3rem)] font-medium tracking-[-0.03em]">{value}</dd>
              </div>
            ))}
          </dl>

          <div id="studio" data-testid="studio" className="mt-20 grid gap-8 md:grid-cols-3">
            <h3 className="text-2xl font-medium tracking-[-0.03em] md:col-span-1">The studio</h3>
            <p className="text-[15px] leading-relaxed text-[#A9AEB6] md:col-span-2">
              Akler &amp; Stone is an independent architecture practice working across Cape Town and Aarau. We keep the
              team small, draw everything by hand first and stay with each building from the first sketch to the last
              handover.
            </p>
          </div>

          <div className="mt-16">
            <button
              type="button"
              onClick={onStart}
              data-testid="start-project-works"
              className="h-12 rounded-full bg-[#F2F3F4] px-7 text-[14px] font-medium tracking-[-0.01em] text-[#111214] transition hover:bg-white"
            >
              Start a Project
            </button>
          </div>
        </div>
      </section>

      <footer className="bg-[#111214] px-5 pb-10 text-[12px] text-[#8A8F98] md:px-9">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-2 border-t border-white/10 pt-6 md:flex-row md:justify-between">
          <span>&copy; 2026 Akler &amp; Stone</span>
          <span>Cape Town and Aarau</span>
        </div>
      </footer>
    </>
  );
}
