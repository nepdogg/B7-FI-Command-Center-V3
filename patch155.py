from pathlib import Path
import json,hashlib
root=Path(__file__).resolve().parent
def digest(b):return hashlib.sha256(b).hexdigest()
def update():
 changes={}
 for name,(old,new,ops) in json.loads((root/'changes155.json').read_text(encoding='utf8')).items():
  path=root/name
  data=path.read_bytes()
  if digest(data)==new:continue
  if digest(data)!=old:raise SystemExit('Unrecognized file '+name+'. Use the standard update ZIP for modified or older installations.')
  lines=data.splitlines(keepends=True)
  for i,j,insert in reversed(ops):lines[i:j]=[insert.encode('utf8')]
  result=b''.join(lines)
  if digest(result)!=new:raise SystemExit('Verification failed for '+name)
  changes[path]=(data,result)
 if changes:
  import tempfile
  backup=Path(tempfile.mkdtemp(prefix='backup-150004-',dir=str(root)))
  for path,(data,result) in changes.items():
   dest=backup/path.relative_to(root)
   dest.parent.mkdir(exist_ok=True,parents=True)
   dest.write_bytes(data)
  print('Backup saved in',backup)
  for path,(data,result) in changes.items():
   tmp=path.with_name(path.name+'.155.tmp')
   tmp.write_bytes(result)
   tmp.replace(path)
 print('FI Command Center V15.0.5 is ready. Run START-COMMAND-CENTER.bat.')
if __name__=='__main__':update()
