import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Html, KeyboardControls, useKeyboardControls } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { supabase } from './lib/supabase'
import { MapPin, Menu, Search, ArrowUpRight, Move3D, Footprints, RotateCcw, MessageCircle, Building2, Package, X } from 'lucide-react'

type Location = { id?: string; location_no: number; name: string; category: string; description?: string }
type Product = { id?: string; name: string; slug: string; category: string; short_description?: string; description?: string; specifications?: Record<string, unknown> }

const fallbackLocations: Location[] = [
'POS SATPAM','AREA PARKIR SELATAN','TOILET PEKERJA','AREA PARKIR MOBIL','AREA PARKIR ARMADA','GUDANG SPAREPART','TIMBANGAN ARMADA','TITIK KUMPUL','BENGKEL TRUK','GARASI ALAT BERAT','AREA STOK PAVING','G. PRODUKSI PAVING 01','ASPHALT MIXING PLANT','BATCHING PLANT 01','G. STOK MATERIAL AMP','AREA PENCUCIAN PASIR','AREA STOK BATU BELAH','STONE CRUSHER 01','STONE CRUSHER 02','BATCHING PLANT 07','POS SATPAM & GERBANG TIMUR','AREA PARKIR MOTOR','G. BESI & CETAKAN U-DITCH','RUANG MEETING & LAB RMC','AREA STOK U-DITCH','AREA STOK PAVING','BATCHING PLANT 08','BATCHING PLANT 02','G. PRODUKSI U-DITCH','AREA PRODUKSI TIANG PANCANG 02','G. PRODUKSI PAVING & DRYCAST','BATCHING PLANT 05','BATCHING PLANT 06','G. PRODUKSI RCP','GERBANG TIMUR','STOK MATERIAL','AREA STOK TIANG PANCANG','BATCHING PLANT 01','AREA PRODUKSI TIANG PANCANG 01','KANTOR TIANG PANCANG'
].map((name,i)=>({location_no:i+1,name,category:'facility'}))

const productPhotos: Record<string,string> = {
  'tiang-pancang':'https://www.bumindosakti.com/assets/galeri/mobilisasi-hspd.jpg',
  'u-ditch':'https://www.bumindosakti.com/assets/galeri/pengiriman-uditch.jpg',
  'rcp':'https://www.bumindosakti.com/assets/galeri/Pengiriman UDitch Lokasi Driyorejo, Gresik (2).jpg',
  'paving-block':'https://www.bumindosakti.com/assets/galeri/Pembuatan jalan Kota Baru Driyorejo.jpg',
  'pagar-panel':'https://www.bumindosakti.com/assets/galeri/Pemasangan Pagar Panel Lokasi Driyorejo, Gresik.jpg',
  'sheet-pile':'https://www.bumindosakti.com/assets/galeri/Pemancangan Perumahan Citra Harmoni- Sidoarjo.jpg',
  'aspal-hotmix':'https://www.bumindosakti.com/assets/galeri/Asphalt Mixing Plant Lokasi Driyorejo Gresik.jpg',
  'ready-mix':'https://www.bumindosakti.com/assets/galeri/Stone crusher Lokasi Driyorejo, Gresik.jpg',
  'batu-pecah':'https://www.bumindosakti.com/assets/galeri/Stone crusher Lokasi Driyorejo, Gresik.jpg',
  'base-course-ctb':'https://www.bumindosakti.com/assets/galeri/Supply Base Course A. lokasi Kamal, Madura.jpg',
  'rental-alat-berat':'https://www.bumindosakti.com/assets/galeri/Wheel Loader Pembuangan Material Driyorejo Gresik.jpeg',
  'marka-jalan':'https://www.bumindosakti.com/assets/galeri/Pekerjaan Marka Jalan Jl. Kalianak.jpg',
  'cut-and-fill':'https://www.bumindosakti.com/assets/galeri/Perataan lahan di Jl Simorejo.jpg',
  'survey-pemetaan':'https://www.bumindosakti.com/assets/galeri/Pembersihan Lahan Driyorejo Gresik.jpg',
  'default':'https://www.bumindosakti.com/assets/galeri/Asphalt Mixing Plant Lokasi Driyorejo Gresik.jpg'
}

