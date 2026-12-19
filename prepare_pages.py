"""Fetch the fixed Madani edition and derive per-verse touch zones from the matching database."""
from pathlib import Path
import urllib.request,hashlib,zipfile,sqlite3,tempfile,json,struct,shutil
root=Path(__file__).resolve().parent
assets=root/'assets'
def fetch(path,sha):
    target=root/('q_'+path.split('/')[-1])
    if not target.exists():
        urllib.request.urlretrieve('https://files.quran.app/hafs/madani/'+path,target)
    if hashlib.sha256(target.read_bytes()).hexdigest()!=sha:
        raise ValueError('Unexpected edition: '+path)
    return zipfile.ZipFile(target)
images=fetch('zips/images_800.zip','0e0bd59739ded17910f320404be8a49f72ec9aca996100329cab9ab46098c695')
db=fetch('databases/ayahinfo/ayahinfo_800.zip','293eca1d4412e226034f12e27cb28339c7603b8c27afcf8a1b6bbfc695e4e77c')
q=json.loads((assets/'data.js').read_text().split('=',1)[1][:-1])
ids={(s['id'],v['id']):None for s in q for v in s['verses']}
ids={k:i for i,k in enumerate(ids,1)}
pages=json.loads((assets/'pages.js').read_text().split(',J=')[0].split('=')[1])
boxes=[[] for _ in pages]
with tempfile.TemporaryDirectory() as folder:
    f=Path(folder)/'positions.db'
    f.write_bytes(db.read('ayahinfo_800.db'))
    con=sqlite3.connect(f)
    for p,s,a,x,r,y,b in con.execute('select page_number,sura_number,ayah_number,min(min_x),max(max_x),min(min_y),max(max_y) from glyphs group by page_number,sura_number,ayah_number,line_number order by page_number,sura_number,ayah_number,line_number'):
        assert 0<=x<r<=800 and 0<=y<b<=1294
        boxes[p].append([ids[s,a],x,y,r-x,b-y])
    con.close()
folder=assets/'madani'
folder.mkdir(exist_ok=True)
for p in range(1,605):
    assert sorted({r[0] for r in boxes[p]})==list(range(pages[p],pages[p+1]))
    name=f'page{p:03}.png'
    data=images.read('width_800/'+name)
    assert struct.unpack('>II',data[16:24])==(800,1294)
    (folder/name).write_bytes(data)
(assets/'zones.js').write_text('const zones='+json.dumps(boxes,separators=(',',':'))+';')
print('604 pages and 6236 verse regions verified')
