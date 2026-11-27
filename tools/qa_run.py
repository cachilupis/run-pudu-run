import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=swiftshader','--enable-unsafe-swiftshader'])
        pg = await b.new_page(viewport={'width':1280,'height':720})
        errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('http://localhost:8766/index.html'); await pg.wait_for_function("window.__rpr && __rpr.scene.isActive('Menu')", timeout=30000)
        bot=open('/root/test/bot.js').read()
        for lvl in [0,1,2]:
            await pg.evaluate(f"__rpr.scene.getScene('Menu').scene.start('Game',{{level:{lvl}}})" if lvl==0 else f"(()=>{{__rpr.scene.stop('Game'); __rpr.scene.start('Game',{{level:{lvl}}})}})()")
            await pg.wait_for_function(f"__rpr.scene.isActive('Game') && __rpr.scene.getScene('Game').levelIndex==={lvl} && __rpr.scene.getScene('Game').player", timeout=15000)
            await pg.wait_for_timeout(800)
            await pg.evaluate(bot)
            for i in range(90):
                await pg.wait_for_timeout(1000)
                st = await pg.evaluate("window.__qa")
                if st['done']: break
            print('LEVEL',lvl+1, 'done' if st['done'] else 'NOT DONE', 'maxX',round(st['maxX']), 'deaths',st['deaths'], 'stuck',st['stuck'], 'time',i+1,'s')
            await pg.screenshot(path=f'/root/test/qa_l{lvl+1}.png')
        print('errors',errs[:5])
        await b.close()
asyncio.run(main())
