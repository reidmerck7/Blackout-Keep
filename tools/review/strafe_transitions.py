"""Planted-foot slide and foot jerk across locked-on transitions (Iven frozen). Serve the repo on :8000 first.
usage: python3 tools/review/strafe_transitions.py [\"wd>d,d>a,d>d>atk,wd>wd>roll,...\"] [top N]
keys: w wd d sd s sa a wa 0 (idle); optional third part atk|roll fires on the switch."""
import asyncio, re, sys, json, itertools
from playwright.async_api import async_playwright
src=open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'strafe_dirs.py')).read()
SETUP=re.search(r'SETUP = """(.*?)"""', src, re.S).group(1)
D={'w':['KeyW'],'wd':['KeyW','KeyD'],'d':['KeyD'],'sd':['KeyS','KeyD'],'s':['KeyS'],'sa':['KeyS','KeyA'],'a':['KeyA'],'wa':['KeyW','KeyA'],'0':[]}
pairs=[p.split('>') for p in sys.argv[1].split(',')] if len(sys.argv)>1 else [[a,b] for a in D for b in D if a!=b]
JS="""([k1,k2,act]) => { __reset(); keeper.set(-1,0,-7.5); player.set(-1,0,-2.4); for(let i=0;i<10;i++) __step(1/60);
 k1.forEach(k=>keys.add(k)); for(let i=0;i<45;i++) __step(1/60);
 keys.clear(); k2.forEach(k=>keys.add(k)); if(act==='atk') swing(false); if(act==='roll') dodge();
 const out=[]; for(let i=0;i<50;i++){ __step(1/60); knight.rig.updateMatrixWorld(true);
  const f=['footL','footR'].map(j=>knight.ctrl[j].getWorldPosition(new T.Vector3())); out.push([f[0].x,f[0].y,f[0].z,f[1].x,f[1].y,f[1].z]); }
 return out; }"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg=await b.new_page(viewport={"width":160,"height":160}); await pg.goto("http://localhost:8000/index.html")
    await pg.wait_for_function("() => typeof knight !== 'undefined' && !!knight.officerModel && !!iven.ivenModel",timeout=60000); await pg.wait_for_timeout(800)
    await pg.evaluate(SETUP); res=[]
    for pr in pairs:
      a,b2=pr[0],pr[1]; act=pr[2] if len(pr)>2 else ''
      rows=await pg.evaluate(JS,[D[a],D[b2],act])
      ymin=min(min(r[1],r[4]) for r in rows); slide=0; slsum=0; jerk=0
      for i in range(1,len(rows)):
        for o in (0,3):
          if rows[i][o+1]<ymin+0.035 and rows[i-1][o+1]<ymin+0.035:
            s=((rows[i][o]-rows[i-1][o])**2+(rows[i][o+2]-rows[i-1][o+2])**2)**.5*60; slide=max(slide,s); slsum+=s/60
        if i<len(rows)-1:
          for o in (0,3):
            jerk=max(jerk,sum((rows[i-1][o+k]-2*rows[i][o+k]+rows[i+1][o+k])**2 for k in range(3))**.5*3600)
      res.append((slsum,f"{a:>2}>{b2:<2}{act:4s} planted slide max {slide:4.2f} m/s total {slsum:4.2f} m  foot jerk peak {jerk:5.0f}"))
    await b.close()
  for _,l in sorted(res,reverse=True)[:int(sys.argv[2]) if len(sys.argv)>2 else 99]: print(l)
asyncio.run(main())
