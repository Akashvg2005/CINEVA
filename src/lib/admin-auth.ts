import { NextResponse } from "next/server";
import { auth } from "./auth";
import { getUserById } from "./db";

export async function requireAdminSession() {
  const session = await auth();
  if (!session?.user) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }
  const role = (session.user as { role?: string }).role;
  if (role !== "ADMIN") {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Admin access required" },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, session };
}

export async function requireTheaterOwnerSession() {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      ),
    };
  }
  const role = (session.user as { role?: string }).role;
  if (role !== "THEATER_OWNER" && role !== "ADMIN") {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Theater owner access required" },
        { status: 403 }
      ),
    };
  }

  const user = await getUserById(session.user.id);
  return {
    ok: true as const,
    session,
    role,
    managedCinemaIds: user?.managedCinemaIds ?? [],
  };
}
