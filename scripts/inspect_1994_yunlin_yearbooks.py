"""Read public yearbook tables; do not change election data or publish book pages."""
import base64, concurrent.futures, hashlib, json, urllib.request
import fitz

JOBS = [{"name":"tuku","url":"https://ws.yunlin.gov.tw/Download.ashx?icon=.pdf&n=MTEz5bm057Wx6KiI5bm05aCxLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvNTEyL3JlbGZpbGUvMTYyMzYvNTc2MDIzLzRjNTYxOWJlLWUzNzAtNGE0ZC1hYzU0LTJkMzIwMDZiYWYzZi5wZGY%3D"},{"name":"gukeng","url":"https://ws.yunlin.gov.tw/Download.ashx?icon=.pdf&n=MTEz5bm05bqm57Wx6KiI5bm05aCxLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvNTE4L3JlbGZpbGUvMTUyNzUvMjk1MjYxL2QyZmE1YjlhLTYwMTUtNDI1NC05ZjVmLWViNmFiZmY1NGVhZC5wZGY%3D"},{"name":"erlun","url":"https://ws.yunlin.gov.tw/Download.ashx?n=MTEz5bm057Wx6KiI5bm05aCxKOWFqCkucGRm&u=LzAwMS9VcGxvYWQvNjA1L3JlbGZpbGUvMjE1NjIvNTA0NTcyLzk4NzkzNDZmLTE5NTktNDIzMy1iMDA1LWZhNzFjYjk5Zjc5Ny5wZGY%3D"}]

def inspect(job):
    try:
        req = urllib.request.Request(job['url'], headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=80) as response:
            data = response.read(100 * 1024 * 1024)
        assert data.startswith(b'%PDF'), 'not PDF'
        doc = fitz.open(stream=data, filetype='pdf')
        found = []
        for i, page in enumerate(doc):
            text = page.get_text()
            compact = ''.join(text.split())
            if '3-6' in compact and any(x in compact for x in ['鄉長選舉概況', '鎮長選舉概況']):
                found.extend([i, i + 1])
        output = dict(job, sha256=hashlib.sha256(data).hexdigest(), bytes=len(data), pages=len(doc), tables=[])
        for i in sorted(set(found)):
            if i >= len(doc):
                continue
            page = doc[i]
            pix = page.get_pixmap(matrix=fitz.Matrix(1400 / page.rect.width, 1400 / page.rect.width), alpha=False)
            output['tables'].append(dict(page=i + 1, text=page.get_text(), jpeg=base64.b64encode(pix.tobytes('jpeg', jpg_quality=80)).decode()))
        return output
    except Exception as error:
        return dict(job, error=str(error))

if __name__ == '__main__':
    recovered = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for result in pool.map(inspect, JOBS):
            print('YEARBOOK_RESULT ' + json.dumps(result, ensure_ascii=False), flush=True)
            recovered += bool(result.get('tables'))
    if not recovered:
        raise SystemExit('No original election tables recovered; no data was verified or changed.')