const fallbackProducts: Product[] = [
['Tiang Pancang','tiang-pancang','Beton Precast','Suplai tiang pancang dan layanan pemancangan.'],
['U-Ditch','u-ditch','Beton Precast','Saluran drainase beton pracetak.'],
['RCP','rcp','Beton Precast','Pipa beton bertulang; Flush Joint dan Bell & Spigot.'],
['Paving Block','paving-block','Beton Precast','Paving block untuk area pedestrian dan perkerasan.'],
['Pagar Panel','pagar-panel','Beton Precast','Pagar beton pracetak.'],
['Sheet Pile','sheet-pile','Beton Precast','Dinding penahan tanah dan air.'],
['Aspal Hotmix','aspal-hotmix','Material & Konstruksi','Suplai dan pekerjaan aspal hotmix.'],
['Ready Mix','ready-mix','Beton','Beton siap pakai untuk proyek konstruksi.'],
['Batu Pecah','batu-pecah','Material','Material agregat hasil stone crusher.'],
['Base Course & CTB','base-course-ctb','Material & Konstruksi','Material lapis pondasi jalan.'],
['Rental Alat Berat','rental-alat-berat','Jasa','Layanan penyewaan alat berat.'],
['Marka Jalan','marka-jalan','Jasa','Pekerjaan marka jalan.'],
['Cut and Fill','cut-and-fill','Jasa','Pekerjaan persiapan dan pembentukan lahan.'],
['Survey Pemetaan','survey-pemetaan','Jasa','Layanan survey dan pemetaan.']
].map(([name,slug,category,short_description],i)=>({name,slug,category,short_description,sort_order:i} as Product))

// Reconstructed footprint based on the user's satellite screenshot.
// Coordinates are relative to the site image; exact dimensions still need a measured site plan.
function Building({x,z,w,d,h=1.6,roof='#69747a',wall='#c9c7c1'}:{x:number;z:number;w:number;d:number;h?:number;roof?:string;wall?:string}){
  const bays=Math.max(2,Math.floor(w/1.8))
  return <group position={[x,0,z]}>
    <mesh position={[0,.12,0]} castShadow receiveShadow><boxGeometry args={[w+.18,.24,d+.18]}/><meshStandardMaterial color="#8e8a7b" flatShading/></mesh>
    <mesh position={[0,.24+h/2,0]} castShadow><boxGeometry args={[w,h,d]}/><meshStandardMaterial color={wall} flatShading/></mesh>
    <mesh position={[0,h+.34,0]} castShadow><boxGeometry args={[w+.48,.22,d+.48]}/><meshStandardMaterial color={roof} flatShading/></mesh>
    <mesh position={[0,h+.5,0]} castShadow><boxGeometry args={[w+.28,.12,d+.28]}/><meshStandardMaterial color="#87949a" flatShading/></mesh>
    {Array.from({length:bays+1},(_,i)=><mesh key={i} position={[-w/2+i*w/bays,.55+h*.15,d/2+.012]}><boxGeometry args={[.08,h*.72,.045]}/><meshStandardMaterial color="#777f80" flatShading/></mesh>)}
    {Array.from({length:Math.max(1,Math.floor(w/3))},(_,i)=><group key={'door'+i} position={[-w/2+1.05+i*(w/Math.max(1,Math.floor(w/3))),.48,d/2+.035]}>
      <mesh><boxGeometry args={[1.05,.92,.06]}/><meshStandardMaterial color="#536a70" flatShading/></mesh>
      <mesh position={[0,.51,.01]}><boxGeometry args={[1.12,.09,.08]}/><meshStandardMaterial color="#e84c91" flatShading/></mesh>
    </group>)}
    <mesh position={[0,.82,d/2+.055]}><boxGeometry args={[Math.min(2,w*.34),.18,.05]}/><meshStandardMaterial color="#f7d9e7" flatShading/></mesh>
    <mesh position={[0,h+.58,0]}><boxGeometry args={[.34,.12,d+.58]}/><meshStandardMaterial color="#e84c91" flatShading/></mesh>
  </group>
}
function YardStack({x,z,count=4}:{x:number;z:number;count?:number}){
  return <group position={[x,0,z]}>{Array.from({length:count},(_,i)=><group key={i} position={[0,.16+i*.31,0]}>
    <mesh castShadow><boxGeometry args={[1.15,.27,.72]}/><meshStandardMaterial color={i%2?'#aaa9a3':'#c9c7bd'} flatShading/></mesh>
    <mesh position={[0,.145,.37]}><boxGeometry args={[1.08,.045,.035]}/><meshStandardMaterial color="#858b89" flatShading/></mesh>
  </group>)}</group>
}
function Tree({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.52,0]}><boxGeometry args={[.28,1.05,.28]}/><meshStandardMaterial color="#80583e" flatShading/></mesh>
    <mesh position={[0,1.32,0]}><boxGeometry args={[1.12,.78,1.02]}/><meshStandardMaterial color="#4f8c4b" flatShading/></mesh>
    <mesh position={[-.28,1.58,.04]}><boxGeometry args={[.56,.52,.58]}/><meshStandardMaterial color="#68a957" flatShading/></mesh>
    <mesh position={[.3,1.48,-.04]}><boxGeometry args={[.55,.55,.58]}/><meshStandardMaterial color="#397c45" flatShading/></mesh>
    <mesh position={[0,1.88,0]}><boxGeometry args={[.44,.32,.46]}/><meshStandardMaterial color="#85bd5c" flatShading/></mesh>
  </group>
}
function PipeStorage({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>{[0,1,2].map((i)=><group key={i} position={[i*.9,0,0]} rotation={[Math.PI/2,0,0]}>
    <mesh castShadow><cylinderGeometry args={[.48,.48,1.25,16]}/><meshStandardMaterial color="#aaa9a3" roughness={.95}/></mesh>
    <mesh position={[0,-.64,0]}><cylinderGeometry args={[.34,.34,.035,16]}/><meshStandardMaterial color="#777d7d"/></mesh>
    <mesh position={[0,.64,0]}><cylinderGeometry args={[.34,.34,.035,16]}/><meshStandardMaterial color="#777d7d"/></mesh>
  </group>)}</group>
}
function YardTruck({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.55,0]} castShadow><boxGeometry args={[2.25,.72,.92]}/><meshStandardMaterial color="#d88938" roughness={.8}/></mesh>
    <mesh position={[-.68,1.05,0]}><boxGeometry args={[.82,.65,.86]}/><meshStandardMaterial color="#d9e0df" roughness={.4}/></mesh>
    <mesh position={[-.68,1.08,.445]}><boxGeometry args={[.5,.36,.025]}/><meshStandardMaterial color="#536a75" metalness={.2}/></mesh>
    {[-.72,.72].flatMap((x0)=>([-.43,.43].map((z0,i)=><mesh key={x0+'-'+i} position={[x0,.25,z0]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.23,.23,.16,12]}/><meshStandardMaterial color="#252525"/></mesh>)))}
  </group>
}
function SafetyMarkings(){
  return <group>
    {[-10,-6,-2,2,6,10].map((x,i)=><mesh key={'bay'+i} position={[x,.006,12.8]}><boxGeometry args={[.055,.012,4.1]}/><meshStandardMaterial color="#f2cf61"/></mesh>)}
    {Array.from({length:9},(_,i)=><mesh key={'lane'+i} position={[0,.008,-1.4+i*.8]}><boxGeometry args={[.12,.014,.42]}/><meshStandardMaterial color="#f1d16c"/></mesh>)}
    {Array.from({length:7},(_,i)=><mesh key={'cross'+i} position={[-10.7,.012,4.4+i*.36]}><boxGeometry args={[1.15,.018,.16]}/><meshStandardMaterial color="#e8e5d9"/></mesh>)}
    <mesh position={[0,.012,18.7]}><boxGeometry args={[25,.018,.16]}/><meshStandardMaterial color="#e7e2d4"/></mesh>
  </group>
}
function StorageSilo({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,1.35,0]} castShadow><cylinderGeometry args={[.72,.72,2.5,20]}/><meshStandardMaterial color="#aeb8b8" metalness={.35} roughness={.55}/></mesh>
    <mesh position={[0,2.7,0]}><coneGeometry args={[.78,.55,20]}/><meshStandardMaterial color="#69777a" metalness={.25} roughness={.6}/></mesh>
    <mesh position={[0,.12,0]}><cylinderGeometry args={[.78,.78,.22,20]}/><meshStandardMaterial color="#687579"/></mesh>
    <mesh position={[.74,1.3,0]}><boxGeometry args={[.08,2.15,.08]}/><meshStandardMaterial color="#59676b"/></mesh>
  </group>
}
function Conveyor({x,z,rotation=0}:{x:number;z:number;rotation?:number}){
  return <group position={[x,0,z]} rotation={[0,rotation,0]}>
    <mesh position={[0,1.05,0]} rotation={[0,0,-.18]} castShadow><boxGeometry args={[5,.22,.72]}/><meshStandardMaterial color="#41494a" metalness={.25} roughness={.75}/></mesh>
    {[-2,0,2].map((p)=><group key={p} position={[p,.5,0]}><mesh position={[0,.18,0]}><boxGeometry args={[.12,.8,.12]}/><meshStandardMaterial color="#596568"/></mesh><mesh position={[0,.6,0]}><boxGeometry args={[.55,.08,.85]}/><meshStandardMaterial color="#747e7f"/></mesh></group>)}
  </group>
}

