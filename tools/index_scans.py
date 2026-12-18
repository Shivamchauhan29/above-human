"""Index the single-image scans for a reader that can request one JPEG at a time."""
import json,re,subprocess,zlib,sys,concurrent.futures
from pathlib import Path
from pypdf import PdfReader
root=Path(sys.argv[1])
def build(file):
    raw=file.read_bytes()
    doc=PdfReader(file)
    entries=[]
    directory=root/'thumbs'/file.stem
    directory.mkdir(exist_ok=True,parents=True)
    for i,page in enumerate(doc.pages,1):
        assert not page.rotation and not page.get('/Annots')
        match=re.fullmatch(rb'q\s+([.\d]+) 0 0 ([.\d]+) ([.\d]+) ([.\d]+) cm\s+/X0 Do\s+Q\s*',page.get_contents().get_data())
        assert match,(file,i,page.get_contents().get_data())
        w,h,x,y=map(float,match.groups())
        img=page['/Resources']['/XObject']['/X0']
        assert img['/ColorSpace']=='/DeviceRGB' and '/SMask' not in img and '/Decode' not in img
        compressed=img['/Filter']==['/FlateDecode','/DCTDecode']
        assert compressed or img['/Filter']=='/DCTDecode'
        data=img._data
        start=raw.find(data,doc.xref[0][img.indirect_reference.idnum])
        assert start>=0
        jpeg=zlib.decompress(data) if compressed else data
        assert jpeg.startswith(b'\xff\xd8')
        entries.append([start,len(data),w,h,x,y,int(compressed)])
        thumb=directory/f'{i}.jpg'
        if not thumb.exists():
            pixels=subprocess.check_output(['djpeg','-scale','1/8'],input=jpeg)
            thumb.write_bytes(subprocess.check_output(['cjpeg','-quality','50','-optimize'],input=pixels))
    return file.stem,entries
with concurrent.futures.ThreadPoolExecutor(5) as pool:
    scans=dict(pool.map(build,sorted((root/'pdf').glob('*.pdf'))))
assert sum(map(len,scans.values()))==969
Path('scans.js').write_text('export const scans='+json.dumps(scans,separators=(',',':'))+'\n')
print(len(scans),'documents indexed')
