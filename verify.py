import json,pathlib
q=json.loads((pathlib.Path(__file__).parent/'assets/data.js').read_text(encoding='utf8').split('=',1)[1][:-1])
assert len(q)==114 and sum(len(s['verses']) for s in q)==6236
for n,s in enumerate(q,1):
 assert s['id']==n and len(s['verses'])==s['total_verses']
 for a,v in enumerate(s['verses'],1):
  assert v['id']==a and v['text'] and v['translation'] and v['tafsir']
print('114 / 6236 OK')
