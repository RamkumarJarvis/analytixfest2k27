// Participant-facing summaries of the supplied event sheets and AF2K27 dossier.
// Keep the draft Adaptathon proposals separate from the confirmed sprint rules.
type Book = {
  sections: [heading: string, ...points: string[]][];
  check?: string;
  draft?: string[];
};

export const rulebooks: Record<string, Book> = {
  buildathon: {
    sections: [
      [
        "Before the sprint",
        "Bring your own laptops with your development environment ready. Pick a public repository with a recognised open-source licence. A public page alone is insufficient.",
        "Choose a specific feature, module or problem you can tackle in 100 minutes. Avoid paid services, special hardware or dependencies you cannot access.",
        "Declare the repository, licence, original behaviour, target component and proposed change before you start. The event leads will supply the forms.",
      ],
      [
        "The 100-minute build",
        "Make a working change to the chosen repository. An unrelated project, a slide deck or an isolated code snippet will not demonstrate the adaptation.",
        "Keep evidence of what changed. Save tests, logs, screenshots or before-and-after outputs, and identify any simulated or untested results.",
        "Respect licences and data permissions. Credit the original project and disclose any external resources or AI assistance. Check the permitted tools with the coordinators first.",
      ],
      [
        "Submission and defence",
        "Hand in your adapted project folder and completion report. Include the original repository link, changed files, setup instructions, results and known limitations.",
        "Show the panel what works. Be ready to explain your decisions, how you checked the result, what failed and what you would do next.",
      ],
    ],
    draft: [
      "The Adaptathon working draft proposes a declaration covering your minimum result, setup risks, fallback and test plan. It allows a single component with sample data or mocks, or a patch with static checks if you disclose that it could not run.",
      "The proposed CRAFT rubric gives 80% to the submission. Understanding the project carries 15%, relevance and originality 10%, engineering 25%, validation 25% and documented reasoning 5%.",
      "The remaining 20% covers the pitch. Explanation, demo clarity and communication each carry 4%, and technical defence carries 8%. The proposed five minutes split into one for context, two for the demo and two for questions.",
      "Confirm the rubric, slot length, upload method, internet access and AI policy before relying on this draft.",
    ],
  },
  "paper-presentation": {
    sections: [
      [
        "Who can present",
        "Each participant may present with only one team. Carry a valid college ID and wear formal dress.",
        "The event sheet allows spot registration. Confirm availability and the submission deadline with the coordinators before travelling.",
      ],
      [
        "Abstract screening",
        "Submit a 250–300 word PDF abstract. A full paper is unnecessary. Present original research, an applied project or a structured technical review.",
        "Describe the problem, your method and the key findings or expected outcome. Shortlisted teams proceed to the presentation.",
      ],
      [
        "Prepare your slides",
        "Aim for 10–12 slides in PowerPoint. Email the final deck in advance as TeamName_Topic.pptx. Ask the coordinators for the submission address.",
        "Bring a USB backup and prepare to present offline. Arrive 30 minutes early to check the emailed slides on the presentation system.",
      ],
      [
        "Your 13 minutes",
        "Present for 10 minutes, then answer questions for three. The warning bell rings at eight minutes and the final bell at ten. Going over time costs points.",
        "Explain the work in your own words. Reading slides or notes verbatim is penalised. Everyone is encouraged to present or answer questions.",
      ],
      [
        "How you are scored",
        "Technical depth and research quality carry 35%. Judges look for a relevant problem, a rigorous method and original work.",
        "Delivery and answers each carry 25%. The final 15% covers readable slides, diagrams, structure and citations. The panel and coordinators have the final say.",
      ],
    ],
  },
  "bug-flayer": {
    sections: [
      [
        "Before you start",
        "Report before the event with your college ID. Follow the coordinators’ instructions. The committee may revise the rules.",
        "No phones, internet, AI tools or outside help in either round. Cheating leads to disqualification. Late submissions are rejected.",
      ],
      [
        "Quiz · 20 minutes",
        "All teams answer 30 multiple-choice questions on data structures and algorithms, Java and Python. Choose one correct answer from four options.",
        "Each correct answer earns one mark, up to 30. There is no negative marking. The top six teams advance.",
      ],
      [
        "Debugging · 40 minutes",
        "Find and fix errors in seven programs across the same topics. Look for syntax and logic errors, runtime failures and wrong outputs.",
        "Run every corrected program, verify its output and submit all seven before time runs out. The 70 marks cover finding errors, correcting code, execution and accuracy.",
      ],
      [
        "Tied scores",
        "The faster submission ranks higher, including a tie for sixth place in the quiz. The judges and organising committee make the final decision.",
      ],
    ],
  },
  "data-investigation": {
    sections: [
      [
        "Bring your laptop",
        "Your own laptop is mandatory. Use only Microsoft Excel or Power BI to create the dashboard. Follow the coordinators’ instructions and work professionally.",
      ],
      [
        "Quiz · 20 minutes",
        "Everyone takes the quiz on Python, data cleaning, preprocessing, visualisation and interpretation. The highest-scoring teams advance.",
      ],
      [
        "Dashboard · 60 minutes",
        "Inspect the supplied dataset for errors and missing values. Clean and prepare the data, then build an interactive dashboard that makes the findings clear.",
        "Create the work yourselves. Copying from another team or an online source results in immediate disqualification.",
      ],
      [
        "Present · 3 minutes",
        "Explain your visualisation to the judges in three minutes. Afterwards, answer questions about the dashboard. The panel’s decision is final and cannot be appealed.",
      ],
    ],
  },
  "prompt-engineering": {
    sections: [
      [
        "Study the reference",
        "In the Prompt Smash challenge, the organisers reveal an image at the start. Study the subject, framing, colours and light, then write your own prompt.",
        "You have 30–40 minutes. The organisers will announce the exact limit before the round.",
      ],
      [
        "Generate the image",
        "Use DALL·E, ChatGPT, Stable Diffusion or another tool approved by the organisers. Create both the prompt and the image during the event.",
        "Do not use copied prompts, pre-generated images or commercial site-builder templates. Copying, outside assistance or unauthorised tools can lead to disqualification. Follow the festival dress and conduct rules.",
      ],
      [
        "Submit both parts",
        "Send the final image and the exact prompt used to generate it. Follow the announced format and submission method. Late work may be rejected.",
      ],
      [
        "Judging",
        "The image challenge sheet gives the closest visual match the most weight. Judges also assess how clearly the prompt describes the image, visual quality and creativity. Their decision is final.",
      ],
    ],
    check:
      "The symposium dossier lists different judging criteria. Confirm the final rubric with the coordinators.",
  },
  "ipl-auction": {
    sections: [
      [
        "Enter as a pair",
        "Each college may send one two-person team per department. Only registered teammates may bid. Enter this event on its own in the festival form.",
      ],
      [
        "IPL quiz · 25 minutes",
        "Answer 20 multiple-choice questions about the IPL from 2008 to 2026. Discuss answers with your teammate only. Phones and outside help are forbidden.",
        "A correct answer earns one mark. A wrong or blank answer loses one mark. Submit on time. Answers are locked after submission.",
        "The top eight teams advance. A faster submission wins a tie. The organisers decide qualification.",
      ],
      [
        "Bidding with ₹100 crore",
        "Draw a hidden franchise at random. You cannot exchange it. Stay within your virtual budget and follow the auctioneer’s increments from the announced base price.",
        "Call bids clearly. The highest valid bid wins. Accepted bids are binding and the player joins your squad when the auctioneer calls sold. Unsold players do not return.",
        "Bidding beyond your budget or submitting an invalid squad disqualifies your team. Other misconduct may also lead to disqualification.",
      ],
      [
        "Build a 12-player squad",
        "Select four batters, four bowlers, two all-rounders, one wicketkeeper and one Impact Player. Submit your playing XI and the Impact Player after the auction.",
        "Exactly four of the 12 must be overseas players. At most four may be in the playing XI.",
      ],
      [
        "Scoring and ties",
        "Every player, including the Impact Player, scores up to 10 points. The two highest totals out of 120 take first and second place.",
        "For a tie, compare the sum of each team’s best five players first. If still tied, compare overseas player totals, then remaining budget. The higher figure wins each comparison.",
      ],
    ],
  },
  "corporate-walk": {
    sections: [
      [
        "Dress and entry",
        "Walk solo or with up to three teammates. Mixed-gender groups are not permitted. Wear formal or business-casual attire.",
        "Arrive on time, follow stage cues and maintain professional conduct and sportsmanship. Violations may lead to disqualification.",
      ],
      [
        "Corporate style walk",
        "Walk with confidence, poise and a positive attitude. Creative poses and distinctive walking styles are welcome. Groups should stay in sync throughout.",
        "Judges consider your outfit, confidence, personality, creativity and overall presentation.",
      ],
      [
        "Walk, freeze and perform",
        "The organisers announce a random workplace situation. Improvise immediately using expressions, gestures and body language.",
        "Freeze as soon as the music stops. Your pose must convey the situation without words. Judges assess interpretation, expression, spontaneity, confidence and creativity. Their decision is final.",
      ],
    ],
  },
  "ad-zap": {
    sections: [
      [
        "Prepare for screening",
        "If there is a preliminary round, one teammate writes an advertisement script for the assigned title in five minutes. The dossier says the top five teams then advance. Without screening, teams go straight to the final.",
      ],
      [
        "Draw your topic",
        "Draw lots for the topic and performance order. Your team has five minutes to prepare. You may dress to suit your concept.",
      ],
      [
        "Five minutes on stage",
        "Every teammate must take an active part. Keep the performance ethical, professional and appropriate for the symposium.",
        "Report when called and finish within five minutes. Missing your slot or exceeding the limit can disqualify your team. The judges’ decision is final.",
      ],
    ],
    check:
      "The event sheet calls for screening above 10 teams, while the dossier says above five. Ask whether your team needs to prepare for screening.",
  },
  "treasure-hunt": {
    sections: [
      [
        "One team per college",
        "Coordinate with your college before entering. The qualifying test covers general knowledge and general aptitude. The highest-scoring teams move on.",
      ],
      [
        "Follow the clues",
        "Solve clues in the given order. Complete each checkpoint task as instructed and finish each round within the announced time limit.",
        "Leave clues intact. Phones and electronic devices are prohibited unless a coordinator explicitly permits one for a particular clue.",
      ],
      [
        "Stay safe and independent",
        "Work only with your teammates. No help from other teams, students, faculty or outsiders.",
        "Follow campus safety rules and the organisers’ directions. Outside help, tampering with clues or unsafe conduct leads to immediate disqualification.",
      ],
    ],
  },
};
