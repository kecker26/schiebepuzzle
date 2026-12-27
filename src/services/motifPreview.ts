import type { PuzzleConfig,SolvedGalleryEntry } from '../types'
import {exportFullImage,exportCroppedImage,getCropViewportSize} from './CropService'

export function previewSources(entry?:SolvedGalleryEntry, fallback?:string|null, thumbnail=false) {
  return thumbnail ? [entry?.previewImage,fallback,entry?.sourceImage] : [entry?.sourceImage,entry?.previewImage,fallback]
}

export async function playedImage(entry:SolvedGalleryEntry) {
  const img=new Image()
  img.src=entry.sourceImage!
  await img.decode()
  const transform=entry.cropTransform!
  const options={maxEdge:1200,quality:0.94,mimeType:'image/jpeg' as const}
  return entry.useFullImage ? exportFullImage(img,transform.rotationDeg,options) : exportCroppedImage(img,1,transform,getCropViewportSize(1),options)
}

export async function inspectTiles(src:string,{rows,cols}:PuzzleConfig){
  const img=new Image()
  img.src=src
  await img.decode()
  const canvas=document.createElement('canvas')
  const edge=16
  canvas.width=cols*edge
  canvas.height=rows*edge
  const ctx=canvas.getContext('2d')!
  ctx.drawImage(img,0,0,canvas.width,canvas.height)
  let soft=0, similar=0
  const tiles:Uint8ClampedArray[]=[]
  for(let i=0;i<rows*cols-1;i++){
    const data=ctx.getImageData(i%cols*edge,Math.floor(i/cols)*edge,edge,edge).data
    let gradient=0
    for(let j=0;j<data.length;j+=4){
      for (let channel=0;channel<3;channel++){
        if(j%(4*edge)) gradient+=Math.abs(data[j+channel]-data[j+channel-4])/3
        if(j>=4*edge) gradient+=Math.abs(data[j+channel]-data[j+channel-4*edge])/3
      }
    }
    if(gradient/(edge*edge*2)<5)soft++
    if(tiles.some(tile=>data.reduce((sum,c,k)=>sum+Math.abs(tile[k]-c),0)/data.length<6))similar++
    tiles.push(data)
  }
  return 'Kachelprüfung · Schätzung\n'+soft+' mit wenig Kontur · '+similar+' fast identisch.\n'+
    (similar || soft ? 'Wähle einen Ausschnitt mit mehr Details und weniger einfarbigen Flächen oder ein gröberes Raster.' : 'Die Kacheln sind voraussichtlich gut unterscheidbar.')
}
