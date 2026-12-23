import sys
from PIL import Image
out, cols, *f = sys.argv[1:]; cols = int(cols); im = [Image.open(x).convert('RGB') for x in f]; w = 1240 // cols * (2 if cols > 1 else 1); 
im = [i.resize((w, i.height * w // i.width), Image.LANCZOS) for i in im]; h = max(i.height for i in im); rows = -(-len(im) // cols); s = Image.new('RGB', (w * cols, h * rows))
for k, i in enumerate(im): s.paste(i, (k % cols * w, k // cols * h))
s.save(out, quality=88)
