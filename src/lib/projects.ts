export type Project = {
  id: "kloof" | "aarau" | "bantry";
  title: string;
  place: string;
  year: string;
  blurb: string;
  detail: string;
  facts: [string, string][];
};

export const PROJECTS: Project[] = [
  {
    id: "kloof",
    title: "Kloof Ridge Pavilion",
    place: "Cape Town",
    year: "2025",
    blurb: "A glass and raw concrete pavilion that floats above the ridge line.",
    detail:
      "Four thin slabs step down the slope, each cantilevered over native planting. Cross ventilation and deep eaves keep the interior cool without mechanical cooling for most of the year.",
    facts: [
      ["Floor area", "420 m2"],
      ["Structure", "Cast concrete, steel"],
      ["Status", "Completed"],
    ],
  },
  {
    id: "aarau",
    title: "Aarau Timber Lofts",
    place: "Aarau",
    year: "2024",
    blurb: "Twelve cross laminated timber lofts around a shared garden court.",
    detail:
      "A prefabricated timber frame was assembled on site in eleven weeks. Generous double height rooms face the court, while the street side stays calm and quiet.",
    facts: [
      ["Floor area", "1 860 m2"],
      ["Structure", "CLT, glulam"],
      ["Status", "Completed"],
    ],
  },
  {
    id: "bantry",
    title: "Bantry Courtyard House",
    place: "Bantry Bay",
    year: "2026",
    blurb: "A quiet family home organised around one sheltered stone courtyard.",
    detail:
      "Thick masonry walls hold heat in winter and shade in summer. Every room opens to the courtyard, with the sea glimpsed through a single framed opening on the upper level.",
    facts: [
      ["Floor area", "310 m2"],
      ["Structure", "Stone, timber roof"],
      ["Status", "On site"],
    ],
  },
];
