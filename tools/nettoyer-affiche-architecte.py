# Efface l'ancien texte (06 656 50 50 + badges) du bas de l'affiche Architecte en reconstruisant le fond (inpainting).
# Lancer : PYTHONPATH=<dossier opencv> python3 tools/nettoyer-affiche-architecte.py
import cv2, numpy as np, os
R = os.path.join(os.path.dirname(__file__), "..", "affiches", "corrections")
im = cv2.imread(os.path.join(R, "affiche-architecte-ORIGINALE.png"))
mask = np.zeros(im.shape[:2], np.uint8)
for x0, y0, x1, y1 in [(10, 952, 330, 1056), (484, 934, 706, 1044)]:
    mask[y0:y1, x0:x1] = 255
# on ne garde que les pixels qui sont du texte/icône : écart fort avec un fond lissé
bg = cv2.medianBlur(im, 41)
diff = cv2.absdiff(im, bg).max(axis=2)
txt = ((diff > 22) & (mask > 0)).astype(np.uint8) * 255
txt = cv2.dilate(txt, np.ones((5, 5), np.uint8), iterations=2)
big = cv2.resize(im, None, fx=2, fy=2, interpolation=cv2.INTER_LANCZOS4)
mbig = cv2.resize(txt, None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST)
out = cv2.inpaint(big, mbig, 7, cv2.INPAINT_TELEA)
cv2.imwrite(os.path.join(R, "affiche-architecte-FOND-propre.png"), out)
print("OK", int(txt.sum() / 255))