function PerimeterFence(){
  return <group>
    {Array.from({length:16},(_,i)=><group key={'fenceN'+i} position={[-14+i*1.87,0,-19]}><mesh position={[0,.72,0]}><boxGeometry args={[.09,1.44,.09]}/><meshStandardMaterial color="#606a6a"/></mesh></group>)}
    {Array.from({length:16},(_,i)=><group key={'fenceS'+i} position={[-14+i*1.87,0,19]}>{Math.abs(-14+i*1.87)<2.8?null:<mesh position={[0,.72,0]}><boxGeometry args={[.09,1.44,.09]}/><meshStandardMaterial color="#606a6a"/></mesh>}</group>)}
    {[-17,-13,-9,-5,-1,3,7,11,15].map((z,i)=><group key={'fenceW'+i} position={[-14.5,0,z]}><mesh position={[0,.72,0]}><boxGeometry args={[.09,1.44,.09]}/><meshStandardMaterial color="#606a6a"/></mesh></group>)}
    {[-17,-13,-9,-5,-1,3,7,11,15].map((z,i)=><group key={'fenceE'+i} position={[14.5,0,z]}><mesh position={[0,.72,0]}><boxGeometry args={[.09,1.44,.09]}/><meshStandardMaterial color="#606a6a"/></mesh></group>)}
    {[.18,.72,1.26].map(y=><group key={y}>
      <mesh position={[-8.25,y,19]}><boxGeometry args={[11.5,.045,.045]}/><meshStandardMaterial color="#899393" metalness={.4}/></mesh>
      <mesh position={[8.25,y,19]}><boxGeometry args={[11.5,.045,.045]}/><meshStandardMaterial color="#899393" metalness={.4}/></mesh>
      <mesh position={[0,y,-19]}><boxGeometry args={[29,.045,.045]}/><meshStandardMaterial color="#899393" metalness={.4}/></mesh>
      <mesh position={[-14.5,y,0]}><boxGeometry args={[.045,.045,38]}/><meshStandardMaterial color="#899393" metalness={.4}/></mesh>
      <mesh position={[14.5,y,0]}><boxGeometry args={[.045,.045,38]}/><meshStandardMaterial color="#899393" metalness={.4}/></mesh>
    </group>)}
    <mesh position={[-2.1,.8,18.92]}><boxGeometry args={[.12,1.45,.12]}/><meshStandardMaterial color="#d8d5cb"/></mesh>
    <mesh position={[2.1,.8,18.92]}><boxGeometry args={[.12,1.45,.12]}/><meshStandardMaterial color="#d8d5cb"/></mesh>
  </group>
}
function WalkableMascot(){
  const ref=useRef<THREE.Group>(null)
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=128;canvas.height=48
    const ctx=canvas.getContext('2d')!
    const px=(x:number,y:number,w:number,h:number,c:string)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
    const outline='#343044',skin='#f4c4a5',hair='#292634',pink='#e63f91',lightPink='#ff91bd',white='#fff7e9',navy='#35445c',boot='#343744',gold='#f3c95c'
    for(let frame=0;frame<4;frame++){
      const ox=frame*32
      // tiny pixel-art walk cycle: alternating boots and swinging hands
      const step=[-2,0,2,0][frame]
      // Hair silhouette behind the face
      px(ox+9,11,14,14,outline);px(ox+8,14,16,12,hair);px(ox+7,17,4,15,outline);px(ox+21,17,4,15,outline)
      px(ox+9,13,14,12,hair);px(ox+8,19,3,11,hair);px(ox+21,18,3,13,hair)
      // Neck and face
      px(ox+13,22,6,4,skin);px(ox+10,14,12,12,outline);px(ox+11,15,10,10,skin)
      px(ox+10,15,2,5,hair);px(ox+20,15,2,5,hair)
      // fringe
      px(ox+10,13,12,4,hair);px(ox+12,16,3,3,hair);px(ox+17,15,3,4,hair)
      // eyes, brows, nose, smile and cheek pixels
      px(ox+12,19,2,1,outline);px(ox+18,19,2,1,outline)
      px(ox+13,20,1,2,'#fff');px(ox+19,20,1,2,'#fff')
      px(ox+15,22,2,1,'#d88d7b');px(ox+14,24,4,1,'#a84f68')
      px(ox+11,22,2,1,'#ee9298');px(ox+19,22,2,1,'#ee9298')
      // Safety helmet: brim, dome, ridge and BIS pink band
      px(ox+7,12,18,3,outline);px(ox+9,8,14,5,outline);px(ox+11,6,10,3,outline)
      px(ox+8,11,16,2,white);px(ox+10,8,12,4,white);px(ox+12,7,8,2,'#fffdf7')
      px(ox+9,12,14,1,pink);px(ox+14,10,4,1,'#f4dce7')
      // torso jacket with collar, zipper, company badge and pockets
      px(ox+9,26,14,12,outline);px(ox+10,27,12,10,pink)
      px(ox+14,26,4,2,white);px(ox+15,28,2,8,'#ffd5e5')
      px(ox+11,31,3,3,lightPink);px(ox+18,31,3,3,'#c92c78')
      px(ox+11,32,3,1,white);px(ox+18,32,3,1,white)
      px(ox+15,30,1,1,gold);px(ox+15,34,1,1,gold)
      // arms and yellow reflective cuffs, swinging per frame
      const armL=frame===1?-1:frame===3?1:0,armR=-armL
      px(ox+6,27+armL,4,8,outline);px(ox+7,28+armL,2,6,pink);px(ox+7,34+armL,2,2,gold);px(ox+7,36+armL,2,2,skin)
      px(ox+22,27+armR,4,8,outline);px(ox+23,28+armR,2,6,pink);px(ox+23,34+armR,2,2,gold);px(ox+23,36+armR,2,2,skin)
      // belt and navy work trousers
      px(ox+11,37,10,2,outline);px(ox+12,37,8,1,gold)
      px(ox+12,38,3,5,outline);px(ox+17,38,3,5,outline)
      px(ox+13,38,2,4,navy);px(ox+17,38,2,4,navy)
      // pixel boots with contrasting soles
      px(ox+10+Math.max(0,-step),42,5,4,outline);px(ox+18+Math.max(0,step),42,5,4,outline)
      px(ox+11+Math.max(0,-step),42,3,2,boot);px(ox+19+Math.max(0,step),42,3,2,boot)
      px(ox+10+Math.max(0,-step),46,6,1,gold);px(ox+18+Math.max(0,step),46,6,1,gold)
      // backpack edge and small radio aerial
      px(ox+7,28,2,8,'#596b78');px(ox+6,26,2,3,'#596b78');px(ox+8,25,1,2,gold)
    }
    const map=new THREE.CanvasTexture(canvas)
    map.magFilter=THREE.NearestFilter;map.minFilter=THREE.NearestFilter;map.colorSpace=THREE.SRGBColorSpace
    map.generateMipmaps=false;map.wrapS=THREE.ClampToEdgeWrapping;map.repeat.set(.25,1);map.offset.set(0,0)
    return map
  },[])
  const [,get]=useKeyboardControls<'forward'|'backward'|'left'|'right'>()
  useFrame((state,delta)=>{
    if(!ref.current)return
    const keys=get(),moving=keys.forward||keys.backward||keys.left||keys.right
    const speed=3.1*delta
    if(keys.forward)ref.current.position.z-=speed
    if(keys.backward)ref.current.position.z+=speed
    if(keys.left)ref.current.position.x-=speed
    if(keys.right)ref.current.position.x+=speed
    ref.current.position.x=THREE.MathUtils.clamp(ref.current.position.x,-22,22)
    ref.current.position.z=THREE.MathUtils.clamp(ref.current.position.z,-15,15)
    const frame=moving?Math.floor(state.clock.elapsedTime*9)%4:0
    texture.offset.x=frame*.25
    ref.current.position.y=moving?Math.abs(Math.sin(state.clock.elapsedTime*9))*.025:Math.sin(state.clock.elapsedTime*2)*.012
  })
  return <group ref={ref} position={[0,0,13]}>
    <mesh position={[0,.025,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.43,12]}/><meshBasicMaterial color="#263c32" transparent opacity={.28}/></mesh>
    <sprite position={[0,1.08,0]} scale={[1.55,2.35,1]}>
      <spriteMaterial map={texture} transparent alphaTest={.08} depthWrite={false} sizeAttenuation/>
    </sprite>
  </group>
}
function Gatehouse({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.65,0]} castShadow><boxGeometry args={[1.8,1.3,1.5]}/><meshStandardMaterial color="#dedbd2" roughness={.9}/></mesh>
    <mesh position={[0,1.34,0]}><boxGeometry args={[1.95,.12,1.65]}/><meshStandardMaterial color="#59666a" metalness={.25}/></mesh>
    <mesh position={[0,.82,.77]}><boxGeometry args={[.9,.48,.035]}/><meshStandardMaterial color="#526d79" roughness={.3}/></mesh>
    <mesh position={[0,.16,1.25]}><boxGeometry args={[3.8,.12,.12]}/><meshStandardMaterial color="#e84c91"/></mesh>
  </group>
}
function Weighbridge({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.12,0]} castShadow><boxGeometry args={[3.2,.24,7.2]}/><meshStandardMaterial color="#555d60" roughness={.9}/></mesh>
    <mesh position={[0,.27,0]}><boxGeometry args={[2.9,.08,6.8]}/><meshStandardMaterial color="#9a9d99" roughness={.85}/></mesh>
    {[-1.2,1.2].map(v=><mesh key={v} position={[v,.36,0]}><boxGeometry args={[.06,.06,6.5]}/><meshStandardMaterial color="#e5c65c"/></mesh>)}
  </group>
}
function BatchPlant({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,1.45,0]} castShadow><boxGeometry args={[1.15,2.4,1.05]}/><meshStandardMaterial color="#7b898b" metalness={.25} roughness={.65}/></mesh>
    <mesh position={[0,2.8,0]}><boxGeometry args={[1.65,.35,1.45]}/><meshStandardMaterial color="#d1d0c8" metalness={.2}/></mesh>
    <mesh position={[0,3.18,0]}><cylinderGeometry args={[.38,.48,.45,12]}/><meshStandardMaterial color="#687679" metalness={.3}/></mesh>
    {[-.42,.42].map(v=><mesh key={v} position={[v,.62,.35]}><boxGeometry args={[.09,1.15,.09]}/><meshStandardMaterial color="#515f63" metalness={.35}/></mesh>)}
    <mesh position={[.88,.8,0]} rotation={[0,0,-.38]}><boxGeometry args={[1.9,.14,.22]}/><meshStandardMaterial color="#424c4e" metalness={.3}/></mesh>
  </group>
}
function AggregateBay({x,z,color="#9b8c73"}:{x:number;z:number;color?:string}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.38,0]}><boxGeometry args={[2.35,.76,2.2]}/><meshStandardMaterial color="#8b8d87" roughness={1}/></mesh>
    <mesh position={[0,.82,0]}><boxGeometry args={[2.05,.1,1.9]}/><meshStandardMaterial color={color} roughness={1}/></mesh>
    <mesh position={[0,.9,0]}><sphereGeometry args={[.82,12,8]}/><meshStandardMaterial color={color} roughness={1}/></mesh>
  </group>
}
function DrainChannel({x,z,length,rotation=0}:{x:number;z:number;length:number;rotation?:number}){
  return <group position={[x,.015,z]} rotation={[0,rotation,0]}>
    <mesh><boxGeometry args={[.22,.08,length]}/><meshStandardMaterial color="#626b68" roughness={1}/></mesh>
    <mesh position={[0,.05,0]}><boxGeometry args={[.1,.025,length-.15]}/><meshStandardMaterial color="#303d3b" roughness={1}/></mesh>
  </group>
}


