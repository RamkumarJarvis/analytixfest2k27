import type { APIRoute } from "astro";
import { record } from "../../form-record";
export const GET: APIRoute = () => new Response(null, { status: 404 });
export const POST: APIRoute = ({ request }) => record(request);
