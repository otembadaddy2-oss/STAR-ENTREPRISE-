#!/usr/bin/env python3
"""Régénère la bibliothèque de documents que Sarah peut PROPOSER (chacun ne part qu'après validation de l'équipe) :
copies dans envois/valides/<jeton>/ (lien non listé) + netlify/functions/_sarah_biblio.mts.
Les jetons (tools/biblio-sarah.json) sont conservés : les liens déjà envoyés restent valables.
Ajouter un document : une ligne add(...) ci-dessous, puis  python3 tools/fabrique-biblio-sarah.py
NE JAMAIS ajouter ici : business plan, plans de croissance, stratégie marketing, étude de marché, dossier institutionnel HAVRE DE VIE,
contrats de travail, packs RH, identité légale complète, inventaire des accès."""
import os, re, shutil, secrets, json, glob
docs = {}
def add(cle, titre, src, legende=None): docs[cle] = dict(titre=titre, src=src, legende=legende or titre)
add("carnet-21-filiales","Carnet des 21 filiales de STAR ENTREPRISE","docs/documents-filiales/STAR-ENTREPRISE-Carnet-des-21-filiales.pdf","Carnet de présentation des 21 filiales de STAR ENTREPRISE.")
noms = {"01":"LIBOKÉ Épargne & Santé","02":"Clinique Havre de Vie","03":"STAR VITAL","04":"STAR IMMO","05":"STAR P.A.M.E.P","06":"STAR Galerie Meubles","07":"STAR Déco Baby","08":"STAR JET","09":"STAR Beach Village","10":"STAR Beauty Wedding","11":"STAR CASA","12":"STAR TRANS","13":"STAR EXPRESS","14":"STARCAROS","15":"CARRY.O AFRIQUE","16":"STAR CRÉAT","17":"STAR CLEANING","18":"Les P'tits Grimpeurs","19":"STAR EVENTS","20":"STAR ÉNERGIE","21":"STAR MBOTÉ"}
for f in sorted(glob.glob("docs/fiches-filiales/[0-9][0-9]-*.pdf")):
    n=os.path.basename(f)[:2]; slug=os.path.basename(f)[3:-4]
    add("fiche-"+slug, "Fiche "+noms[n], f, f"Fiche de présentation {noms[n]}.")
add("liboke-fiche-complete","LIBOKÉ : fiche complète","docs/documents-filiales/LIBOKE-Epargne-Sante-fiche-complete.pdf")
add("liboke-formulaires","LIBOKÉ : dossier complet des 7 formulaires","docs/documents-filiales/liboke-formulaires/LIBOKE-dossier-complet-7-fiches.pdf")
add("dossier-partenariat","Dossier de partenariat STAR ENTREPRISE (7 pages et 3 fiches à remplir)","docs/dossiers-speciaux/STAR-ENTREPRISE-Dossier-de-partenariat.pdf")
add("beach-village-presentation","Dossier de présentation STAR BEACH VILLAGE","docs/dossiers-speciaux/STAR-BEACH-VILLAGE-Dossier-de-presentation.pdf")
add("beach-village-investisseur","Dossier investisseur STAR BEACH VILLAGE","docs/dossiers-speciaux/STAR-BEACH-VILLAGE-Dossier-investisseur.pdf")
add("terrain-sur-presentation","Dossier de présentation TERRAIN SÛR","docs/dossiers-speciaux/TERRAIN-SUR-Dossier-de-presentation.pdf")
add("terrain-sur-guide","Guide d'utilisation TERRAIN SÛR","docs/dossiers-speciaux/GUIDE-UTILISATION-TERRAIN-SUR.pdf")
add("check-in-star-presentation","Dossier de présentation CHECK-IN STAR","docs/dossiers-speciaux/CHECK-IN-STAR-Dossier-de-presentation.pdf")
add("check-in-star-guide","Guide d'utilisation CHECK-IN STAR","docs/dossiers-speciaux/GUIDE-UTILISATION-CHECK-IN-STAR.pdf")
add("star-alerte-presentation","Dossier de présentation STAR ALERTE","docs/star-alerte-dossier-presentation.pdf")
add("kidimbou-guide","Guide KIDIMBOU (démarches de l'entreprise)","docs/kindimbou-guide-utilisation.pdf")
add("guide-star-entreprise","Guide d'utilisation STAR ENTREPRISE","docs/guide-utilisation-star-entreprise.pdf")
add("fiches-produits","Fiches produits STAR ENTREPRISE","docs/fiches-produits-star-entreprise.pdf")
add("contrat-prestation-services","Modèle de contrat de prestation de services","docs/dossiers-speciaux/STAR-ENTREPRISE-Contrat-de-prestation-de-services.pdf","Modèle de contrat de prestation de services (à compléter).")
os.makedirs("envois/valides", exist_ok=True)
reg_path="tools/biblio-sarah.json"; reg = json.load(open(reg_path)) if os.path.exists(reg_path) else {}
sortie={}; total=0
for cle,d in docs.items():
    if not os.path.exists(d["src"]): print("MANQUE", d["src"]); continue
    tok = reg.get(cle) or secrets.token_hex(8); reg[cle]=tok
    nom = re.sub(r"[^A-Za-z0-9._-]+","-", os.path.basename(d["src"]))
    dest=f"envois/valides/{tok}/{nom}"; os.makedirs(os.path.dirname(dest), exist_ok=True)
    if not os.path.exists(dest): shutil.copyfile(d["src"], dest)
    total+=os.path.getsize(dest); sortie[cle]=dict(titre=d["titre"], chemin=f"valides/{tok}/{nom}", fichier=nom, legende=d["legende"])
json.dump(reg, open(reg_path,"w"), indent=1)
open("netlify/functions/_sarah_biblio.mts","w").write("// GÉNÉRÉ par tools/fabrique-biblio-sarah.py : documents que Sarah peut PROPOSER ; chacun ne part qu'après validation de l'équipe. Ne pas modifier à la main.\nexport const BIBLIO: Record<string, { titre: string; chemin: string; fichier: string; legende: string }> = "+json.dumps(sortie, ensure_ascii=False, indent=1)+";\n")
print(len(sortie),"documents,", round(total/1e6,1),"Mo")