function Factory({locations,selected,onSelect,characterMode,showPins}:{locations:Location[];selected:number|null;onSelect:(n:number)=>void;characterMode:boolean;showPins:boolean}){
  // Coordinate system is traced from the user's 350x300 cm site-plan illustration.
  // Pixel coordinates are converted directly into the world plane; no guessed grid.
  const scale=0.035
  const point=(u:number,v:number):[number,number]=>[(u-672)*scale,(v-450)*scale]
  const facilityPixels:[number,number][]=[
    [920,816],[1002,787],[947,836],[942,773],[1005,706],[900,665],[832,728],[766,704],[730,650],[847,602],
    [580,563],[480,482],[575,466],[404,424],[502,391],[1160,604],[1018,491],[832,459],[859,389],[707,376],
    [721,318],[585,327],[472,342],[544,280],[472,216],[277,233],[278,189],[383,115],[324,72],[276,120],
    [227,131],[239,25],[164,40],[104,135],[782,326],[1095,348],[1025,287],[989,286],[954,256],[1016,227]
  ]
  const pins=useMemo(()=>locations.map((l,i)=>{const [x,z]=point(...facilityPixels[i%facilityPixels.length]);return {...l,x,z}}),[locations])
  const P=(u:number,v:number)=>{const [x,z]=point(u,v);return [x,0.035,z] as [number,number,number]}
  const siteShape=useMemo(()=>{
    const pts:[[number,number],...Array<[number,number]>]=[
      [0,74],[105,45],[245,5],[345,22],[520,108],[790,205],[930,190],[1110,185],[1210,290],[1344,515],[1344,635],[1210,705],[1080,760],[850,840],[790,855],[650,825],[0,855]
    ]
    const sh=new THREE.Shape()
    pts.forEach(([u,v],i)=>{const [x,z]=point(u,v);if(i===0)sh.moveTo(x,-z);else sh.lineTo(x,-z)})
    sh.closePath()
    return sh
  },[])
  const road=(a:[number,number],b:[number,number],width=1.05)=>{
    const [ax,az]=point(a[0],a[1]),[bx,bz]=point(b[0],b[1])
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
    return <mesh key={a.join('-')+b.join('-')} position={[(ax+bx)/2,.045,(az+bz)/2]} rotation={[0,-Math.atan2(dz,dx),0]} receiveShadow>
      <boxGeometry args={[len,.07,width]}/><meshStandardMaterial color="#777b78" roughness={1}/>
    </mesh>
  }
  const siteBuildings=[
    {id:12,u:480,v:482,w:4.5,d:4.0,h:2.4},
    {id:29,u:324,v:72,w:4.6,d:4.3,h:2.5},
    {id:30,u:276,v:120,w:4.7,d:4.0,h:2.4},
    {id:31,u:227,v:131,w:5.0,d:4.8,h:2.5},
    {id:34,u:104,v:135,w:4.4,d:4.2,h:2.3},
    {id:23,u:472,v:342,w:3.8,d:3.2,h:1.9},
    {id:24,u:544,v:280,w:3.2,d:2.6,h:1.8},
    {id:39,u:954,v:256,w:4.0,d:4.5,h:2.5},
    {id:40,u:1016,v:227,w:3.1,d:2.5,h:1.8},
    {id:6,u:900,v:665,w:3.1,d:2.5,h:1.8},
    {id:9,u:730,v:650,w:4.0,d:3.1,h:1.9},
    {id:10,u:847,v:602,w:4.2,d:3.1,h:1.9}
  ]
  const stock=(u:number,v:number,rows=3,cols=3,color="#aaa9a3")=>{
    const [x,z]=point(u,v)
    return <group position={[x,0,z]}>{Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=><YardStack key={r+"-"+c} x={c*1.0-(cols-1)*.5} z={r*.9} count={3}/>))}<mesh position={[0,.015,rows*.45]}><boxGeometry args={[cols*1.25+.7,.025,rows*1.0+.7]}/><meshStandardMaterial color={color} roughness={1}/></mesh></group>
  }
  return <>
    <color attach="background" args={['#9bc9e8']}/>
    <fog attach="fog" args={['#9bc9e8',65,115]}/>
    <ambientLight intensity={1.35}/>
    <hemisphereLight args={['#e9f5ff','#7d846d',1.05]}/>
    <directionalLight position={[18,28,14]} intensity={1.7} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.38,0]} receiveShadow><planeGeometry args={[180,180]}/><meshStandardMaterial color="#6fa65a" flatShading/></mesh>
    {/* Parcel boundary follows the irregular outline visible in the supplied plan. */}
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.2,0]} receiveShadow>
      <shapeGeometry args={[siteShape]}/><meshStandardMaterial color="#b7a88e" roughness={1} side={THREE.DoubleSide}/>
    </mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.24,0]}>
      <shapeGeometry args={[siteShape]}/><meshStandardMaterial color="#b7a88e" roughness={1} side={THREE.DoubleSide}/>
    </mesh>
    {/* Earth cut edge and perimeter fence trace the same polygon. */}
    {siteBuildings.map(b=>{const [x,z]=point(b.u,b.v);return <Building key={b.id} x={x} z={z} w={b.w} d={b.d} h={b.h} roof="#596b77"/>})}
    {/* Production and batching equipment is grouped at the same numbered positions as the plan. */}
    {[ [404,424],[707,376],[278,189],[383,115],[239,25],[164,40],[989,286] ].map(([u,v],i)=>{const [x,z]=point(u,v);return <BatchPlant key={i} x={x} z={z}/>})}
    {[ [575,466],[832,459],[859,389] ].map(([u,v],i)=>{const [x,z]=point(u,v);return <Conveyor key={i} x={x} z={z} rotation={i===0?-.18:.28}/>})}
    {[ [575,466],[832,459],[859,389] ].map(([u,v],i)=>{const [x,z]=point(u,v);return <StorageSilo key={i} x={x+1.2} z={z-1.1}/>})}
    {/* AMP material and aggregate yards: west-centre and east side, as drawn. */}
    {stock(502,391,2,4,"#8d887e")}
    {stock(1018,491,3,3,"#77736c")}
    {stock(1095,348,2,4,"#8c877d")}
    {stock(1025,287,2,4,"#a9a49a")}
    {stock(580,563,3,4,"#b9b4a8")}
    {stock(277,233,2,4,"#b9b4a8")}
    {stock(472,216,2,3,"#b9b4a8")}
    {/* Sand washing plant and conveyor line at the far-right/lower-right zone. */}
    {(()=>{const [x,z]=point(1160,604);return <group position={[x,0,z]}>
      <mesh position={[0,.45,0]}><boxGeometry args={[4.8,.9,3.2]}/><meshStandardMaterial color="#777d7b" roughness={1}/></mesh>
      <Conveyor x={0} z={-1.8} rotation={-.25}/>
      <AggregateBay x={1.4} z={1.6} color="#c1b08d"/>
      <AggregateBay x={-1.3} z={1.6} color="#a99a7e"/>
    </group>})()}
    {/* Two crushers and open stone stock area */}
    {(()=>{const [x,z]=point(832,459);return <AggregateBay x={x} z={z} color="#8b8982"/>})()}
    {(()=>{const [x,z]=point(859,389);return <AggregateBay x={x} z={z} color="#77736c"/>})()}
    {/* Support facilities, weighing and parking remain concentrated by the southern entrance. */}
    {(()=>{const [x,z]=point(920,816);return <Gatehouse x={x} z={z}/>})()}
    {(()=>{const [x,z]=point(832,728);return <Weighbridge x={x} z={z}/>})()}
    {(()=>{const [x,z]=point(1005,706);return <group position={[x,0,z]}>
      <mesh position={[0,.02,0]}><boxGeometry args={[7,.06,4.6]}/><meshStandardMaterial color="#777b78" roughness={1}/></mesh>
      {Array.from({length:6},(_,i)=><mesh key={i} position={[-2.8+i*1.12,.07,0]}><boxGeometry args={[.045,.02,4.2]}/><meshStandardMaterial color="#f0e7c9"/></mesh>)}
    </group>})()}
    {(()=>{const [x,z]=point(942,773);return <group position={[x,0,z]}>
      <mesh position={[0,.02,0]}><boxGeometry args={[5.8,.06,3.4]}/><meshStandardMaterial color="#777b78"/></mesh>
      {Array.from({length:5},(_,i)=><mesh key={i} position={[-2.3+i*1.15,.07,0]}><boxGeometry args={[.045,.02,3.1]}/><meshStandardMaterial color="#eee7d6"/></mesh>)}
    </group>})()}
    {/* Numbered circulation paths are traced between the gate, production court and material yards. */}
    {road([920,816],[832,728],1.25)}
    {road([832,728],[766,704],1.25)}
    {road([766,704],[730,650],1.15)}
    {road([730,650],[580,563],1.15)}
    {road([580,563],[575,466],1.15)}
    {road([575,466],[502,391],1.1)}
    {road([502,391],[544,280],1.0)}
    {road([544,280],[472,216],1.0)}
    {road([766,704],[847,602],1.1)}
    {road([847,602],[1018,491],1.1)}
    {road([1018,491],[1095,348],1.1)}
    {road([1095,348],[782,326],1.0)}
    {/* East gate and guard post on the right-hand boundary. */}
    {(()=>{const [x,z]=point(721,318);return <Gatehouse x={x} z={z}/>})()}
    {(()=>{const [x,z]=point(782,326);return <Gatehouse x={x} z={z}/>})()}
    {/* Fence segments placed around the parcel; open at the south entrance and east gate. */}
    {(()=>{const edges:[[number,number],[number,number]][]=[
      [[0,74],[245,5]],[[245,5],[345,22]],[[345,22],[790,205]],[[790,205],[1110,185]],[[1110,185],[1344,515]],[[1344,515],[1344,635]],[[1344,635],[1080,760]],[[1080,760],[850,840]],[[650,825],[0,855]],[[0,855],[0,74]]
    ];return edges.map(([a,b],i)=>road(a,b,.16))})()}
    {/* Landscape trees outside the work surface only. */}
    {[[48,300],[65,520],[190,600],[350,800],[1250,480],[1280,700],[1120,120]].map(([u,v],i)=>{const [x,z]=point(u,v);return <Tree key={i} x={x} z={z}/>})}
    {showPins&&pins.map(p=><group key={p.location_no} position={[p.x,.12,p.z]}>
      <mesh><cylinderGeometry args={[.18,.18,.08,16]}/><meshStandardMaterial color="#e72d91"/></mesh>
      <Html position={[0,1.1,0]} center distanceFactor={24} style={{pointerEvents:'auto'}}>
        <button className={selected===p.location_no?'pin pin-active':'pin'} onClick={e=>{e.stopPropagation();onSelect(p.location_no)}} title={p.name}>{p.location_no}</button>
      </Html>
    </group>)}
    {characterMode&&<WalkableMascot/>}
    <OrbitControls makeDefault enableRotate={false} minDistance={18} maxDistance={62} maxPolarAngle={Math.PI/2.02} target={[0,0,0]}/>
  </>
}


