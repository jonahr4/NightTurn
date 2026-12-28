# Adds unfinished demo books to seed/library.json, so the picker has a real shelf. Evidence only.
import json
p = 'seed/library.json'; d = json.load(open(p))
def b(id, title, author, pages, cover, work, year, cur=0):
    return dict(id=id, title=title, author=author, total_pages=pages, current_page=cur, shelf='current' if cur else 'want', rating=0, cover=f'ol:{cover}', target_date='', added='2026-01-05', finished='', meta=dict(work=work, year=year, rating=0, ratings_count=0))
d['books'] += [
    b('d1', 'Project Hail Mary', 'Andy Weir', 496, 11200092, 'OL21745884W', 2021, 112),
    b('d2', 'The Midnight Library', 'Matt Haig', 304, 10313767, 'OL20965973W', 2020, 40),
    b('d3', 'Dune', 'Frank Herbert', 604, 11481354, 'OL893414W', 1965),
    b('d4', 'The Martian', 'Andy Weir', 407, 11447888, 'OL17091839W', 2011),
    b('d5', 'Educated', 'Tara Westover', 384, 8314077, 'OL18139176W', 2018),
    b('d6', 'The Hobbit', 'J.R.R. Tolkien', 310, 14627509, 'OL27482W', 1937),
    b('d7', 'Sapiens', 'Yuval Noah Harari', 456, 8634250, 'OL17075811W', 2011),
    b('d8', 'Steve Jobs', 'Walter Isaacson', 664, 12374726, 'OL16085155W', 2011),
    b('d9', 'The Great Gatsby', 'F. Scott Fitzgerald', 180, 10590366, 'OL468431W', 1925),
]
json.dump(d, open(p, 'w'), indent=1)
