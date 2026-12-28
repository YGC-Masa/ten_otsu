from pathlib import Path
import base64,sys,zipfile
base=Path(__file__).resolve().parent
src=Path(sys.argv[1])/'images/assets/char/af_manaka/standing'
s=(base/'template.html').read_text()
s=s.replace('@14@','data:image/png;base64,'+base64.b64encode((base/'manaka.png').read_bytes()).decode())
for name in ['perfect-v2','pose-hat']:
 s=s.replace('@'+name+'@','data:image/png;base64,'+base64.b64encode((base/(name+'.png')).read_bytes()).decode())
for i in ['16']:
 f=next(src.glob('af_manaka_expression_'+i+'_*.webp'))
 s=s.replace('@'+i+'@','data:image/webp;base64,'+base64.b64encode(f.read_bytes()).decode())
(base/'index.html').write_text(s)
with zipfile.ZipFile(base.parent/'manaka-west.zip','w',zipfile.ZIP_DEFLATED) as z:
 for f in ('index.html','perfect-v2.png','pose-hat.png','manaka.png','template.html','build.py','test.cjs','README.md'):z.write(base/f,f)
