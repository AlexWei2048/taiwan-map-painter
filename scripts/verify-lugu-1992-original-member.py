#!/usr/bin/env python3
"""Replay exact non-solid RAR member and verify the 1992 Lugu original yearbook row.
Input is the previously downloaded official archive, or --download uses the recorded public URL.
No files are written and no prior corrupted archive segments are reconstructed.
"""
import argparse, ctypes as C, hashlib, json, struct, urllib.request, zlib
from pathlib import Path
import xlrd

ROOT = Path(__file__).resolve().parents[1]
PROOF = ROOT / "reports/research-handoffs/20261226-taitung-lugu-retrospective-winner-replay.json"

def digest(b): return hashlib.sha256(b).hexdigest()

def extract(data, spec):
    assert len(data) == spec["archiveBytes"] and digest(data) == spec["archiveSHA256"]
    assert data[:7] == b"Rar!\x1a\x07\x00"
    assert struct.unpack_from("<HBHH", data, 7)[1:] == (0x73, 0, 13)
    pos = spec["memberHeaderOffset"]
    crc, typ, flags, hs = struct.unpack_from("<HBHH", data, pos)
    assert typ == 0x74 and hs == spec["memberHeaderBytes"]
    assert not flags & (0x0001 | 0x0002 | 0x0004 | 0x0010 | 0x0100)  # split, encrypted, solid, large
    assert zlib.crc32(data[pos+2:pos+hs]) & 0xffff == crc
    packed, unpacked, _, crc32, _, _, _, ns, _ = struct.unpack_from("<IIBIIBBHI", data, pos+7)
    assert [packed, unpacked] == [spec["compressedBytes"], spec["memberBytes"]]
    assert format(crc32, "08x") == spec["memberCRC32"]
    name = data[pos+32:pos+32+ns].split(b"\x00")[0].decode("cp950").replace("\\", "/")
    assert name == spec["member"]
    # Original archive header and exact selected member header/compressed data only.
    subset = data[:20] + data[pos:pos+hs+packed]
    lib = C.CDLL("libarchive.so.13")
    P, I, S, L = C.c_void_p, C.c_int, C.c_size_t, C.c_ssize_t
    def fn(name, result, args):
        f = getattr(lib, name); f.restype = result; f.argtypes = args; return f
    archive = fn("archive_read_new", P, [])()
    try:
        assert fn("archive_read_support_format_all", I, [P])(archive) == 0
        assert fn("archive_read_support_filter_all", I, [P])(archive) == 0
        assert fn("archive_read_set_options", I, [P,C.c_char_p])(archive,b"hdrcharset=CP950") == 0
        buf = C.create_string_buffer(subset)
        assert fn("archive_read_open_memory", I, [P,P,S])(archive,buf,len(subset)) == 0
        entry = P()
        assert fn("archive_read_next_header", I, [P,C.POINTER(P)])(archive,C.byref(entry)) == 0
        out = C.create_string_buffer(unpacked); total = 0
        read = fn("archive_read_data", L, [P,P,S])
        while total < unpacked:
            count = read(archive,C.byref(out,total),unpacked-total)
            assert count > 0
            total += count
        x = out.raw[:total]
    finally:
        fn("archive_read_free",I,[P])(archive)
    assert zlib.crc32(x) == crc32 and digest(x) == spec["memberSHA256"]
    return x

def main():
    p = argparse.ArgumentParser()
    p.add_argument("archive", nargs="?", type=Path)
    p.add_argument("--download", action="store_true")
    args = p.parse_args()
    assert bool(args.archive) != args.download, "provide archive or --download"
    spec = json.loads(PROOF.read_text())["sources"]["lugu"]
    data = args.archive.read_bytes() if args.archive else urllib.request.urlopen(spec["archiveUrl"], timeout=50).read()
    x = extract(data, spec)
    sheet = xlrd.open_workbook(file_contents=x).sheet_by_name(spec["sheet"])
    assert sheet.row_values(spec["headingExcelRow"]-1)[0] == "鹿谷鄉"
    row = sheet.row_values(spec["resultExcelRow"]-1)
    assert row == spec["resultRow"]
    assert row[10]+row[11] == row[9] and row[9]<=row[5]
    print(json.dumps({"archiveSHA256":digest(data),"memberSHA256":digest(x),"row":row},ensure_ascii=False))

if __name__ == "__main__": main()
