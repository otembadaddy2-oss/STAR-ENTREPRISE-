"""Contrôle de couleurs : refuse les captures où du vert franc ou du rouge franc (couleurs de drapeau) occupent plus de 0,15 % des pixels.
Usage : python3 tools/controle-couleurs.py capture1.png capture2.png ...   (les zones de photos réelles sont à écarter : captures d'interface)"""
import sys, colorsys
from PIL import Image
bad = 0
for f in sys.argv[1:]:
    im = Image.open(f).convert("RGB"); im.thumbnail((400, 400)); px = list(im.getdata()); n = len(px); vert = rouge = 0
    for r, g, b in px:
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255); h *= 360
        if s > 0.45 and v > 0.3 and 75 <= h <= 165: vert += 1
        elif s > 0.65 and v > 0.45 and (h >= 350 or h <= 8): rouge += 1
    pv, pr = vert * 100 / n, rouge * 100 / n; ok = pv < 0.15 and pr < 0.15; bad += (not ok)
    print(("OK  " if ok else "KO  ") + f.split("/")[-1] + f"  vert {pv:.2f} %  rouge {pr:.2f} %")
sys.exit(1 if bad else 0)
