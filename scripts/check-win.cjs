const {chromium}=require('playwright')
const fs=require('node:fs/promises')
const path=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')

;(async()=>{
  const base=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'puzzle-play-'))
  let vite, browser, page
  try {
    const outfile=path.join(base,'middleware.mjs')
    await require('esbuild').build({entryPoints:['localApi.ts'],bundle:true,format:'esm',platform:'node',outfile})
    const {apiPlugin}=await import(pathToFileURL(outfile))
    vite=await (await import('vite')).createServer({configFile:false,plugins:[apiPlugin({},base)],server:{host:'127.0.0.1',port:5192,open:false}})
    await vite.listen()
    const url=vite.resolvedUrls.local[0]
    const image='data:image/webp;base64,'+(await fs.readFile('src/assets/selection-lake.webp')).toString('base64')
    const profile=require('node:crypto').randomUUID()
    const api=async (route,body)=>{
      const r=await fetch(url+'api/'+route,{headers:{'X-Puzzle-Profile':profile,'Content-Type':'application/json'},method:body?'POST':'GET',body:JSON.stringify(body)})
      assert.equal(r.ok,true)
      return r.json()
    }
    await api('gallery',{config:{rows:3,cols:3},moves:1,time:8,actionMoves:1,assistanceMode:'clean',hasDetailedProfile:true,
      previewImage:image,sourceImage:image,replaySetup:{version:1,startBoard:[0,1,2,3,4,5,6,8,7],emptyIndex:7,shuffleMoves:[]}})
    browser=await chromium.launch({channel:'msedge'})
    page=await browser.newPage({viewport:{width:1280,height:840}})
    await page.route('**/*',r=>r.request().url().startsWith(url)&&!r.request().url().includes('/api/music')?r.continue():r.abort())
    page.on('pageerror',e=>console.error(e.message.slice(0,200)))
    await page.addInitScript(id=>{
      localStorage.setItem('puzzle-player',id)
      for (const key of ['localOnly','recordMoves','still']) localStorage.setItem(key+'.'+id,'true')
      localStorage.setItem('schiebepuzzle.musicMuted','true')
    },profile)
    page.setDefaultTimeout(10000)
    await page.goto(url)
    await page.getByText('Meine Ziele',{exact:true}).click()
    await page.getByText('3×3 spielen',{exact:true}).click()
    const board=page.locator('.puzzle-canvas')
    await board.waitFor()
    await page.waitForTimeout(1400)
    const {x,y,width,height}=await board.boundingBox()
    await page.mouse.move(x+width*5/6,y+height*5/6)
    await page.mouse.down()
    await page.mouse.move(x+width/2,y+height*5/6,{steps:8})
    await page.mouse.up()
    await page.locator('.win-content').waitFor()
    await page.waitForTimeout(900)
    const stats=await api('stats')
    assert.equal(stats.totalSolved,1)
    const win=stats.completionHistory[0]
    assert.equal(win.moves,1)
    assert.equal((await api('gallery')).entries[0].id,win.id)
    assert.equal((await api('saves')).length,0)
    const frames=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),'film-'+win.id+'.'+profile)
    assert.deepEqual(frames[frames.length-1][1],[0,1,2,3,4,5,6,7,8])
    console.log('Tagespuzzle, Ziehen, Abschluss-ID, Aufzeichnung und Aufräumen geprüft.')
  } catch(e) {
    if (page) console.log((await page.locator('body').innerText()).slice(0,500))
    throw e
  } finally {
    await browser?.close()
    await vite?.close()
    await fs.rm(base,{recursive:true,force:true})
  }
})()
