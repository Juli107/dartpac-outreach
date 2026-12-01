"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { sessionCookie } from "@/lib/session";
import { YO_COOKIE, yoCookie } from "@/lib/yo";
import { registrar } from "@/lib/actividad";
import { entrarConSistema } from "@/lib/acceso-sistema";

export async function login(form: FormData) {
  const ident = String(form.get("usuario") ?? "").trim();
  const pass = String(form.get("password") ?? "");
  const jar = await cookies();

  // Con correo o nombre: el mismo usuario y contraseña de DARTPAC SISTEMA
  if (ident) {
    const r = await entrarConSistema(ident, pass);
    if (!r.ok) redirect(`/login?error=${r.motivo === "bloqueado" ? `bloq-${r.min ?? 15}` : r.motivo}&u=${encodeURIComponent(ident)}`);
    jar.set(await sessionCookie());
    if (r.buzon) jar.set(yoCookie(r.buzon.email.toLowerCase(), r.buzon.name));
    else jar.delete(YO_COOKIE); // administrador del sistema sin buzón: entra como administrador
    await registrar(
      { name: r.buzon?.name ?? r.nombre, senderId: r.buzon?.id ?? null },
      "entro",
      "Entró con su usuario de DARTPAC SISTEMA",
    );
    redirect("/");
  }

  // Sin usuario: la contraseña común del panel (entra como administrador), como siempre
  const given = Buffer.from(pass.trim());
  const expected = Buffer.from(process.env.APP_PASSWORD ?? "");
  if (!expected.length || given.length !== expected.length || !timingSafeEqual(given, expected)) {
    redirect("/login?error=1");
  }
  jar.set(await sessionCookie());
  // la contraseña común entra como administrador: se olvida quién había entrado con Google en este navegador
  jar.delete(YO_COOKIE);
  await registrar({ name: "Administrador", senderId: null }, "entro", "Entró con la contraseña del panel");
  redirect("/");
}
