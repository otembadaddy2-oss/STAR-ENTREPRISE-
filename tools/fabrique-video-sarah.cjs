// Fabrique la vidéo verticale « SARAH, l'assistante de STAR ENTREPRISE » (MP4 1080x1920, sous-titres en français, son doux).
// Image par image : une page HTML pilotée par le temps, capturée par Playwright, puis assemblée par ffmpeg.
// Lancer : FONTS=<dossier contenant node_modules/@fontsource> node tools/fabrique-video-sarah.cjs
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."); const FONTS = process.env.FONTS || __dirname;
const FF = fs.existsSync(path.join(ROOT, "node_modules/ffmpeg-static/ffmpeg")) ? path.join(ROOT, "node_modules/ffmpeg-static/ffmpeg") : "ffmpeg";
const OUTDIR = path.join(ROOT, "docs/video-sarah"); fs.mkdirSync(OUTDIR, { recursive: true });
const FPS = 30, DUREE = 40, W = 1080, H = 1920;
const F = (f) => "file://" + path.join(FONTS, "node_modules/@fontsource/montserrat/files", f);
const LOGO = "file://" + path.join(ROOT, "assets/img/branding/logo-star-transparent.png");
// Sous-titres (aussi exportés en .srt)
const SUBS = [
  [0.4, 4.6, "Voici SARAH, l'assistante virtuelle de STAR ENTREPRISE."],
  [5, 11.4, "Elle répond à vos questions sur WhatsApp, avec courtoisie."],
  [11.8, 18.4, "Elle connaît les 21 filiales du groupe : un seul compte pour tout."],
  [18.8, 26, "Un site web, une application, une boutique ? Elle comprend votre besoin."],
  [26.4, 33, "Elle prépare votre demande de devis, validée par l'équipe."],
  [33.4, 39.6, "Écrivez-lui dès maintenant sur WhatsApp."],
];
const pad = (n, l = 2) => String(n).padStart(l, "0"); const srtT = (s) => `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(Math.floor(s) % 60)},${pad(Math.round((s % 1) * 1000), 3)}`;
fs.writeFileSync(path.join(OUTDIR, "SARAH-sous-titres-fr.srt"), SUBS.map((s, i) => `${i + 1}\n${srtT(s[0])} --> ${srtT(s[1])}\n${s[2]}\n`).join("\n"));

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>
@font-face{font-family:M;font-weight:400;src:url(${F("montserrat-latin-400-normal.woff2")})}
@font-face{font-family:M;font-weight:600;src:url(${F("montserrat-latin-600-normal.woff2")})}
@font-face{font-family:M;font-weight:700;src:url(${F("montserrat-latin-700-normal.woff2")})}
@font-face{font-family:M;font-weight:800;src:url(${F("montserrat-latin-800-normal.woff2")})}
:root{--bg:#090a1c;--surface:#0f1228;--s2:#161a3a;--s3:#1d2248;--text:#f6f7fc;--dim:#aab0d4;--violet:#8b6bff;--cyan:#2fe0e0;--gold:#e8c368;--gold2:#fff0c2}
*{box-sizing:border-box;margin:0;padding:0}html,body{width:${W}px;height:${H}px;overflow:hidden;background:var(--bg);font-family:M,sans-serif;color:var(--text)}
#bg{position:absolute;inset:0;background:radial-gradient(circle at 20% 15%,rgba(139,107,255,.42),transparent 55%),radial-gradient(circle at 85% 8%,rgba(47,224,224,.28),transparent 48%),radial-gradient(circle at 65% 72%,rgba(232,195,104,.22),transparent 52%),var(--bg)}
.orb{position:absolute;border-radius:50%;filter:blur(60px);opacity:.5}
#entete{position:absolute;left:60px;top:70px;display:flex;align-items:center;gap:22px}#entete img{width:112px;height:112px;border-radius:26px}#entete b{font-size:34px;font-weight:800;letter-spacing:.5px;display:block}#entete span{font-size:23px;color:var(--dim)}
.sc{position:absolute;left:0;top:0;width:${W}px;height:${H}px;opacity:0}
.titre{background:linear-gradient(120deg,var(--violet),var(--cyan) 55%,var(--gold));-webkit-background-clip:text;color:transparent;font-weight:800}
/* scène 1 */
#s1{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 80px}
#s1 .lg{width:360px;height:360px;border-radius:80px;box-shadow:0 0 90px rgba(139,107,255,.55)}
#s1 h1{font-size:140px;line-height:1;margin-top:60px;letter-spacing:4px}#s1 p{font-size:42px;color:var(--dim);margin-top:28px;font-weight:600}
.avatar{width:110px;height:110px;border-radius:50%;background:linear-gradient(135deg,var(--violet),var(--cyan));display:flex;align-items:center;justify-content:center;font-size:56px;font-weight:800;color:#0b0c20;flex:none;box-shadow:0 0 30px rgba(139,107,255,.6)}
/* discussion */
.chat{position:absolute;left:60px;right:60px;top:290px}
.banniere{display:flex;align-items:center;gap:22px;background:var(--surface);border:2px solid rgba(255,255,255,.1);border-radius:34px;padding:22px 28px;margin-bottom:36px}.banniere b{font-size:40px;font-weight:800;display:block}.banniere span{font-size:26px;color:var(--cyan)}
.bulle{max-width:820px;padding:28px 34px;border-radius:38px;font-size:40px;line-height:1.35;margin:0 0 28px;font-weight:600;opacity:0;transform:translateY(30px)}
.cl{margin-left:auto;background:var(--s3);border:2px solid rgba(255,255,255,.12);border-bottom-right-radius:10px}
.sa{background:linear-gradient(135deg,rgba(139,107,255,.35),rgba(47,224,224,.22));border:2px solid rgba(139,107,255,.55);border-bottom-left-radius:10px}
.sa .nom{display:block;font-size:26px;font-weight:800;color:var(--gold2);margin-bottom:8px}
.pts{display:inline-block;width:110px;text-align:left}
/* scène 3 : domaines */
#s3{padding:300px 70px 0}#s3 h2{font-size:84px;line-height:1.08;text-align:center}#s3 .nb{font-size:260px;font-weight:800;text-align:center;line-height:1;margin-top:10px}
.puces{display:flex;flex-wrap:wrap;gap:20px;justify-content:center;margin-top:50px}.puce{font-size:36px;font-weight:700;padding:20px 34px;border-radius:60px;background:var(--s2);border:2px solid rgba(139,107,255,.5);opacity:0;transform:scale(.8)}
/* scène 5 : atouts */
#s5{padding:310px 70px 0}#s5 h2{font-size:76px;text-align:center;line-height:1.12;margin-bottom:50px}
.atout{display:flex;align-items:center;gap:30px;background:var(--surface);border:2px solid rgba(255,255,255,.1);border-radius:44px;padding:36px 40px;margin-bottom:30px;font-size:42px;font-weight:700;line-height:1.25;opacity:0;transform:translateX(-60px)}
.atout i{font-style:normal;flex:none;width:92px;height:92px;border-radius:26px;background:linear-gradient(135deg,var(--violet),var(--cyan));display:flex;align-items:center;justify-content:center;font-size:48px;font-weight:800;color:#0b0c20}
/* scène 6 : appel à l'action */
#s6{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 70px}
#s6 .lg{width:260px;height:260px;border-radius:60px}#s6 h2{font-size:92px;line-height:1.1;margin-top:46px}
.btnwa{margin-top:60px;background:#1fb855;color:#06210f;font-weight:800;font-size:54px;padding:36px 70px;border-radius:90px;box-shadow:0 20px 60px -10px rgba(31,184,85,.7)}
.num{font-size:74px;font-weight:800;margin-top:44px;color:var(--gold2)}.coord{font-size:36px;color:var(--dim);margin-top:26px;line-height:1.6;font-weight:600}.slogan{font-size:34px;color:var(--gold);margin-top:48px;font-weight:700}
/* sous-titres */
#st{position:absolute;left:50px;right:50px;bottom:150px;min-height:170px;display:flex;align-items:center;justify-content:center;text-align:center}
#st span{display:inline-block;background:rgba(5,6,18,.82);border:2px solid rgba(232,195,104,.55);padding:26px 38px;border-radius:30px;font-size:48px;font-weight:700;line-height:1.28;opacity:0}
#prog{position:absolute;left:0;bottom:0;height:10px;background:linear-gradient(90deg,var(--violet),var(--cyan),var(--gold));width:0}
</style></head><body>
<div id="bg"><div class="orb" id="o1" style="width:620px;height:620px;background:#8b6bff;left:-160px;top:200px"></div><div class="orb" id="o2" style="width:520px;height:520px;background:#2fe0e0;right:-160px;top:900px"></div></div>
<div id="entete" style="opacity:0"><img src="${LOGO}"><div><b>STAR ENTREPRISE</b><span>Un seul groupe, toutes les solutions pour votre vie</span></div></div>

<div class="sc" id="s1"><img class="lg" src="${LOGO}"><h1 class="titre">SARAH</h1><p>L'assistante virtuelle de STAR ENTREPRISE</p></div>

<div class="sc" id="s2"><div class="chat"><div class="banniere"><div class="avatar">S</div><div><b>Sarah · STAR ENTREPRISE</b><span>assistante virtuelle · WhatsApp</span></div></div>
 <div class="bulle cl" id="b1">Bonsoir, c'est quoi STAR ENTREPRISE ?</div>
 <div class="bulle sa" id="b2"><span class="nom">Sarah</span><span id="t2"></span></div></div></div>

<div class="sc" id="s3"><h2 class="titre">Un seul groupe</h2><div class="nb titre" id="nb">0</div><h2>filiales, un seul compte</h2>
 <div class="puces"><div class="puce">Santé et social</div><div class="puce">Habitat et immobilier</div><div class="puce">Voyages et prestige</div><div class="puce">Vie quotidienne</div><div class="puce">Enfance</div><div class="puce">Mariage</div><div class="puce">Énergie solaire</div><div class="puce">Création et numérique</div></div></div>

<div class="sc" id="s4"><div class="chat"><div class="banniere"><div class="avatar">S</div><div><b>Sarah · STAR ENTREPRISE</b><span>assistante virtuelle · WhatsApp</span></div></div>
 <div class="bulle cl" id="b3">Je voudrais un site web pour ma boutique.</div>
 <div class="bulle sa" id="b4"><span class="nom">Sarah</span><span id="t4"></span></div></div></div>

<div class="sc" id="s5"><h2><span class="titre">Courtoise, claire, honnête</span></h2>
 <div class="atout"><i>1</i>Elle vous écoute et pose les bonnes questions</div>
 <div class="atout"><i>2</i>Elle prépare votre demande de devis gratuit</div>
 <div class="atout"><i>3</i>Elle passe la main à l'équipe pour les cas importants</div></div>

<div class="sc" id="s6"><img class="lg" src="${LOGO}"><h2 class="titre">Parlez à Sarah</h2><div class="btnwa">Discuter sur WhatsApp</div><div class="num">+242 05 597 24 27</div>
 <div class="coord">contact@starentreprise.com<br>www.starentreprise.com</div><div class="slogan">Un seul groupe, toutes les solutions pour votre vie</div></div>

<div id="st"><span id="stt"></span></div><div id="prog"></div>
<script>
const SUBS=${JSON.stringify(SUBS)}, DUREE=${DUREE};
const $=(i)=>document.getElementById(i), cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), fade=(t,a,b,e=.5)=>cl((t-a)/e)*cl((b-t)/e), ease=(x)=>1-Math.pow(1-cl(x),3);
const R2="STAR ENTREPRISE est un groupe de 21 filiales : santé, habitat, voyages, enfance, mariage, énergie solaire, numérique… Quel domaine vous intéresse ?";
const R4="Avec plaisir ! Quelle est votre activité ? Je prépare votre demande de devis gratuit.";
function bulle(el,t,a){const k=ease((t-a)/.5);el.style.opacity=k;el.style.transform='translateY('+(30*(1-k))+'px)';}
function frappe(el,txt,t,a,vit){const n=Math.floor(cl((t-a)*vit,0,txt.length));el.textContent=txt.slice(0,n);}
window.setT=function(t){
 $('o1').style.transform='translate('+(Math.sin(t/3)*60)+'px,'+(Math.cos(t/4)*80)+'px)';$('o2').style.transform='translate('+(Math.cos(t/3.5)*70)+'px,'+(Math.sin(t/2.7)*90)+'px)';
 $('entete').style.opacity=fade(t,3.4,38.6,.6)*(t>31.6?0:1)+0; if(t>=31.6)$('entete').style.opacity=0;
 // scène 1
 let o=fade(t,0,4.6,.5);if(t<.5)o=ease(t/.5);$('s1').style.opacity=o;$('s1').style.transform='scale('+(.94+.06*ease(t/1.2))+')';
 // scène 2 (5 à 11.6)
 $('s2').style.opacity=fade(t,4.8,11.6,.5);bulle($('b1'),t,5.6);bulle($('b2'),t,6.9);frappe($('t2'),R2,t,7.2,19);
 // scène 3 (11.6 à 18.6)
 $('s3').style.opacity=fade(t,11.6,18.6,.5);$('nb').textContent=Math.round(21*ease((t-12.4)/1.6));
 document.querySelectorAll('.puce').forEach((p,i)=>{const k=ease((t-(13.6+i*.4))/.4);p.style.opacity=k;p.style.transform='scale('+(.8+.2*k)+')';});
 // scène 4 (18.6 à 26.2)
 $('s4').style.opacity=fade(t,18.6,26.2,.5);bulle($('b3'),t,19.4);bulle($('b4'),t,21);frappe($('t4'),R4,t,21.2,17);
 // scène 5 (26.2 à 33.2)
 $('s5').style.opacity=fade(t,26.2,33.2,.5);document.querySelectorAll('.atout').forEach((a,i)=>{const k=ease((t-(27+i*1.4))/.5);a.style.opacity=k;a.style.transform='translateX('+(-60*(1-k))+'px)';});
 // scène 6 (33.2 à 40)
 $('s6').style.opacity=fade(t,33.2,40,.5);if(t>39)$('s6').style.opacity=cl(1-(t-39)/1);$('s6').querySelector('.btnwa').style.transform='scale('+(1+.04*Math.sin(t*6))+')';
 // sous-titres
 let txt='',op=0;SUBS.forEach(s=>{if(t>=s[0]&&t<=s[1]){txt=s[2];op=fade(t,s[0],s[1],.3);}});$('stt').textContent=txt;$('stt').style.opacity=op;
 $('prog').style.width=(100*cl(t/DUREE))+'%';
};
</script></body></html>`;

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vsarah-")); fs.writeFileSync(path.join(tmp, "v.html"), html);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p.goto("file://" + path.join(tmp, "v.html"), { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(500);
  const fr = path.join(tmp, "f"); fs.mkdirSync(fr); const N = DUREE * FPS;
  for (let i = 0; i < N; i++) { await p.evaluate((t) => window.setT(t), i / FPS); await p.screenshot({ path: path.join(fr, "f" + String(i).padStart(5, "0") + ".jpg"), type: "jpeg", quality: 92 }); if (i % 150 === 0) console.log("image", i, "/", N); }
  // image de couverture (scène 6 et scène 2)
  for (const [t, nom] of [[8.6, "SARAH-apercu-1.png"], [15.6, "SARAH-apercu-2.png"], [36, "SARAH-apercu-3.png"]]) { await p.evaluate((x) => window.setT(x), t); await p.screenshot({ path: path.join(OUTDIR, nom) }); }
  await b.close();
  // son doux : nappe discrète + petites notes quand les messages arrivent
  const son = path.join(tmp, "son.wav"); const notes = [5.6, 6.9, 19.4, 21, 33.6];
  const parts = ["sine=f=196:d=%D:r=44100".replace("%D", DUREE), "sine=f=247:d=%D:r=44100".replace("%D", DUREE), "sine=f=294:d=%D:r=44100".replace("%D", DUREE)];
  const fcx = "[0]volume=.05[a];[1]volume=.04[b];[2]volume=.035[c];[a][b][c]amix=inputs=3:normalize=0,tremolo=f=.25:d=.25,afade=t=in:d=2,afade=t=out:st=" + (DUREE - 3) + ":d=3[pad]";
  cp.execFileSync(FF, ["-y", "-f", "lavfi", "-i", parts[0], "-f", "lavfi", "-i", parts[1], "-f", "lavfi", "-i", parts[2], "-filter_complex", fcx, "-map", "[pad]", "-t", String(DUREE), path.join(tmp, "pad.wav")], { stdio: "ignore" });
  const ins = []; const fl = []; notes.forEach((t, i) => { ins.push("-f", "lavfi", "-i", "sine=f=" + (880 + (i % 2) * 220) + ":d=0.18:r=44100"); fl.push(`[${i + 1}]afade=t=out:st=0.02:d=0.16,volume=.18,adelay=${Math.round(t * 1000)}|${Math.round(t * 1000)}[n${i}]`); });
  cp.execFileSync(FF, ["-y", "-i", path.join(tmp, "pad.wav"), ...ins, "-filter_complex", fl.join(";") + ";[0]" + notes.map((_, i) => `[n${i}]`).join("") + "amix=inputs=" + (notes.length + 1) + ":normalize=0[o]", "-map", "[o]", "-t", String(DUREE), son], { stdio: "ignore" });
  const mp4 = path.join(OUTDIR, "SARAH-assistante-STAR-ENTREPRISE.mp4");
  cp.execFileSync(FF, ["-y", "-framerate", String(FPS), "-i", path.join(fr, "f%05d.jpg"), "-i", son, "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", "-profile:v", "high", "-r", String(FPS), "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", mp4], { stdio: "inherit" });
  console.log("OK", mp4, (fs.statSync(mp4).size / 1048576).toFixed(1) + " Mo");
})();
