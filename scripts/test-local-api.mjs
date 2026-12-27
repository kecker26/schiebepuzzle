import { build } from 'esbuild'
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'

const base=await mkdtemp(join(tmpdir(),'puzzle-local-'))
const server=createServer()
try {
  const outfile=join(base,'api.mjs')
  await build({stdin:{contents:"export {apiPlugin} from './localApi.ts'; export {replaceDirectory} from './server/storage.ts'",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',outfile})
  const {apiPlugin,replaceDirectory}=await import(pathToFileURL(outfile))
  apiPlugin({},base).configureServer({middlewares:{use(fn){server.on('request',(req,res)=>fn(req,res,()=>res.end()))}}})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const api=async(path,method='GET',body,profile='',error=false)=>{
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{method,headers:{'Content-Type':'application/json','x-puzzle-profile':profile},body:JSON.stringify(body)})
    const data=await res.json()
    assert.equal(res.ok,!error,path+' '+JSON.stringify(data).slice(0,200))
    return data
  }
  const config={rows:3,cols:3}
  const image='data:image/png;base64,AAAA'
  const progress={moveCount:1,elapsedTime:10,puzzleState:{board:[0,1,2,3,4,5,6,8,7]},moveHistory:[]}
  const save={config,image,croppedImage:image,previewImage:image,progress}
  const {id}=await api('saves','POST',save)
  const path='saves/'+id
  await api(path,'PUT',{progress:{...progress,moveCount:2}})
  assert.equal((await api(path)).progress.moveCount,2)
  await api(path,'PATCH',{name:'Test',pinned:true})
  assert.equal((await api(path)).name,'Test')
  assert.equal((await api(path+'/title','POST')).name,'Test')
  assert.deepEqual(await api(path+'/board'),progress.puzzleState.board)
  const folder=join(base,'spielstaende',id)
  const data=async name=>JSON.parse(await readFile(join(folder,name+'.json'),'utf8'))
  assert.ok((await data('meta')).generation)
  assert.equal((await data('meta')).generation,(await data('progress')).generation)
  await writeFile(join(folder,'progress.json'),JSON.stringify({generation:'different',progress}))
  await api(path,'PUT',{progress},'',true)
  await writeFile(join(folder,'progress.json'),JSON.stringify({generation:(await data('meta')).generation,progress}))
  assert.equal((await api('saves','GET',undefined,randomUUID())).length,0)
  const win={id:randomUUID(),config,time:20,moves:3,actionMoves:3,undoCount:0,redoCount:0,hintCount:0,suggestedMoveCount:0,assistanceMode:'clean',hasDetailedProfile:true,sourceImage:image,previewImage:image}
  for(const endpoint of ['stats/completions','gallery'])await Promise.all([api(endpoint,'POST',win),api(endpoint,'POST',win)])
  assert.equal((await api('stats')).totalSolved,1)
  assert.equal((await api('gallery')).entries.length,1)
  assert.equal((await api('gallery?overview=1')).entries[0].sourceImage,null)
  const collection=await api('collections','POST',{name:'Test',imageIds:[win.id]})
  assert.ok(collection)
  const exported=await api('backup')
  await api('backup/files','POST',{preferences:{largeText:'true',apiKey:'discard'}})
  const [backup]=await api('backup/files')
  assert.equal(backup.preferences?.largeText,'true')
  assert.ok(!backup.preferences.apiKey)
  const file='backup/files/'+encodeURIComponent(backup.fileName)
  await api(path,'DELETE')
  assert.equal((await api('saves')).length,0)
  await api(file+'/import','POST')
  assert.equal((await api(path)).name,'Test')
  await api('backup','POST',exported)
  assert.equal((await api('collections')).collections.length,1)
  await api(file,'DELETE')
  const dir=join(base,'spielstaende')
  await assert.rejects(replaceDirectory(dir,async stage=>{
    await writeFile(join(stage,'__stats.json'),'{}')
    throw Error('Abbruch')
  }),/Abbruch/)
  assert.equal((await api('stats')).totalSolved,1)
  assert.equal((await api(path)).pinned,true)
  const other=randomUUID()
  const ids=[]
  for(let i=0;i<30;i++)ids.push((await api('saves','POST',save,other)).id)
  await api('saves','POST',save,other,true)
  await api('saves/'+ids[0],'PATCH',{pinned:true},other)
  await api('saves','POST',{...save,archiveId:ids[0]},other,true)
  await api('saves','POST',{...save,archiveId:ids[1]},other)
  const catalog=await api('saves','GET',undefined,other)
  assert.equal(catalog.length,30)
  assert.ok(catalog.some(row=>row.id===ids[0]&&row.pinned))
  assert.equal((await api('backup/files','GET',undefined,other)).length,1)
  assert.equal((await api('saves')).length,1)
  const stats=join(dir,'__stats.json')
  await writeFile(stats,'{')
  await api('stats/completions','POST',{...win,id:randomUUID()},'',true)
  assert.equal(await readFile(stats,'utf8'),'{')
  console.log('Lokale API mit temporärem Datenordner erfolgreich geprüft.')
} finally {
  server.close()
  await rm(base,{recursive:true,force:true})
}
