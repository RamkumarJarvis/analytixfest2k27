"use client";

import { motion, useReducedMotion } from "motion/react";
import { ArrowUp, ArrowUpRight, Phone, MapPin } from "lucide-react";
import LetterSwap from "./3d-letter-swap";
const contacts = [
  { name: "Thirumalai Rajan S", role: "President", number: "+91 93632 78829" },
  { name: "Balaji G", role: "Secretary", number: "+91 63831 36133" },
];
const links = ["About", "Events", "Schedule"];

export default function Footer2({ home }: { home: boolean }) {
  const reduce = useReducedMotion();
  const containerVariants = {
    hidden: { opacity: 1 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.06 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 1, y: reduce ? 0 : 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
      },
    },
  };

  return (
    <footer id="contact" className="relative overflow-hidden">
      <div className="walk">
        <img
          src="/campus-walk.webp"
          alt=""
          width={1920}
          height={812}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-top"
        />
      </div>

      <div className="relative">
        <div className="relative footer-sheet">
          <div className="absolute left-0 top-0 z-10 -translate-y-full">
            <svg
              width="614"
              height="153"
              viewBox="0 0 614 153"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="relative top-px h-auto w-[112px] sm:w-[180px] lg:w-[250px]"
            >
              <path
                d="M0 0H451.601C467.78 0 483.071 7.75893 491.954 21.2815C558.518 122.612 538.359 153.074 614 153H0V0Z"
                className="fill-[var(--paper)]"
              />
            </svg>
          </div>

          <div className="absolute right-0 top-0 z-10 -translate-y-full">
            <svg
              width="614"
              height="153"
              viewBox="0 0 614 153"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="relative top-px h-auto w-[112px] scale-x-[-1] sm:w-[180px] lg:w-[250px]"
            >
              <path
                d="M0 0H451.601C467.78 0 483.071 7.75893 491.954 21.2815C558.518 122.612 538.359 153.074 614 153H0V0Z"
                className="fill-[var(--paper)]"
              />
            </svg>
          </div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.15 }}
            className="footer-content"
          >
            <motion.div variants={itemVariants} className="footer-title">
              <img src="/crest.png" width="46" height="65" alt="" />
              <h2>
                AnalytixFest <em>2K27</em>
              </h2>
              <p>PG Department of Data Science · Bishop Heber College</p>
            </motion.div>
            <motion.div variants={itemVariants} className="footer-directory">
              <div className="venue">
                <p className="eyebrow">Venue</p>
                <strong>Multipurpose Auditorium</strong>
                <a href="https://www.google.com/maps/search/?api=1&query=Bishop+Heber+College+Tiruchirappalli">
                  <MapPin /> Puthur, Tiruchirappalli <ArrowUpRight />
                </a>
              </div>
              {contacts.map((person) => (
                <div key={person.role}>
                  <p className="eyebrow">{person.role}</p>
                  <strong>{person.name}</strong>
                  <a href={"tel:" + person.number.replaceAll(" ", "")}>
                    <Phone />
                    {person.number}
                  </a>
                </div>
              ))}
            </motion.div>
            <motion.div variants={itemVariants} className="footer-end">
              <nav aria-label="Footer">
                {links.map((label) => (
                  <a key={label} href={"/#" + label.toLowerCase()}>
                    <LetterSwap
                      as="span"
                      staggerInterval={0.018}
                      duration={0.28}
                      backColor="var(--clay)"
                    >
                      {label}
                    </LetterSwap>
                  </a>
                ))}
              </nav>
              <a className="btn" href={home ? "/register" : "/"}>
                {home ? "Register now" : "Festival home"} <ArrowUpRight />
              </a>
              <a className="up" href="#top">
                Back to top <ArrowUp />
              </a>
            </motion.div>
          </motion.div>
        </div>
      </div>
    </footer>
  );
}
