import { route } from "@/lib/danky/server/instance";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = route("getMedia");
export const DELETE = route("removeMedia");
