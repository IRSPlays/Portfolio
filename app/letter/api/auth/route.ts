import { route } from "@/lib/letter/server/instance";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const POST = route("login");
export const DELETE = route("logout");
