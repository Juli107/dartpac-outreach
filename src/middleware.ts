import { NextResponse, type NextRequest } from "next/server";
import { hasSession } from "@/lib/session";

// Rutas públicas: login (también con Google), píxel de apertura, imagen de firma, baja, y los trabajos programados
// (cron, trabajador y búsqueda semanal del Radar), que se protegen con su propio secreto o el token de GitHub, y el
// latido, que no necesita llave porque solo hace lo que ya tocaba, y el webhook de WhatsApp, que comprueba la firma de Meta, y la entrada desde DARTPAC SISTEMA (/api/sso), que comprueba
// el pase firmado del sistema.
const PUBLIC = [
  /^\/login/,
  /^\/api\/t\//,
  /^\/api\/firma\//,
  /^\/api\/google\//,
  /^\/baja\//,
  /^\/api\/cron/,
  /^\/api\/latido$/,
  /^\/api\/sso$/,
  /^\/api\/sistema\//,
  /^\/api\/whatsapp$/,
  /^\/api\/radar\/worker$/,
  /^\/api\/radar\/semanal$/,
  /^\/_next\//,
  /^\/icon/,
  /^\/apple-icon/,
  /^\/logo/,
  /^\/app-\d+\.png$/,
  /^\/manifest\.webmanifest$/,
];

// Lo que llaman máquinas (Meta, cron-job.org, GitHub, el Sistema, los correos ya enviados) sigue respondiendo en
// cualquier dominio; las personas pasan siempre al dominio de APP_URL (outreach.dartpac.com.ar).
const MAQUINAS = [/^\/api\/t\//, /^\/api\/firma\//, /^\/api\/google\/callback/, /^\/api\/cron/, /^\/api\/latido$/, /^\/api\/sistema\//, /^\/api\/whatsapp$/, /^\/api\/radar\/worker$/, /^\/api\/radar\/semanal$/];

/** Si la persona entra por un dominio que no es el de APP_URL (p. ej. el viejo outreach.plupackembalajes.com), la manda al nuevo. */
function alDominioPrincipal(req: NextRequest) {
  if (req.method !== "GET" && req.method !== "HEAD") return null;
  let destino: URL;
  try {
    destino = new URL(process.env.APP_URL ?? "");
  } catch {
    return null;
  }
  const host = req.headers.get("host")?.toLowerCase() ?? "";
  if (!host || host === destino.host || host.endsWith(".vercel.app") || host.startsWith("localhost")) return null;
  if (MAQUINAS.some((r) => r.test(req.nextUrl.pathname))) return null;
  const url = new URL(req.nextUrl.pathname + req.nextUrl.search, destino.origin);
  return NextResponse.redirect(url, 308);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const mudanza = alDominioPrincipal(req);
  if (mudanza) return mudanza;
  if (PUBLIC.some((r) => r.test(pathname))) return NextResponse.next();
  if (await hasSession(req.cookies)) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!favicon.ico).*)"] };
