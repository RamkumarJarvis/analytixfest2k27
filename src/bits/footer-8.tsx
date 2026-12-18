"use client";
import { ArrowUp, ArrowUpRight, Phone, MapPin, Globe } from "lucide-react";

const directions =
  "https://www.google.com/maps/search/?api=1&query=Bishop+Heber+College+Tiruchirappalli";
const shortcuts = [
  { label: "College website", href: "https://bhc.edu.in/", icon: Globe },
  { label: "Campus directions", href: directions, icon: MapPin },
];
const contacts = [
  { name: "Thirumalai Rajan S", role: "President", number: "+91 93632 78829" },
  { name: "Balaji G", role: "Secretary", number: "+91 63831 36133" },
];

export default function Footer8({ home }: { home: boolean }) {
  const cols = [
    {
      title: "Festival",
      body: (
        <nav aria-label="Footer" className="flex flex-col items-start gap-2">
          {["About", "Events", "Schedule"].map((label) => (
            <a key={label} href={"/#" + label.toLowerCase()} aria-label={label}>
              {label}
            </a>
          ))}
          <a
            className="inline-flex items-center gap-1 font-semibold text-[var(--clay)]"
            href={home ? "/register" : "/"}
          >
            {home ? "Register" : "Festival home"} <ArrowUpRight size={16} />
          </a>
        </nav>
      ),
    },
    {
      title: "Venue",
      body: (
        <>
          <p>
            Multipurpose Auditorium
            <br />
            Bishop Heber College
            <br />
            Puthur, Tiruchirappalli 620017
          </p>
          <a
            className="mt-2 inline-flex items-center gap-1 font-semibold text-[var(--clay)]"
            href={directions}
          >
            Get directions <ArrowUpRight size={16} />
          </a>
        </>
      ),
    },
    {
      title: "Contact",
      body: (
        <div className="grid gap-3">
          {contacts.map((person) => (
            <div key={person.role}>
              <p>
                {person.name}{" "}
                <small>
                  <span className="max-[560px]:hidden">· </span>
                  {person.role}
                </small>
              </p>
              <a
                className="inline-flex items-center gap-2 font-medium"
                href={"tel:" + person.number.replaceAll(" ", "")}
              >
                <Phone size={14} />
                {person.number}
              </a>
            </div>
          ))}
        </div>
      ),
    },
  ];
  return (
    <footer
      id="contact"
      tabIndex={-1}
      className="relative w-full overflow-hidden"
    >
      <div className="wrap">
        <div className="footer-content">
          <div className="flex flex-col items-start gap-4">
            <a className="brand" href="/">
              <img src="/crest.png" alt="" />
              <span>
                AnalytixFest <em>2K27</em>
              </span>
            </a>
            <p>
              PG Department of Data Science
              <br />
              Bishop Heber College
            </p>
            <div className="flex gap-2">
              {shortcuts.map(({ label, href, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  aria-label={label}
                  title={label}
                  className="grid size-11 place-items-center rounded-full border border-[#b9bfb1] transition-colors hover:bg-[var(--paper)]"
                >
                  <Icon size={18} />
                </a>
              ))}
            </div>
          </div>
          {cols.map((col) => (
            <div key={col.title}>
              <h3 className="eyebrow mb-4">{col.title}</h3>
              {col.body}
            </div>
          ))}
        </div>
        <div className="footer-mark" aria-hidden="true">
          AnalytixFest
        </div>
      </div>
      <div className="border-t border-[#c9cebf]">
        <div className="wrap flex items-center justify-between gap-4 py-6 text-sm">
          <p>© 2027 Bishop Heber College</p>
          <a
            className="up inline-flex shrink-0 items-center gap-2 font-medium"
            href="#top"
          >
            Back to top <ArrowUp size={16} />
          </a>
        </div>
      </div>
    </footer>
  );
}
