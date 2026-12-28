# Two more earlier sessions, so the seed reader is past the app's five-session floor. Evidence only.
import json
p = 'seed/library.json'; d = json.load(open(p))
d['laps'] += [
    dict(id='e1', date='2026-10-27', at='2026-10-28T03:00:00.000Z', book_id='b1', pages=10, start_page=190, end_page=200, seconds=680, pace=68),
    dict(id='e2', date='2026-10-20', at='2026-10-21T03:00:00.000Z', book_id='b1', pages=8, start_page=200, end_page=208, seconds=544, pace=68),
]
json.dump(d, open(p, 'w'), indent=1)
