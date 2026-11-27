import asyncio
from playwright.async_api import async_playwright
JS = """(()=>{const s=__rpr.scene.getScene('Game');
const solids=s.solids.getChildren().map(r=>r.body), ow=s.oneway.getChildren().map(r=>r.body), hz=s.hazards.getChildren().map(r=>r.body);
const tops=[...solids,...ow].map(b=>({l:b.left,r:b.right,t:b.top}));
const issues=[];
s.maquiGroup.getChildren().forEach(m=>{const b=m.body;
  if(solids.some(o=>b.right>o.left&&b.left<o.right&&b.bottom>o.top&&b.top<o.bottom)) issues.push('maqui dentro de sólido '+Math.round(m.x)+','+Math.round(m.y));
  if(hz.some(o=>Math.abs(o.center.x-m.x)<60&&m.y>o.top-120)) issues.push('maqui pegado a espina '+Math.round(m.x));
  const reach=tops.filter(t=>m.x>t.l-260&&m.x<t.r+260).map(t=>t.t-393-60); if(!reach.length||m.y<Math.min(...reach)) issues.push('maqui inalcanzable '+Math.round(m.x)+','+Math.round(m.y));});
hz.forEach(h=>{ solids.concat(ow).forEach(o=>{ if(o.left<h.right+40&&o.right>h.left-40&&o.bottom<h.top&&h.top-o.bottom<230) issues.push('bloque sobre espina x='+Math.round(h.center.x));
  if(o.top<h.top-20 && o.bottom>h.top-5 && ((o.left-h.right>=0&&o.left-h.right<90)||(h.left-o.right>=0&&h.left-o.right<90))) issues.push('espina pegada a muro x='+Math.round(h.center.x)); });
  const L=s.L; L.ground.forEach(([a,b])=>{ if(h.left<b && h.right>a && (h.left-a<90 && a>0 || b-h.right<90 && b<L.width)) issues.push('espina al borde de precipicio x='+Math.round(h.center.x)); }); });
return issues;})()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_function("window.__rpr && __rpr.scene.isActive('Menu')", timeout=30000)
        for lvl in [0,1,2]:
            await pg.evaluate(f"(()=>{{__rpr.scene.stop('Menu'); __rpr.scene.stop('Game'); __rpr.scene.start('Game',{{level:{lvl}}})}})()")
            await pg.wait_for_function(f"__rpr.scene.isActive('Game') && __rpr.scene.getScene('Game').levelIndex==={lvl} && __rpr.scene.getScene('Game').maquiGroup", timeout=15000)
            await pg.wait_for_timeout(500)
            print('NIVEL',lvl+1, await pg.evaluate(JS))
        await b.close()
asyncio.run(main())
