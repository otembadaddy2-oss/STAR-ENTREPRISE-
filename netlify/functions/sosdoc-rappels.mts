// SOS DOC : chaque jour à 17 h (Brazzaville), Sarah rappelle la veille d'un rendez-vous (consultation ou suivi) : message dans le dossier + WhatsApp.
import type { Config } from "@netlify/functions";
import { ensureSchema, db } from "./_db.mts";
import { ensureSosdoc, rappelsVeille } from "./_sosdoc.mts";

export default async () => {
  await ensureSchema(); await ensureSosdoc();
  const r = await rappelsVeille(db().sql);
  return new Response(JSON.stringify(r), { headers: { "content-type": "application/json" } });
};

export const config: Config = { schedule: "0 16 * * *" };   // 16:00 UTC = 17:00 à Brazzaville
