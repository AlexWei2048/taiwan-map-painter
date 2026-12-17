"""Recover two exact workbooks from Nantou's public 96-year RAR, without modifying it.
Run: python nantou-yearbook-replay-pinned.py original.rar /path/to/7zz existing-output-directory
Official RAR: https://www.nantou.gov.tw/upload/100565_1.rar
The regular readers stop at a damaged directory boundary, before the two members.
Pinned byte offsets and RAR header CRCs bind the recovery to this one verified input.
"""
from hashlib import sha256
from pathlib import Path
from struct import pack, unpack_from
import subprocess
from sys import argv
from tempfile import TemporaryDirectory
from zlib import crc32

digest = '83c950b32ea5d5dfced6174b8334bff13e6cffaefa604b47a9ec242f07113dba'
targets = (
    (3987709, 98, 9876, '3-11.xls', 'table.xls', '0f20965c9c63a82fcc14890eb7f5c9a189b24bf9ead1a4dcaf90815217ed1edb'),
    (4071840, 118, 41500, '行政組織彙整表.xls', 'summary.xls', '44643004baf78653647e1252566176599abff6dbbce4dd2469f6a79c489e7457'),
)
def run(source, executable, output):
    data = source.read_bytes()
    if sha256(data).hexdigest() != digest or not data.startswith(b'Rar!\x1a\x07\x00'):
        raise ValueError('Unexpected archive bytes')
    main_end = 7 + unpack_from('<H', data, 12)[0]
    end = pack('<BHH', 0x7b, 0, 7)
    trailer = pack('<H', crc32(end) & 0xffff) + end
    with TemporaryDirectory() as working:
        for offset, stride, size, name, dest, expected in targets:
            crc, kind, flags, header_size = unpack_from('<HBHH', data, offset)
            got_size = unpack_from('<I', data, offset + 7)[0]
            namesize = unpack_from('<H', data, offset + 26)[0]
            hdr = data[offset + 2:offset + stride]
            member = data[offset + 32:offset + 32 + namesize].split(b'\0')[0].decode('cp950')
            expected_path = '96年\\原始檔\\3行政組織\\' + name
            if not (kind == 0x74 and not flags & 0x100 and header_size == stride and got_size == size
                    and crc32(hdr) & 0xffff == crc and member == expected_path):
                raise ValueError(f'Archive member header mismatch for {name}')
            temp = Path(working) / 'pinned.rar'
            temp.write_bytes(data[:main_end] + data[offset:offset + stride + size] + trailer)
            payload = subprocess.check_output([str(executable.resolve()), 'x', '-so', str(temp)], timeout=30)
            if sha256(payload).hexdigest() != expected:
                raise ValueError(f'Workbook fingerprint mismatch for {name}')
            (output / dest).write_bytes(payload)
            print(f'{name}: {expected}')
if __name__ == '__main__':
    if len(argv) != 4:
        raise SystemExit(__doc__)
    run(*map(Path, argv[1:]))

