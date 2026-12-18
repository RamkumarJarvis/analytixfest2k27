import { events } from "../events.json";

export const groups = ["Flagship", "Technical", "Non-technical"] as const;
export const programme = events.map((event, id) => ({
  ...event,
  id,
  slug: event.activity.toLowerCase().replaceAll(" ", "-"),
  group:
    groups[
      event.category === "FLAGSHIP" ? 0 : event.category === "TECHNICAL" ? 1 : 2
    ],
  team:
    event.minimum === event.maximum
      ? `Team of ${event.minimum}`
      : event.minimum === 1
        ? event.maximum === 2
          ? "Solo or pair"
          : `Solo or 2–${event.maximum}`
        : `Team of ${event.minimum}–${event.maximum}`,
}));

export const selectionGuide =
  "Choose one event, or pair one technical event with one non-technical event. For example, you can enter Bug Flayer and Ad-Zap together. Buildathon and IPL Auction must each be entered alone.";
