import { NextResponse } from "next/server";
import { requireTheaterOwnerSession } from "@/lib/admin-auth";
import { searchLiveMovies } from "@/lib/live-movies";

export async function GET(request: Request) {
  const guard = await requireTheaterOwnerSession();
  if (!guard.ok) return guard.response;

  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q")?.trim() ?? "";
    const data = await searchLiveMovies(query || undefined);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/live-movies/search error:", err);
    return NextResponse.json(
      { error: "Failed to fetch live movie catalog" },
      { status: 500 }
    );
  }
}
