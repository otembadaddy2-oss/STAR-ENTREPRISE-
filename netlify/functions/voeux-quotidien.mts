// Chaque matin à 6 h (Brazzaville) : KOMYO livre les vœux d'anniversaire payés dont le jour est arrivé, puis prévient les amis
// (« Demain, c'est l'anniversaire de … »). La livraison se fait aussi toute seule dès le paiement quand l'anniversaire est
// aujourd'hui ou vient de passer : cette tâche ne sert qu'aux vœux offerts à l'avance.
import type { Config } from "@netlify/functions";
import { ensureSchema, db } from "./_db.mts";
import { livrerDus, rappelsVeille } from "./_voeux.mts";

export default async () => {
  await ensureSchema();
  const { sql } = db();
  const livres = await livrerDus(sql);
  const rappels = await rappelsVeille(sql);
  return new Response(JSON.stringify({ livres, rappels }), { headers: { "content-type": "application/json" } });
};

export const config: Config = { schedule: "0 5 * * *" };   // 05:00 UTC = 06:00 à Brazzaville
