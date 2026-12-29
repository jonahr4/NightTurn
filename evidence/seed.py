import json,sys,random
from datetime import date,timedelta
p=sys.argv[1]+'/seed/library.json'; d=json.load(open(p)); random.seed(4)
def b(id,title,author,pages,shelf,cover,work,cur,added,finished=''):
    d['books'].append(dict(id=id,title=title,author=author,total_pages=pages,current_page=cur,shelf=shelf,rating=0,cover=f'ol:{cover}',target_date='',added=added,finished=finished,meta=dict(work=work,year=2015)))
def s(book,day,a,z,timed=True,h=2):
    sec=int((z-a)*random.uniform(55,85)) if timed else None
    d['laps'].append(dict(id=f'{book}{day}{a}',date=day,at=f'{day}T{h+20}:00:00.000Z',book_id=book,pages=z-a,start_page=a,end_page=z,seconds=sec,pace=sec/(z-a) if sec else None))
b('d1','Project Hail Mary','Andy Weir',496,'current',11200092,'OL21745884W',318,'2026-12-01')
pg=0
for day,n in [(2,22),(3,31),(4,18),(6,40),(7,12),(11,35),(12,28),(13,24),(18,45),(20,16),(21,27),(27,20)]:
    s('d1',f'2026-12-{day:02d}',pg,pg+n); pg+=n
assert pg==318,pg
b('d2','The Midnight Library','Matt Haig',0,'current',10313767,'OL20965973W',90,'2026-12-01')
s('d2','2026-12-10',0,40); s('d2','2026-12-12',40,90)
b('d3','Dune','Frank Herbert',604,'read',11481354,'OL893414W',604,'2026-01-30','2026-03-14')
pg=0; day=date(2026,1,31); end=date(2026,3,14)
days=[end-timedelta(i) for i in range(43) if i==0 or random.random()<.75][::-1]
for i,x in enumerate(days):
    z=604 if i==len(days)-1 else pg+max(3,int((604-pg)/(len(days)-i)*random.uniform(.6,1.3)))
    s('d3',str(x),pg,z); pg=z
b('d4','The Martian','Andy Weir',407,'current',11447888,'OL17091839W',52,'2026-12-20'); s('d4','2026-12-23',0,52)
b('d5','Educated','Tara Westover',384,'current',8314077,'OL18139176W',0,'2026-12-20')
b('d6','The Hobbit','J.R.R. Tolkien',310,'read',14627509,'OL27482W',310,'2026-11-01','2026-11-20')
s('d6','2026-11-04',0,90,False); s('d6','2026-11-09',90,200,False); s('d6','2026-11-15',240,300,False)
json.dump(d,open(p,'w'),indent=1)
