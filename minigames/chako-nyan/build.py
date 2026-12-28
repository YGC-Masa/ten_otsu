import pathlib as p,base64,zipfile,sys
root=p.Path(sys.argv[1] if len(sys.argv)>1 else 'ten_otsu')/'images/assets/char/an_chako/standing'
h=p.Path('game.html').read_text()
for k in ['14','16','08','12']:
 b=next(root.glob('an_charcoal_expression_'+k+'_*.webp')).read_bytes()
 h=h.replace('@'+k+'@','data:image/webp;base64,'+base64.b64encode(b).decode())
p.Path('index.html').write_text(h)
with zipfile.ZipFile('../chako-nyan.zip','w',zipfile.ZIP_DEFLATED) as z:
 for n in ['index.html','game.html','build.py','README.md','test.cjs']:z.write(n)
