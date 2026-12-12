import { route } from "@/lib/letter/server/instance";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = route("get");
export const PUT = route("save");
export const DELETE = route("remove");
