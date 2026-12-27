// Test du stockage R2 : signature (vecteur officiel AWS), puis aller-retour envoi / lecture / suppression sur un faux serveur S3 local.
import assert from "node:assert/strict";
import http from "node:http";
import { presigner, configR2, r2Configure, r2Envoyer, r2Lire, r2Supprimer, r2LienLecture } from "../netlify/functions/_stockage_r2.mts";

// 1) Exemple officiel « Authenticating Requests: Using Query Parameters » (documentation Amazon S3).
const url = presigner({ methode: "GET", hote: "examplebucket.s3.amazonaws.com", chemin: "/test.txt", cleAcces: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", region: "us-east-1", secondes: 86400, maintenant: new Date("2013-05-24T00:00:00Z") });
assert.ok(url.endsWith("X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404"), "signature différente de l'exemple officiel : " + url);
console.log("✓ signature identique à l'exemple officiel d'Amazon");

// 2) Interrupteur : sans les variables, R2 est éteint.
for (const k of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET", "R2_ENDPOINT"]) delete process.env[k];
assert.equal(r2Configure(), false); assert.equal(configR2(), null);
process.env.R2_ACCOUNT_ID = "compte"; process.env.R2_ACCESS_KEY_ID = "AKIA"; process.env.R2_SECRET_ACCESS_KEY = "secret";
assert.equal(r2Configure(), false, "il manque R2_BUCKET : R2 doit rester éteint");
console.log("✓ interrupteur : éteint tant qu'il manque une variable");

// 3) Faux serveur S3 : refuse tout lien sans signature ou périmé, garde les fichiers en mémoire.
const fichiers = new Map<string, { corps: Buffer; mime: string }>();
const serveur = http.createServer((req, res) => {
  const u = new URL(req.url || "/", "http://x");
  const sig = u.searchParams.get("X-Amz-Signature"), date = u.searchParams.get("X-Amz-Date") || "", dur = Number(u.searchParams.get("X-Amz-Expires") || 0);
  const debut = Date.parse(date.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z"));
  if (!sig || sig.length !== 64 || !(Date.now() < debut + dur * 1000 + 1000)) { res.statusCode = 403; return res.end("refusé"); }
  const cle = decodeURIComponent(u.pathname);
  const morceaux: Buffer[] = [];
  req.on("data", (c) => morceaux.push(c));
  req.on("end", () => {
    if (req.method === "PUT") { fichiers.set(cle, { corps: Buffer.concat(morceaux), mime: String(req.headers["content-type"] || "") }); res.statusCode = 200; return res.end(); }
    if (req.method === "DELETE") { fichiers.delete(cle); res.statusCode = 204; return res.end(); }
    const f = fichiers.get(cle);
    if (!f) { res.statusCode = 404; return res.end(); }
    res.setHeader("content-type", f.mime); res.end(f.corps);
  });
});
await new Promise<void>((ok) => serveur.listen(0, "127.0.0.1", ok));
const port = (serveur.address() as { port: number }).port;
process.env.R2_BUCKET = "komyo-videos"; process.env.R2_ENDPOINT = `http://127.0.0.1:${port}`;
assert.equal(r2Configure(), true);

const video = Buffer.from("fausse vidéo mp4 ".repeat(1000));
await r2Envoyer("1700000000-abcd1234", video, "video/mp4");
assert.equal(fichiers.size, 1); assert.equal(fichiers.get("/komyo-videos/1700000000-abcd1234")!.mime, "video/mp4");
const relue = await r2Lire("1700000000-abcd1234");
assert.ok(relue && relue.equals(video), "le fichier relu doit être identique");
assert.equal(await r2Lire("n-existe-pas"), null);
const lien = r2LienLecture("1700000000-abcd1234", 300);
assert.ok(lien.startsWith(`http://127.0.0.1:${port}/komyo-videos/1700000000-abcd1234?`) && lien.includes("X-Amz-Expires=300"));
assert.equal((await fetch(lien)).status, 200);
assert.equal((await fetch(lien.replace(/X-Amz-Signature=[0-9a-f]+/, ""))).status, 403, "sans signature : refusé");
await r2Supprimer("1700000000-abcd1234"); assert.equal(fichiers.size, 0);
await r2Supprimer("deja-supprime");
console.log("✓ envoi, lecture, lien signé, suppression : OK");
serveur.close();
