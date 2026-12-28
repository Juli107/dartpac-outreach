/**
 * Dominios de correo del equipo. Dartpac pasó de plupackembalajes.com a dartpac.com.ar (diciembre 2026): en Google
 * Workspace dartpac.com.ar es el principal y plupackembalajes.com quedó como alias, así que la misma persona puede
 * llegar como julian@dartpac.com.ar o julian@plupackembalajes.com. Se aceptan los dos y se tratan como la misma.
 * GOOGLE_ALLOWED_DOMAIN (en Vercel, separados por comas) suma otros; el primero de la lista es el que se muestra.
 */
const POR_DEFECTO = ["dartpac.com.ar", "plupackembalajes.com"];

export function dominiosPermitidos(): string[] {
  const env = (process.env.GOOGLE_ALLOWED_DOMAIN ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
  return [...new Set([...POR_DEFECTO, ...env])];
}

/** El dominio que se muestra y se manda a Google (hd): el principal. */
export const dominioPrincipal = () => dominiosPermitidos()[0];

const partes = (email: string) => {
  const e = email.trim().toLowerCase();
  const at = e.lastIndexOf("@");
  return at > 0 ? { local: e.slice(0, at), dominio: e.slice(at + 1) } : null;
};

export function esDelEquipo(email: string) {
  const p = partes(email);
  return !!p && dominiosPermitidos().includes(p.dominio);
}

/** Todas las formas del mismo correo del equipo (julian@dartpac.com.ar, julian@plupackembalajes.com…). */
export function variantesEmail(email: string): string[] {
  const e = email.trim().toLowerCase();
  const p = partes(e);
  if (!p || !dominiosPermitidos().includes(p.dominio)) return e ? [e] : [];
  return [e, ...dominiosPermitidos().filter((d) => d !== p.dominio).map((d) => `${p.local}@${d}`)];
}

/** ¿Son la misma persona? Igual correo, o mismo usuario en dos dominios del equipo. */
export function mismoEmail(a: string, b: string) {
  return variantesEmail(a).includes(b.trim().toLowerCase());
}
