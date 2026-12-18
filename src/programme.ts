import { events } from "../events.json";

export const groups = ["Technical", "Non-technical", "Standalone"] as const;
export const programme = events.map((event, id) => ({
  ...event,
  id,
  group: groups[event.standalone ? 2 : event.category === "TECHNICAL" ? 0 : 1],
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
  "Choose one event, or pair one technical event with one non-technical event. For example, you can enter Bug Flayer and Ad-Zap together. Buildathon and Franchise Auction must each be entered alone.";
