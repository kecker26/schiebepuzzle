// Nach npm run build mit einem lokal installierten Playwright und Edge ausführen.
const {chromium}=require('playwright')
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const out='output/browser-check'
fs.mkdirSync(out,{recursive:true})
async function run(browser,n,width,mode){
 const p=await browser.newPage({viewport:{width,height:width===390?844:width===1280?800:1080}})
 const errors=[]
 p.on('pageerror',err=>{errors.push(err.message);console.error(err.message.slice(0,200))})
 p.setDefaultTimeout(7500)
 const cdp=await p.context().newCDPSession(p)
 const report={n,width,mode}
 const scripts=new Set()
 p.on('response',r=>{if(r.request().resourceType()==='script')scripts.add(path.basename(new URL(r.url()).pathname))})
 const heap=async()=>Math.round((await cdp.send('Runtime.getHeapUsage')).usedSize/1048576)
 const original='data:image/webp;base64,'+fs.readFileSync('src/assets/selection-lake.webp','base64')
 const images=await p.evaluate(async src=>{
   const img=new Image()
   img.src=src;await img.decode()
   return Array.from({length:12},(_,i)=>[64,320,960].map(width=>{
     const canvas=document.createElement('canvas')
     canvas.width=width;canvas.height=width
     canvas.getContext('2d').drawImage(img,-i*width/30,0,width*1.4,width)
     return canvas.toDataURL('image/jpeg',.84)
   }))
 },original)
 const entries=Array.from({length:n},(_,i)=>({id:'run-'+i,config:{rows:3,cols:3},completedAt:new Date(Date.now()-i*60000).toISOString(),
 previewImage:images[i%12][1],sourceImage:images[i%12][2],moves:i+4,time:25+i,actionMoves:i+4,hintCount:0,undoCount:0,redoCount:0,suggestedMoveCount:0,assistanceMode:'clean',hasDetailedProfile:true,
 replaySetup:{version:1,startBoard:[0,1,2,3,4,5,6,8,7],emptyIndex:7,shuffleMoves:[]}}))
 const history=entries.map(({sourceImage,replaySetup,...row},i)=>({...row,previewImage:images[i%12][0]}))
 const stats={totalSolved:n,byDifficulty:[],completionHistory:history,recentCompletions:history.slice(0,5),cleanSolvedCount:n,profiledSolvedCount:n,assistedSolvedCount:0,autoAssistedSolvedCount:0,legacySolvedCount:0,totalTime:1000,totalMoves:3000}
 await p.addInitScript(mode=>{localStorage.setItem('puzzle-theme-mode',mode==='light'?'light':'dark');localStorage.setItem('puzzle-theme-intensity',mode==='vivid'?'vivid':'balanced');localStorage.setItem('puzzle-emotion-theme-enabled','true');localStorage.setItem('localOnly','true')},mode)
 await p.route('**/*',r=>{
   const url=new URL(r.request().url()),k=url.pathname
   if(url.host!=='audit.local')return r.abort()
   if(k.startsWith('/api/')){
     const overview=url.searchParams.has('overview')
     const values=images.flat()
     const gallery={overview,values:overview?images.map(v=>v[1]):values,totalEntries:n,entries:entries.map((e,i)=>({...e,previewImage:overview?i%12:i%12*3+1,sourceImage:overview?null:i%12*3+2}))}
     return r.fulfill({json:k==='/api/gallery'?gallery:k==='/api/stats'?stats:k==='/api/collections'?{collections:[]}:k==='/api/saves'&&r.request().method()==='POST'?{...r.request().postDataJSON(),id:'test',name:'Test'}:[]})
   }
   const f=path.resolve('dist',k==='/'?'index.html':k.slice(1))
   return f.startsWith(path.resolve('dist')+path.sep)&&fs.existsSync(f)?r.fulfill({path:f}):r.abort()
 })
 const text=t=>p.getByText(t,{exact:true}).filter({visible:true}).first()
 const snap=async name=>{
   await p.waitForTimeout(1000)
   await p.screenshot({path:out+'/'+width+'-'+mode+'-'+name+'.png'})
   const delta=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   if(delta>1) console.log(name,delta,await p.evaluate(()=>Array.from(document.querySelectorAll('*')).filter(e=>e.getBoundingClientRect().right>innerWidth+2).map(e=>String(e.className).slice(0,50)).slice(0,5)))
 }
 const timer=()=>Date.now()
 try{
   let t=timer()
   await p.goto('http://audit.local/')
   await text('Spiel starten').waitFor()
   await p.waitForLoadState('networkidle')
   report.start=timer()-t;report.heapStart=await heap()
   report.initialScripts=[...scripts]
   assert.ok(!report.initialScripts.some(name=>/^Upload(StatsVisualReport|Screen)-/.test(name)))
   await snap('start')
   await text('Einstellungen').click()
   await snap('settings')
   await p.keyboard.press('Escape')
   await text('Meine Ziele').click()
   await snap('goals')
   await p.keyboard.press('Escape')
   await text('Spiel starten').click()
   await text('Galerie').waitFor()
   t=timer()
   await text('Galerie').click()
   await p.locator('.catalog-grid button').first().waitFor()
   report.gallery=timer()-t;report.heapGallery=await heap()
   await snap('gallery')
   const grid=p.locator('.catalog-grid button')
   assert.equal(await grid.first().locator('img').evaluate(e=>e.naturalWidth),320)
   t=timer()
   await grid.nth(1).click()
   await grid.nth(1).filter({has:p.locator('.catalog-check')}).waitFor()
   report.switch=timer()-t
   await p.locator('.catalog-mode').click()
   await p.locator('.gallery-photo img').first().waitFor()
   await snap('original')
   assert.equal(await p.locator('.gallery-photo img').first().evaluate(e=>e.naturalWidth),960)
   await p.locator('[data-workspace-window-nav=stats]').click()
   await text('Weitere Auswertungen').click()
   await p.locator('.pb-record img').first().waitFor()
   await snap('stats')
   await p.locator('.pb-record').first().scrollIntoViewIfNeeded()
   await snap('records')
   assert.equal(await p.locator('.pb-record img').first().evaluate(e=>e.naturalWidth),960)
   await text('Auswahl für Diagramme übernehmen').click()
   await p.locator('.trend-toolbar button[aria-pressed=true]').first().waitFor()
   await snap('charts')
   await text('Zur Auswahl').click()
   await p.locator('input[type=file]').first().setInputFiles('src/assets/selection-lake.webp')
   await text('Puzzle vorbereiten').waitFor()
   await snap('crop')
   t=timer()
   await text('Spiel starten').click()
   await p.locator('.puzzle-canvas').waitFor()
   report.play=timer()-t;report.heapPlay=await heap()
   await snap('play')
   assert.deepEqual(errors,[])
   console.log(JSON.stringify(report))
   return report
 }catch(err){
   console.log((await p.locator('body').innerText()).slice(0,450))
   await p.screenshot({path:out+'/error.png'})
   throw err
 }finally{await p.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'msedge'})
 try{
   const rows=[]
   for(const args of [[25,1280,'light'],[250,1920,'dark'],[1000,390,'vivid']])rows.push(await run(b,...args))
   fs.writeFileSync(out+'/metrics.json',JSON.stringify(rows,null,2))
 }finally{await b.close()}
})()
