// Vercel Function alongside the static Astro build.
import { record } from "../src/form-record.js";
export default { fetch: record };
