# AnalytixFest 2K27

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. With the site on localhost port 4321 and Chrome installed, `node check.mjs` exercises the home and registration pages at three widths. Production uses `npm run build` followed by `npm start`.

## Vercel preview

`vercel.json` builds a static preview with `VERCEL=1 npm run build`. Pages are static. Vercel runs the separate api/enrol.ts function for Google Forms only. Without the Forms configuration, registration is preview-only. Razorpay and SQLite are disabled on this host. A plain `npm run build` still produces the Node server with SQLite storage.

To try it locally, run `VERCEL=1 npm run build`, then `VERCEL=1 npx astro preview --port 4579`, then `node tests/preview.mjs`. This replaces dist/, so run `npm run build` again before `npm start`.

## Google Forms collection

The college form uses direct submission because the college limits Apps Script web apps to signed-in campus users. Set FORM_DIRECT=true and a private random FORM_SECRET of at least 32 characters on the server at build and runtime. Keep this key stable and backed up for verification. Start a local Node build with `node --env-file=.env.local dist/server/entry.mjs`. Never expose this key in browser code.

Keep editor access restricted, the results summary off and respondent access set to anyone with the link. The server posts to the published form using the question IDs in src/form-record.ts. This relies on Google's HTML and can break if Google changes the form. Keep the confirmation message beginning with “AnalytixFest 2K27 response received.” Recheck IDs when replacing questions. A retry can create another row with the same reference. Always verify the export and count each valid reference once. Direct Google Form entries are untrusted, including the payment status. Test a complete submission with organiser consent before opening the website to students.

### Optional Apps Script integration for accounts allowing external web apps

Leave FORM_DIRECT unset for this option. The form owner runs setup in integrations/Registration.gs in a new standalone Google Apps Script project. Open the logged edit link to check the form. Keep the form, script and response access private. Deploy the script as a web app executing as the owner, accessible to anyone with the URL. The script rejects requests without the shared secret. Set FORM_WEB_APP to the deployment /exec URL and FORM_SECRET to the generated script property of the same name. Use private server environment variables for both build and runtime. Rebuild after changing them. Keep response fields in the original order. Confirm a test registration appears in the Responses tab before opening registration.

The review button submits only after a deliberate click. The server validates pairings and sizes and calculates the estimate. The reference is derived from the submitted details and a server secret. Exact retries use the same reference. Changing a roster creates a new entry. Responses are unpaid until reconciled separately. The integration does not store contact details in browser storage. Run node tests/form-record.mjs for a simulated Apps Script round trip.

### Checking a response export

Download the original Google Forms CSV, extract it outside the repository and keep it private. With FORM_SECRET set in the environment, run `python3 integrations/verify.py /path/to/responses.csv`. It prints row numbers and verified references without listing contact details. Count only the first verified row for each reference. Investigate unverified rows and keep the original answers unchanged. A valid signature confirms the website issued the reference for those answers. It does not confirm payment or identity.

## Checkout

On Node, configuring both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET enables the separate payment flow in place of Google Forms collection. Use test credentials first. Configure automatic capture and serve over HTTPS. Never expose the secret in client code. Use a single Node service with persistent, private storage for data/entries.sqlite. Back up that file and restrict access because it holds participant information.

The server creates INR orders for ₹250 per distinct participant email. A reference can be used to resume payment or check status. The server fetches the order's payments directly from Razorpay and checks capture, order, currency and amount before issuing a printable receipt. Status is reconciled on lookup. There is no background webhook, email delivery or organiser dashboard.

Before opening public registration, verify organiser approval of the fee calculation, schedule, college imagery, rules and merchant account. Set registration dates and capacity, publish privacy and refund terms, add production rate limits and test cancellation, pending payment and recovery with the merchant sandbox. See brief.md for discrepancies.

## Design references

Bishop Heber College supplied the visual reference, crest and campus photograph (https://bhc.edu.in/bhc-logo.png and https://bhc.edu.in/assets/home/fallback_vedio.jpg). Event facts are from https://analytixfest2k27.vercel.app/. The day and dusk entrance images are AI adaptations of [BishopCllg2.jpg by Vishal ruv](https://commons.wikimedia.org/wiki/File:BishopCllg2.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with altered framing, lighting and surroundings. The nine event images are AI-generated illustrations of the activities. They do not document actual attendees. The event sheets and AF2K27 dossier inform src/rulebooks.ts. Team sizes follow the event sheets, rooms follow the dossier, and Treasure Hunt uses the 3:45–4:30 PM time from its sheet. Confirm Classroom 304, the Treasure Hunt starting room, Ad-Zap screening and Prompt Engineering scoring with the organisers.

The supplied Softfocus Astro template provides the pointer flow renderer, notched shapes, navigation blur bands and showcase poses. The implementation adapts licensed React Bits Pro Navigation 2, Gallery 2 and Footer 8. Keep licensed source private. The registry key is not required at runtime. The initial exposure effect runs independently of Astro page transitions. WebGL responds to mouse and passive touch input, throttles idle movement and pauses offscreen. Touch devices without WebGL use a CSS light effect. Reduced motion keeps the still image.

Run node mobile.mjs with Chrome installed for reduced-motion mobile menu and gallery checks. npm audit reports moderate findings through Astro’s SVG optimisation dependency css-what. The project uses local assets. Recheck before deployment and use compatible patched dependencies as they become available.

The archived campus panorama is a still at 00:38 from the [college introduction](https://bhc.edu.in/assets/home/bhc_intro_new.webm). The native system cursor is used throughout.

## Registration interface

The three-step registration flow adapts React Bits Pro Wizard 4 and Forms 14. The event chooser uses the minimum team sizes for its initial estimate. Team details use email addresses to count shared participants, and the server recalculates the amount at checkout. The existing restrictions on standalone and combined events apply throughout.

After building, run `sh tests/registration.sh` for a local simulated payment, duplicate email and team-size test. It uses Chrome, a temporary SQLite directory and port 4578. It does not charge a card or verify a real merchant account.

The events section uses the React Bits Pro Click Stack. The front card drives the details and registration link. The shadcn registry reads REACTBITS_LICENSE_KEY from the environment for future installs.

## Homepage scrolling

GSAP drives Lenis wheel smoothing and scroll-linked focus on the homepage. Touch, keyboard, fragment links and the registration form use native scrolling. Reduced motion disables smoothing, the renderer and animated transitions. With the development server running, use `node tests/motion.mjs` for layout and animation checks, `node tests/sections.mjs` for scrolling and `node tests/carousel.mjs` for drag and no-WebGL coverage. Run `node tests/guide.mjs` to check all nine listings, registration validation and review without submitting an entry.
