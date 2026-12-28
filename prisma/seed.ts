// Alta de los remitentes del equipo (sin contraseña: cada uno se conecta con Google desde Remitentes).
// No crea secuencias ni contactos de ejemplo: las secuencias las arma el equipo. Ejecuta: npm run db:seed
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

// El WhatsApp solo se completa si todavía está vacío: lo que cambien en Remitentes no se pisa.
const senders = [
  ["Luis Mendieta", "luis@dartpac.com.ar", "+54 9 11 7039-6659"],
  ["Ailén Nardone", "ailen@dartpac.com.ar", "+54 9 11 6217-3737"],
  ["Julián Cuello", "julian@dartpac.com.ar", "+54 9 11 3389-4270"],
  ["Enzo Ayala", "enzo@dartpac.com.ar", "+54 9 11 7125-7103"],
];

async function main() {
  for (const [name, email, whatsapp] of senders) {
    // Quien ya estaba con el correo viejo (@plupackembalajes.com, hoy alias) no se duplica: pasa al nuevo al
    // conectar Google con su cuenta @dartpac.com.ar.
    const variantes = [email, email.replace("@dartpac.com.ar", "@plupackembalajes.com")];
    const ya = await db.sender.findFirst({ where: { email: { in: variantes } }, select: { id: true } });
    if (!ya) await db.sender.create({ data: { name, email, whatsapp } });
    await db.sender.updateMany({ where: { email: { in: variantes }, whatsapp: "" }, data: { whatsapp } });
  }
}

main().finally(() => db.$disconnect());
