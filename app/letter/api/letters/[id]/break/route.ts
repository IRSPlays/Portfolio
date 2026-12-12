import { route } from "@/lib/letter/server/instance";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const POST = route("breakSeal");
export const DELETE = route("cancelBreak");
