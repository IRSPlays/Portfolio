import { route } from "@/lib/letter/server/instance";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const GET = route("list");
export const POST = route("create");
