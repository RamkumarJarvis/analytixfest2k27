# AnalytixFest 2K27

Use Node 24 and npm. Run `npm ci`, then `npm run dev`. With the site on localhost port 4321 and Chrome installed, `node check.mjs` exercises the home and registration pages at three widths. Production uses `npm run build` followed by `npm start`.

## Checkout

Without both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in the Node process environment, registration only previews a roster and fee. No entry is submitted. Use test credentials first. Configure automatic capture and serve over HTTPS. Never expose the secret in client code. Use a single Node service with persistent, private storage for data/entries.sqlite. Back up that file and restrict access because it holds participant information.

The server creates INR orders for ₹250 per distinct participant email. A reference can be used to resume payment or check status. The server fetches the order's payments directly from Razorpay and checks capture, order, currency and amount before issuing a printable receipt. Status is reconciled on lookup. There is no background webhook, email delivery or organiser dashboard.

Before opening public registration, verify organiser approval of the fee calculation, schedule, college imagery, rules and merchant account. Set registration dates and capacity, publish privacy and refund terms, add production rate limits and test cancellation, pending payment and recovery with the merchant sandbox. See brief.md for discrepancies.

## Design references

Bishop Heber College supplied the visual reference, crest and campus photograph (https://bhc.edu.in/bhc-logo.png and https://bhc.edu.in/assets/home/fallback_vedio.jpg). Event facts are from https://analytixfest2k27.vercel.app/. The hero is an AI-generated illustration of student life. It does not document an actual festival. The local event photographs use the Unsplash image IDs in art/photos.txt in event order, from https://images.unsplash.com/photo-{id}. They illustrate activities.

The Softfocus template (https://rbp-softfocus-template.vercel.app/#studio) informed the photo treatment and the competition filmstrip. The implementation adapts licensed React Bits Pro Navigation 15, Gallery 2 and Footer 2 with Staggered Text, 3D Letter Swap and Pond Image. Keep licensed source private. The registry key is not required at runtime. Astro handles page transitions, GSAP handles scroll reveals and Lenis handles scrolling. Pond Image uses Three.js and hydrates only when its section becomes visible.

Run node mobile.mjs with Chrome installed for reduced-motion mobile menu and gallery checks. npm audit reports moderate findings through Astro’s SVG optimisation dependency css-what. The project uses local assets. Recheck before deployment and use compatible patched dependencies as they become available.

The footer panorama is a still at 00:38 from the [college introduction](https://bhc.edu.in/assets/home/bhc_intro_new.webm). The native system cursor is used throughout.

## Registration interface

The three-step registration flow adapts React Bits Pro Wizard 4 and Forms 14. The event chooser uses the minimum team sizes for its initial estimate. Team details use email addresses to count shared participants, and the server recalculates the amount at checkout. The existing restrictions on standalone and combined events apply throughout.

After building, run `sh tests/registration.sh` for a local simulated payment, duplicate email and team-size test. It uses Chrome, a temporary SQLite directory and port 4578. It does not charge a card or verify a real merchant account.

The events section uses React Bits Pro Parallax Carousel with snap navigation and a static image fallback. Its centre index drives the details and registration link. The shadcn registry reads REACTBITS_LICENSE_KEY from the environment for future installs.
