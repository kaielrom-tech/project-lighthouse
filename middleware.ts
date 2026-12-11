import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import {
  ACCESS_API_PATH,
  ACCESS_COOKIE_NAME,
  ACCESS_GATE_PATH,
} from "@/lib/access/constants";
import { isValidAccessToken, safeNextPath } from "@/lib/access/token";

function isAccessExempt(pathname: string): boolean {
  return pathname === ACCESS_GATE_PATH || pathname === ACCESS_API_PATH;
}

export default clerkMiddleware(async (_auth, req) => {
  const { pathname } = req.nextUrl;
  const cookieToken = req.cookies.get(ACCESS_COOKIE_NAME)?.value;
  const hasAccess = await isValidAccessToken(cookieToken);

  if (!hasAccess && !isAccessExempt(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Site access required." },
        { status: 401 },
      );
    }

    const gateUrl = new URL(ACCESS_GATE_PATH, req.url);
    const nextPath = safeNextPath(`${pathname}${req.nextUrl.search}`);
    if (nextPath !== "/") {
      gateUrl.searchParams.set("next", nextPath);
    }
    return NextResponse.redirect(gateUrl);
  }

  if (hasAccess && pathname === ACCESS_GATE_PATH) {
    const nextParam = req.nextUrl.searchParams.get("next");
    return NextResponse.redirect(
      new URL(safeNextPath(nextParam), req.url),
    );
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
