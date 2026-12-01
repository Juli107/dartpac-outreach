import { db } from "./db";
import { buzonDe, candidatos, claveOk, type UsuarioSistema } from "./usuarios-sistema";

/**
 * Entrada con el usuario de DARTPAC SISTEMA (misma base). El bloqueo es el mismo del sistema: 5 contraseñas mal
 * seguidas bloquean a ese usuario 15 minutos, acá y en el sistema (sis_docs, col _srv, id lock-<usuario>).
 */
const MAX = 5, BLOQ_MIN = 15;

export type Resultado =
  | { ok: true; nombre: string; buzon: { id: string; email: string; name: string } | null; admin: boolean }
  | { ok: false; motivo: "clave" | "bloqueado" | "sin-buzon" | "sin-sistema"; min?: number };

async function usuariosSistema(): Promise<UsuarioSistema[]> {
  const r = await db.$queryRawUnsafe<{ lista: UsuarioSistema[] | null }[]>(
    `SELECT data->'lista' AS lista FROM sis_docs WHERE col = 'config' AND id = 'usuarios' AND NOT deleted`,
  );
  return Array.isArray(r[0]?.lista) ? r[0]!.lista! : [];
}

async function bloqueo(uid: string): Promise<{ fallas?: number; hasta?: number }> {
  const r = await db.$queryRawUnsafe<{ data: { fallas?: number; hasta?: number } | null }[]>(
    `SELECT data FROM sis_docs WHERE col = '_srv' AND id = $1`, "lock-" + uid,
  );
  return r[0]?.data ?? {};
}

async function guardarBloqueo(uid: string, d: object) {
  await db.$executeRawUnsafe(
    `INSERT INTO sis_docs (col, id, data) VALUES ('_srv', $1, $2::jsonb)
     ON CONFLICT (col, id) DO UPDATE SET data = EXCLUDED.data, t = now()`,
    "lock-" + uid, JSON.stringify(d),
  );
}

export async function entrarConSistema(ident: string, pass: string): Promise<Resultado> {
  let usuarios: UsuarioSistema[];
  try {
    usuarios = await usuariosSistema();
  } catch {
    return { ok: false, motivo: "sin-sistema" };
  }
  const buzones = await db.sender.findMany({ select: { id: true, email: true, name: true } });
  const lista = candidatos(ident, usuarios, buzones);
  if (!lista.length || !pass) return { ok: false, motivo: "clave" };

  const ahora = Date.now();
  let bloqueado = 0;
  for (const u of lista) {
    const lk = await bloqueo(u.id);
    if (Number(lk.hasta) > ahora) { bloqueado = Math.max(bloqueado, Math.ceil((Number(lk.hasta) - ahora) / 60000)); continue; }
    if (await claveOk(u, pass)) {
      if (lk.fallas || lk.hasta) await guardarBloqueo(u.id, {});
      const admin = u.rol === "admin";
      const buzon = buzonDe(u.nombre, buzones);
      if (!buzon && !admin) return { ok: false, motivo: "sin-buzon" };
      return { ok: true, nombre: u.nombre, buzon, admin };
    }
    // una sola persona: cuenta la falla (con varias posibles no se sabe de quién era la clave)
    if (lista.length === 1) {
      const n = (Number(lk.fallas) || 0) + 1;
      await guardarBloqueo(u.id, n >= MAX ? { fallas: 0, hasta: ahora + BLOQ_MIN * 60000 } : { fallas: n });
      if (n >= MAX) return { ok: false, motivo: "bloqueado", min: BLOQ_MIN };
    }
  }
  if (bloqueado) return { ok: false, motivo: "bloqueado", min: bloqueado };
  return { ok: false, motivo: "clave" };
}
