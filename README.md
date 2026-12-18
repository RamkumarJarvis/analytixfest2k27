# AnalytixFest 2K27

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. With the site on localhost port 4321 and Chrome installed, `node check.mjs` exercises the home and registration pages at three widths. Production uses `npm run build` followed by `npm start`.

## Vercel preview

`vercel.json` builds a static preview with `VERCEL=1 npm run build`. This build has no Node server, API route, database or checkout. Registration shows "Preview only" and nothing is submitted, charged or stored, even if Razorpay keys are set on the Vercel project. A plain `npm run build` still produces the Node server with SQLite storage.

To try it locally, run `VERCEL=1 npm run build`, then `VERCEL=1 npx astro preview --port 4579`, then `node tests/preview.mjs`. This replaces dist/, so run `npm run build` again before `npm start`.

## Checkout

Without both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the Node process environment, registration only previews a roster and fee. No entry is submitted. Use test credentials first. Configure automatic capture and serve over HTTPS. Never expose the secret in client code. Use a single Node service with persistent, private storage for data/entries.sqlite. Back up that file and restrict access because it holds participant information.

The server creates INR orders for ₹250 per distinct participant email. A reference can be used to resume payment or check status. The server fetches the order's payments directly from Razorpay and checks capture, order, currency and amount before issuing a printable receipt. Status is reconciled on lookup. There is no background webhook, email delivery or organiser dashboard.

Before opening public registration, verify organiser approval of the fee calculation, schedule, college imagery, rules and merchant account. Set registration dates and capacity, publish privacy and refund terms, add production rate limits and test cancellation, pending payment and recovery with the merchant sandbox. See brief.md for discrepancies.

## Design references

Bishop Heber College supplied the visual reference, crest and campus photograph (https://bhc.edu.in/bhc-logo.png and https://bhc.edu.in/assets/home/fallback_vedio.jpg). Event facts are from https://analytixfest2k27.vercel.app/. The day and dusk entrance images are AI adaptations of [BishopCllg2.jpg by Vishal ruv](https://commons.wikimedia.org/wiki/File:BishopCllg2.jpg), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), with altered framing, lighting and surroundings. The local event photographs use the Unsplash image IDs in art/photos.txt in event order, from https://images.unsplash.com/photo-{id}. They illustrate activities.

The supplied Softfocus Astro template provides the pointer flow renderer, notched shapes, navigation blur bands and showcase poses. The implementation adapts licensed React Bits Pro Navigation 2, Gallery 2 and Footer 8. Keep licensed source private. The registry key is not required at runtime. The initial exposure effect runs independently of Astro page transitions. WebGL responds to mouse and passive touch input, throttles idle movement and pauses offscreen. Touch devices without WebGL use a CSS light effect. Reduced motion keeps the still image.

Run node mobile.mjs with Chrome installed for reduced-motion mobile menu and gallery checks. npm audit reports moderate findings through Astro’s SVG optimisation dependency css-what. The project uses local assets. Recheck before deployment and use compatible patched dependencies as they become available.

The archived campus panorama is a still at 00:38 from the [college introduction](https://bhc.edu.in/assets/home/bhc_intro_new.webm). The native system cursor is used throughout.

## Registration interface

The three-step registration flow adapts React Bits Pro Wizard 4 and Forms 14. The event chooser uses the minimum team sizes for its initial estimate. Team details use email addresses to count shared participants, and the server recalculates the amount at checkout. The existing restrictions on standalone and combined events apply throughout.

After building, run `sh tests/registration.sh` for a local simulated payment, duplicate email and team-size test. It uses Chrome, a temporary SQLite directory and port 4578. It does not charge a card or verify a real merchant account.

The events section uses the React Bits Pro Click Stack. The front card drives the details and registration link. The shadcn registry reads REACTBITS_LICENSE_KEY from the environment for future installs.

## Homepage scrolling

GSAP drives Lenis wheel smoothing and scroll-linked focus on the homepage. Touch, keyboard, fragment links and the registration form use native scrolling. Reduced motion disables smoothing, the renderer and animated transitions. With the development server running, use `node tests/motion.mjs` for layout and animation checks, `node tests/sections.mjs` for scrolling and `node tests/carousel.mjs` for drag and no-WebGL coverage. Run `node tests/guide.mjs` to check all nine listings, registration validation and review without submitting an entry.
