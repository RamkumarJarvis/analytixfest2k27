import festival from "../events.json" with { type: "json" };
const { events, advertisedFeeINRPerParticipant: fee } = festival;
export type Entry = {
  college: string;
  phone: string;
  teams: { id: number; people: { name: string; email: string }[] }[];
};
export function price(entry: Entry) {
  const { teams, college, phone } = entry;
  if (
    typeof college !== "string" ||
    college.trim().length < 2 ||
    college.length > 150 ||
    typeof phone !== "string" ||
    !/^\d{10}$/.test(phone)
  )
    throw Error("Enter your college and 10-digit mobile number.");
  if (!Array.isArray(teams) || teams.length < 1 || teams.length > 2)
    throw Error("Select one or two events.");
  const roster = new Map<string, string>(),
    categories = new Set();
  for (const { id, people } of teams) {
    const e = events[id];
    if (
      !Number.isInteger(id) ||
      !e ||
      categories.has(e.category) ||
      (e.standalone && teams.length > 1)
    )
      throw Error("Choose a valid event combination.");
    categories.add(e.category);
    if (
      !Array.isArray(people) ||
      people.length < e.minimum ||
      people.length > e.maximum
    )
      throw Error("Check the team size.");
    const seen = new Set();
    for (const person of people) {
      const email = person.email.trim().toLowerCase(),
        name = person.name.trim().toLowerCase();
      if (
        name.length < 2 ||
        name.length > 100 ||
        email.length > 150 ||
        !/^\S+@[^@\s]+\.\S+$/.test(email)
      )
        throw Error("Each participant needs a name and a valid email address.");
      if (seen.has(email))
        throw Error("Use a different email for each team member.");
      if (roster.has(email) && roster.get(email) !== name)
        throw Error("Use the same name for a returning participant.");
      roster.set(email, name);
      seen.add(email);
    }
  }
  return roster.size * fee;
}
