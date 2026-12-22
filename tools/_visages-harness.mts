// Banc d'essai commun aux tests de STAR ACCUEIL · Visages dans un vrai navigateur :
// vrai serveur HTTP (fichiers du dépôt + les vraies fonctions /api/visages), vraie base PostgreSQL locale, caméra FICTIVE en haute définition qui diffuse des photos de test.
import { createServer, type Server } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
process.env.JWT_SECRET ||= "secret-de-test-assez-long-0123456789-abcdef"; process.env.ANTHROPIC_API_KEY ||= "faux"; delete process.env.SMTP_PASS;
if (!process.env.NETLIFY_DB_URL) process.env.NETLIFY_DB_URL = "postgres://postgres:kt@localhost:5432/kt";
export const RACINE = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
export const PORTRAITS = "/tmp/claude-0/-home-user-STAR-ENTREPRISE-/715425df-146b-5238-85e4-85639de53306/scratchpad/portraits";
const MIME: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json", ".bin": "application/octet-stream", ".txt": "text/plain" };
export async function demarrerServeur(port = 8771): Promise<{ srv: Server; url: string; sql: any; issueToken: any }> {
  const { ensureSchema, db } = await import("../netlify/functions/_db.mts"); const { issueToken } = await import("../netlify/functions/_auth.mts"); await ensureSchema(); const { sql } = db();
  const visages = (await import("../netlify/functions/api-visages.mts")).default;
  const srv = createServer(async (rq, rs) => {
    try {
      const u = new URL(rq.url || "/", `http://localhost:${port}`);
      if (u.pathname === "/api/visages" || u.pathname === "/api/auth") {
        const corps = ["GET", "HEAD"].includes(rq.method || "GET") ? undefined : await new Promise<string>((ok) => { let s = ""; rq.on("data", (c) => (s += c)); rq.on("end", () => ok(s)); });
        const h = new Headers(); for (const [k, v] of Object.entries(rq.headers)) if (typeof v === "string") h.set(k, v);
        let rep: Response;
        if (u.pathname === "/api/auth") { const b = JSON.parse(corps || "{}"); rep = b.username === "direction" && b.password === "essai" ? new Response(JSON.stringify({ token: await issueToken({ sub: "1", username: "direction", displayName: "Direction (essai)", org: "star_entreprise", role: "admin" } as any) }), { headers: { "content-type": "application/json" } }) : new Response(JSON.stringify({ error: "Identifiant ou mot de passe incorrect" }), { status: 401, headers: { "content-type": "application/json" } }); }
        else rep = await (visages as any)(new Request(u.href, { method: rq.method, headers: h, body: corps }), {});
        rs.writeHead(rep.status, Object.fromEntries(rep.headers)); rs.end(Buffer.from(await rep.arrayBuffer())); return;
      }
      if (u.pathname.startsWith("/__portraits/")) { const f = join(PORTRAITS, normalize(u.pathname.slice(13))); if (f.startsWith(PORTRAITS) && existsSync(f)) { rs.writeHead(200, { "content-type": MIME[extname(f)] || "image/jpeg", "cache-control": "no-store" }); rs.end(readFileSync(f)); return; } rs.writeHead(404); rs.end("introuvable"); return; }
      let p = normalize(decodeURIComponent(u.pathname)); if (p.endsWith("/")) p += "index.html"; let f = join(RACINE, p);
      if (!f.startsWith(RACINE) || !existsSync(f) || statSync(f).isDirectory()) { rs.writeHead(404); rs.end("introuvable"); return; }
      rs.writeHead(200, { "content-type": MIME[extname(f)] || "application/octet-stream", "cache-control": "no-store" }); rs.end(readFileSync(f));
    } catch (e) { rs.writeHead(500); rs.end(String(e)); }
  });
  await new Promise<void>((ok) => srv.listen(port, ok)); return { srv, url: `http://localhost:${port}`, sql, issueToken };
}
// Caméra fictive : un canvas 1280×720 (haute définition) dont l'image est choisie par le test ; clignement simulé par des paupières peintes.
export const CAMERA_FICTIVE = `
(() => {
  window.__cam = { img: null, zoom: 1, lum: 1, bruit: 0, paupieres: false, yeux: null, images: 0 };
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d', { willReadFrequently: false });
  const flux = c.captureStream(15);
  function dessiner() {
    x.filter = 'none'; x.fillStyle = '#6c6f78'; x.fillRect(0, 0, 1280, 720); const cam = window.__cam;
    if (cam.img && cam.img.complete && cam.img.naturalWidth) {
      const im = cam.img, h = 720 * cam.zoom, w = h * im.naturalWidth / im.naturalHeight; x.filter = 'brightness(' + cam.lum + ') contrast(' + (1 + (1 - cam.lum) * 0.3) + ')' + (cam.bruit ? ' blur(' + cam.bruit + 'px)' : '');
      x.drawImage(im, 640 - w / 2, 360 - h / 2 + (cam.dy || 0), w, h); x.filter = 'none';
      if (cam.paupieres && cam.yeux) { x.fillStyle = cam.peau || '#8a5a3c'; for (const e of cam.yeux) { x.beginPath(); x.ellipse(640 - w / 2 + e.x * w / im.naturalWidth, 360 - h / 2 + (cam.dy || 0) + e.y * h / im.naturalHeight, e.rx * w / im.naturalWidth, e.ry * h / im.naturalHeight, 0, 0, 7); x.fill(); } }
    }
    cam.images++;
  }
  setInterval(dessiner, 66);
  const md = navigator.mediaDevices;
  md.getUserMedia = async (cons) => { window.__cam.contraintes = cons; return flux.clone(); };
  md.enumerateDevices = async () => [{ kind: 'videoinput', deviceId: 'cam-hd-fictive', label: 'Caméra HD simulée', groupId: 'g' }];
  window.__cam.regarder = (url, opts) => new Promise((ok) => { Object.assign(window.__cam, { zoom: 1, lum: 1, bruit: 0, paupieres: false, dy: 0 }, opts || {}); if (!url) { window.__cam.img = null; ok(); return; } const i = new Image(); i.onload = () => { window.__cam.img = i; ok(); }; i.src = url; });
})();`;
