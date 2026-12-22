import ctypes as c,ctypes.util,hashlib,json
from pathlib import Path
a=c.CDLL(ctypes.util.find_library('archive'));a.archive_read_new.restype=c.c_void_p
for fn in ('archive_read_support_filter_all','archive_read_support_format_all','archive_read_free'):
 getattr(a,fn).argtypes=[c.c_void_p]
a.archive_read_open_filename.argtypes=[c.c_void_p,c.c_char_p,c.c_size_t]
a.archive_read_next_header.argtypes=[c.c_void_p,c.POINTER(c.c_void_p)]
a.archive_entry_pathname.argtypes=[c.c_void_p];a.archive_entry_pathname.restype=c.c_char_p
a.archive_entry_size.argtypes=[c.c_void_p];a.archive_entry_size.restype=c.c_longlong
a.archive_read_data.argtypes=[c.c_void_p,c.c_void_p,c.c_size_t];a.archive_read_data.restype=c.c_ssize_t
a.archive_error_string.argtypes=[c.c_void_p];a.archive_error_string.restype=c.c_char_p
h=a.archive_read_new();a.archive_read_support_filter_all(h);a.archive_read_support_format_all(h)
assert a.archive_read_open_filename(h,b'cec-2008-president-station-original.bin',10240)==0
out=Path('cec-original-stations');out.mkdir(exist_ok=True);idx=[];entry=c.c_void_p()
while True:
 r=a.archive_read_next_header(h,c.byref(entry))
 if r==1:break
 if r<0 and not entry.value:raise RuntimeError(a.archive_error_string(h))
 raw=a.archive_entry_pathname(entry);size=a.archive_entry_size(entry)
 if not raw or size<=0:continue
 name=raw.decode('utf-8','replace')
 if '\ufffd' in name:
  name=raw.decode('cp950','replace')
 fn=out/(str(len(idx)).zfill(2)+'.xls');assert size<20_000_000
 chunks=[];b=c.create_string_buffer(65536)
 while True:
  n=a.archive_read_data(h,b,len(b))
  if n==0:break
  if n<0:raise RuntimeError(a.archive_error_string(h))
  chunks.append(b.raw[:n])
 v=b''.join(chunks);assert len(v)==size;fn.write_bytes(v);idx.append([name,str(fn),size,hashlib.sha256(v).hexdigest()]);print(idx[-1][:3])
a.archive_read_free(h);Path('station-xls-index.json').write_text(json.dumps(idx,ensure_ascii=False,indent=2))
