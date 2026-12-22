import { route } from "@/lib/danky/server/instance";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = route("me");
export const POST = route("login");
export const DELETE = route("logout");
