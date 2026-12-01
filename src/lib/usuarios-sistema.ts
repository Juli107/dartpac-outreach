import { pbkdf2, createHash, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

/**
 * Entrar a Outreach con el mismo usuario y contraseña de DARTPAC SISTEMA. Los usuarios del sistema viven en la base
 * compartida (sis_docs, col config, id usuarios) con la contraseña cifrada igual que en el sistema (PBKDF2 150.000
 * vueltas, sal "dartpac|<salt>"). Acá no se guarda ni se copia ninguna contraseña: solo se comprueba.
 *
 * Funciones puras (sin base) para poder probarlas; la parte que lee la base está en acceso-sistema.ts.
 */
export type UsuarioSistema = { id: string; nombre: string; rol?: string; hash?: string; salt?: string };
export type Buzon = { id?: string; email: string; name: string };

const pbkdf2Async = promisify(pbkdf2);
const ITER = 150_000;

/** Mismo normalizado que usa el sistema para unir usuario y buzón (sin tildes, minúsculas, espacios simples). */
export const norm = (s: unknown) =>
  String(s ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

/** El buzón (remitente) que le corresponde a un usuario del sistema: mismo nombre o, si no, mismo primer nombre. */
export function buzonDe<B extends Buzon>(nombre: string, buzones: B[]): B | null {
  const n = norm(nombre), n1 = n.split(" ")[0];
  return buzones.find((s) => norm(s.name) === n) ?? buzones.find((s) => !!n1 && norm(s.name).split(" ")[0] === n1) ?? null;
}

/**
 * Los usuarios del sistema que pueden ser quien escribió `ident`: con un correo, los que tienen ese buzón; con un
 * nombre, el usuario con ese nombre (o el único con ese primer nombre).
 */
export function candidatos<U extends UsuarioSistema, B extends Buzon>(ident: string, usuarios: U[], buzones: B[]): U[] {
  const id = ident.trim();
  if (!id) return [];
  if (id.includes("@")) {
    const e = id.toLowerCase();
    return usuarios.filter((u) => buzonDe(u.nombre, buzones)?.email.toLowerCase() === e);
  }
  const n = norm(id);
  const exactos = usuarios.filter((u) => norm(u.nombre) === n);
  if (exactos.length) return exactos;
  const porPrimero = usuarios.filter((u) => norm(u.nombre).split(" ")[0] === n);
  return porPrimero.length === 1 ? porPrimero : [];
}

/** Comprueba la contraseña con el mismo método que el sistema (también el formato viejo sha256). */
export async function claveOk(u: UsuarioSistema, pass: string) {
  if (!u || !pass) return false;
  const h = String(u.hash ?? "");
  if (!h) return false;
  let calc: string;
  if (h.startsWith("p2$")) {
    const b = await pbkdf2Async(Buffer.from(pass, "utf8"), Buffer.from("dartpac|" + (u.salt ?? ""), "utf8"), ITER, 32, "sha256");
    calc = "p2$" + b.toString("hex");
  } else {
    calc = createHash("sha256").update((u.salt ?? "") + "|" + pass, "utf8").digest("hex");
  }
  return calc.length === h.length && timingSafeEqual(Buffer.from(calc), Buffer.from(h));
}