export default function App(){
  const [locations,setLocations]=useState<Location[]>(fallbackLocations)
  const [selected,setSelected]=useState<number|null>(null)
  const [mode,setMode]=useState<'camera'|'character'>('camera')
  const [directoryOpen,setDirectoryOpen]=useState(false)
  const [showPins,setShowPins]=useState(false)
  const [query,setQuery]=useState('')
  useEffect(()=>{let alive=true;(async()=>{
    if(supabase){const {data}=await supabase.from('factory_locations').select('*').eq('is_active',true).order('location_no');if(alive&&data?.length)setLocations(data)}
  })();return()=>{alive=false}},[])
  const active=locations.find(x=>x.location_no===selected)
  const filtered=locations.filter(l=>(l.name+' '+l.location_no).toLowerCase().includes(query.toLowerCase()))
  return <main className="world-only">
    <KeyboardControls map={[{name:'forward',keys:['ArrowUp','w','W']},{name:'backward',keys:['ArrowDown','s','S']},{name:'left',keys:['ArrowLeft','a','A']},{name:'right',keys:['ArrowRight','d','D']}]}>
      <Canvas shadows dpr={0.72} gl={{antialias:false,powerPreference:'high-performance'}} camera={{position:[27,34,27],fov:34}}><Factory locations={locations} selected={selected} onSelect={setSelected} characterMode={mode==='character'} showPins={showPins}/></Canvas>
    </KeyboardControls>
    <div className="world-hud">
      <div className="world-brand"><span>BIS</span> BUMINDO WORLD <small>VIRTUAL FACTORY</small></div>
      <div className="world-actions">
        <button onClick={()=>setMode('camera')} className={mode==='camera'?'active':''}><Move3D size={15}/> KAMERA</button>
        <button onClick={()=>setMode('character')} className={mode==='character'?'active':''}><Footprints size={15}/> JALAN</button>
        <button onClick={()=>{setDirectoryOpen(!directoryOpen);setShowPins(!showPins)}} className={directoryOpen?'active':''}><MapPin size={15}/> LOKASI</button>
      </div>
      <div className="world-hint">{mode==='character'?'W A S D / PANAH UNTUK BERJALAN':'GESER UNTUK MEMUTAR · SCROLL UNTUK ZOOM'}</div>
    </div>
    {active&&<div className="world-selected"><button onClick={()=>setSelected(null)} aria-label="Tutup">×</button><small>LOKASI DIPILIH · {String(active.location_no).padStart(2,'0')}</small><b>{active.name}</b></div>}
    {directoryOpen&&<aside className="world-directory"><div className="directory-heading"><b>AREA PABRIK</b><button onClick={()=>setDirectoryOpen(false)}>×</button></div><label><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Cari area..."/></label><div className="directory-items">{filtered.map(l=><button key={l.location_no} className={selected===l.location_no?'chosen':''} onClick={()=>{setSelected(l.location_no);setShowPins(true)}}><span>{String(l.location_no).padStart(2,'0')}</span>{l.name}<ArrowUpRight size={13}/></button>)}</div></aside>}
  </main>
}
