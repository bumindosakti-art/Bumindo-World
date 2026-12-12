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
function Building({x,z,w,d,h=1.6,roof='#a84f82',wall='#e9c5d5'}:{x:number;z:number;w:number;d:number;h?:number;roof?:string;wall?:string}){
  const bays=Math.max(2,Math.floor(w/1.8))
  const wallMap=useMemo(()=>{
    const c=document.createElement('canvas');c.width=32;c.height=32
    const g=c.getContext('2d')!
    g.fillStyle=wall;g.fillRect(0,0,32,32)
    const shades=['#ffffff18','#00000012','#ffffff24','#0000000c']
    for(let y=0;y<32;y+=4)for(let x=0;x<32;x+=4){g.fillStyle=shades[(x/4+y/4)%shades.length];g.fillRect(x,y,4,4)}
    for(let y=7;y<32;y+=8){g.fillStyle='#ffffff20';g.fillRect(0,y,32,1)}
    const t=new THREE.CanvasTexture(c);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;return t
  },[wall])
  const roofMap=useMemo(()=>{
    const c=document.createElement('canvas');c.width=32;c.height=32
    const g=c.getContext('2d')!
    g.fillStyle=roof;g.fillRect(0,0,32,32)
    for(let y=0;y<32;y+=4){g.fillStyle=y%8===0?'#ffffff28':'#00000016';g.fillRect(0,y,32,2)}
    for(let x=0;x<32;x+=8){g.fillStyle='#00000018';g.fillRect(x,0,1,32)}
    const t=new THREE.CanvasTexture(c);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;return t
  },[roof])
  const gableShape=useMemo(()=>{
    const sh=new THREE.Shape();sh.moveTo(-w/2,0);sh.lineTo(w/2,0);sh.lineTo(0,.82);sh.closePath();return sh
  },[w])
  return <group position={[x,0,z]}>
    {/* Concrete plinth and loading apron */}
    <mesh position={[0,.12,0]} castShadow receiveShadow><boxGeometry args={[w+.65,.24,d+.65]}/><meshStandardMaterial color="#8f9288" flatShading/></mesh>
    <mesh position={[0,.255,0]}><boxGeometry args={[w+.42,.035,d+.42]}/><meshStandardMaterial color="#c4bba6" flatShading/></mesh>
    <mesh position={[0,.28+h/2,0]} castShadow receiveShadow><boxGeometry args={[w,h,d]}/><meshStandardMaterial map={wallMap} color={wall} flatShading roughness={1}/></mesh>
    {/* Gable ends and pitched corrugated roof */}
    <mesh position={[0,h+.28,d/2+.012]}><shapeGeometry args={[gableShape]}/><meshStandardMaterial map={wallMap} color={wall} flatShading side={THREE.DoubleSide}/></mesh>
    <mesh position={[0,h+.28,-d/2-.012]} rotation={[0,Math.PI,0]}><shapeGeometry args={[gableShape]}/><meshStandardMaterial map={wallMap} color={wall} flatShading side={THREE.DoubleSide}/></mesh>
    <mesh position={[0,h+.68,-d/4]} rotation={[-.34,0,0]} castShadow><boxGeometry args={[w+.9,.2,d*.62]}/><meshStandardMaterial map={roofMap} color={roof} flatShading/></mesh>
    <mesh position={[0,h+.68,d/4]} rotation={[.34,0,0]} castShadow><boxGeometry args={[w+.9,.2,d*.62]}/><meshStandardMaterial map={roofMap} color={roof} flatShading/></mesh>
    <mesh position={[0,h+1.02,0]}><boxGeometry args={[w+.98,.16,.22]}/><meshStandardMaterial color="#5b5148" flatShading/></mesh>
    {/* Roof edge fascia, rafters and ventilation */}
    {[-w/2-.38,w/2+.38].map((xx,i)=><mesh key={'fascia'+i} position={[xx,h+.48,0]}><boxGeometry args={[.12,.22,d+.75]}/><meshStandardMaterial color="#5b5148" flatShading/></mesh>)}
    {Array.from({length:Math.max(3,Math.floor(w/1.15))},(_,i)=><mesh key={'rib'+i} position={[-w/2+i*w/Math.max(2,Math.floor(w/1.15)-1),h+.76,0]}><boxGeometry args={[.045,.035,d*.86]}/><meshStandardMaterial color="#f0a6c5" flatShading/></mesh>)}
    <mesh position={[0,h+.91,0]}><boxGeometry args={[.38,.24,.38]}/><meshStandardMaterial color="#d6d6c8" flatShading/></mesh>
    <mesh position={[0,h+1.06,0]}><boxGeometry args={[.48,.08,.48]}/><meshStandardMaterial color="#596a70" flatShading/></mesh>
    {/* Structural columns and clerestory windows */}
    {Array.from({length:bays+1},(_,i)=><group key={'bay'+i} position={[-w/2+i*w/bays,0,0]}>
      <mesh position={[0,.28+h/2,d/2+.035]}><boxGeometry args={[.13,h,.12]}/><meshStandardMaterial color="#f5dfd0" flatShading/></mesh>
      <mesh position={[0,h*.72,d/2+.105]}><boxGeometry args={[Math.max(.42,w/bays*.58),.34,.045]}/><meshStandardMaterial color="#8bb6b8" flatShading/></mesh>
      <mesh position={[0,h*.72,d/2+.14]}><boxGeometry args={[.045,.4,.035]}/><meshStandardMaterial color="#f4e9d7" flatShading/></mesh>
    </group>)}
    {/* Large industrial roller doors */}
    {Array.from({length:Math.max(1,Math.floor(w/3))},(_,i)=><group key={'door'+i} position={[-w/2+1.05+i*(w/Math.max(1,Math.floor(w/3))),.28,d/2+.09]}>
      <mesh position={[0,.62,0]}><boxGeometry args={[1.28,1.18,.09]}/><meshStandardMaterial color="#514f50" flatShading/></mesh>
      <mesh position={[0,.62,.055]}><boxGeometry args={[1.12,1.04,.035]}/><meshStandardMaterial color="#7c9da0" flatShading/></mesh>
      {Array.from({length:5},(_,j)=><mesh key={j} position={[0,.18+j*.22,.08]}><boxGeometry args={[1.1,.035,.025]}/><meshStandardMaterial color="#e9c5d5" flatShading/></mesh>)}
      <mesh position={[0,1.23,.08]}><boxGeometry args={[1.36,.09,.12]}/><meshStandardMaterial color="#e84c91" flatShading/></mesh>
    </group>)}
    {/* Wall lamps, signboard and safety stripes */}
    <mesh position={[0,h*.42,d/2+.11]}><boxGeometry args={[Math.min(1.9,w*.4),.27,.08]}/><meshStandardMaterial color="#fff4d6" flatShading/></mesh>
    <mesh position={[0,h*.42,d/2+.16]}><boxGeometry args={[Math.min(1.65,w*.34),.08,.025]}/><meshStandardMaterial color="#e84c91" flatShading/></mesh>
    {[-w/2+.22,w/2-.22].map((xx,i)=><group key={'lamp'+i} position={[xx,h*.76,d/2+.1]}>
      <mesh><boxGeometry args={[.22,.12,.13]}/><meshStandardMaterial color="#5b5148" flatShading/></mesh>
      <mesh position={[0,-.09,.02]}><boxGeometry args={[.17,.07,.12]}/><meshStandardMaterial color="#f6d77b" emissive="#f6d77b" emissiveIntensity={.15}/></mesh>
    </group>)}
    {[-w/2+.16,w/2-.16].map((xx,i)=><mesh key={'corner'+i} position={[xx,.32+h*.36,d/2+.09]}><boxGeometry args={[.12,h*.72,.12]}/><meshStandardMaterial color="#f1d4df" flatShading/></mesh>)}
    <mesh position={[0,.32,d/2+.105]}><boxGeometry args={[w*.72,.12,.12]}/><meshStandardMaterial color="#e84c91" flatShading/></mesh>
  </group>
}
function YardStack({x,z,count=4}:{x:number;z:number;count?:number}){
  return <group position={[x,0,z]}>{Array.from({length:count},(_,i)=><group key={i} position={[0,.16+i*.31,0]}>
    <mesh castShadow><boxGeometry args={[1.15,.27,.72]}/><meshStandardMaterial color={i%2?'#aaa9a3':'#d3d0c5'} flatShading/></mesh>
    <mesh position={[0,.145,.37]}><boxGeometry args={[1.08,.045,.035]}/><meshStandardMaterial color="#777e7d" flatShading/></mesh>
    <mesh position={[-.48,.145,-.12]}><boxGeometry args={[.06,.06,.36]}/><meshStandardMaterial color="#e5e0d2" flatShading/></mesh>
  </group>)}</group>
}
function Tree({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.52,0]} castShadow><cylinderGeometry args={[.19,.28,1.04,7]}/><meshStandardMaterial color="#805438" flatShading/></mesh>
    <mesh position={[0,.16,0]}><cylinderGeometry args={[.36,.36,.12,7]}/><meshStandardMaterial color="#9a7650" flatShading/></mesh>
    <mesh position={[0,1.22,0]} castShadow><icosahedronGeometry args={[.88,0]}/><meshStandardMaterial color="#397b45" flatShading/></mesh>
    <mesh position={[-.38,1.55,.08]} castShadow><icosahedronGeometry args={[.62,0]}/><meshStandardMaterial color="#559b4e" flatShading/></mesh>
    <mesh position={[.42,1.58,-.08]} castShadow><icosahedronGeometry args={[.64,0]}/><meshStandardMaterial color="#6caf55" flatShading/></mesh>
    <mesh position={[0,1.92,0]} castShadow><icosahedronGeometry args={[.46,0]}/><meshStandardMaterial color="#8bc76a" flatShading/></mesh>
    <mesh position={[-.48,1.08,.47]}><icosahedronGeometry args={[.25,0]}/><meshStandardMaterial color="#83bd5e" flatShading/></mesh>
    <mesh position={[.38,1.18,.48]}><icosahedronGeometry args={[.22,0]}/><meshStandardMaterial color="#478b4a" flatShading/></mesh>
    <mesh position={[.08,1.62,.48]}><icosahedronGeometry args={[.16,0]}/><meshStandardMaterial color="#a6c96c" flatShading/></mesh>
  </group>
}
function PipeStorage({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>{[0,1,2].map((i)=><group key={i} position={[i*.9,0,0]}>
    <mesh position={[0,.52,0]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.48,.48,1.25,8]}/><meshStandardMaterial color="#b7b7ad" flatShading/></mesh>
    <mesh position={[0,.52,.64]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.35,.35,.045,8]}/><meshStandardMaterial color="#777f7e" flatShading/></mesh>
    <mesh position={[0,.52,-.64]} rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.35,.35,.045,8]}/><meshStandardMaterial color="#777f7e" flatShading/></mesh>
    <mesh position={[0,.08,0]}><boxGeometry args={[.78,.16,1.35]}/><meshStandardMaterial color="#7d6555" flatShading/></mesh>
  </group>)}</group>
}
function YardTruck({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[.15,.55,0]} castShadow><boxGeometry args={[2.35,.68,1.02]}/><meshStandardMaterial color="#d98a39" flatShading/></mesh>
    <mesh position={[.48,.94,0]}><boxGeometry args={[1.35,.18,1.02]}/><meshStandardMaterial color="#f2b95d" flatShading/></mesh>
    <mesh position={[-.68,1.02,0]}><boxGeometry args={[.86,.78,.96]}/><meshStandardMaterial color="#e7ddd0" flatShading/></mesh>
    <mesh position={[-.68,1.07,.49]}><boxGeometry args={[.58,.42,.035]}/><meshStandardMaterial color="#577d91" flatShading/></mesh>
    <mesh position={[-.68,.62,.51]}><boxGeometry args={[.62,.08,.04]}/><meshStandardMaterial color="#f6d16b"/></mesh>
    {[-.72,.72].flatMap((xx)=>([-.49,.49].map((zz,i)=><group key={xx+'-'+i} position={[xx,.25,zz]} rotation={[Math.PI/2,0,0]}>
      <mesh><cylinderGeometry args={[.27,.27,.18,8]}/><meshStandardMaterial color="#252a30" flatShading/></mesh>
      <mesh position={[0,0,.1]}><cylinderGeometry args={[.12,.12,.025,8]}/><meshStandardMaterial color="#aeb6b4" flatShading/></mesh>
    </group>)))}
    <mesh position={[.85,.98,0]}><boxGeometry args={[.12,.55,.9]}/><meshStandardMaterial color="#b86a2d" flatShading/></mesh>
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
    <mesh position={[0,1.32,0]} castShadow><cylinderGeometry args={[.72,.72,2.35,8]}/><meshStandardMaterial color="#c4c8bd" flatShading/></mesh>
    <mesh position={[0,2.56,0]}><coneGeometry args={[.82,.58,8]}/><meshStandardMaterial color="#73818a" flatShading/></mesh>
    <mesh position={[0,.14,0]}><cylinderGeometry args={[.8,.8,.24,8]}/><meshStandardMaterial color="#65757b" flatShading/></mesh>
    <mesh position={[.74,1.25,0]}><boxGeometry args={[.12,2.05,.12]}/><meshStandardMaterial color="#596a70" flatShading/></mesh>
    <mesh position={[0,2.75,0]}><boxGeometry args={[.3,.16,.3]}/><meshStandardMaterial color="#e5e0d1" flatShading/></mesh>
    {[-.35,.35].map(v=><mesh key={v} position={[v,1.2,.69]}><boxGeometry args={[.08,1.85,.05]}/><meshStandardMaterial color="#87979a" flatShading/></mesh>)}
  </group>
}
function Conveyor({x,z,rotation=0}:{x:number;z:number;rotation?:number}){
  return <group position={[x,0,z]} rotation={[0,rotation,0]}>
    <mesh position={[0,1.05,0]} rotation={[0,0,-.18]} castShadow><boxGeometry args={[5,.24,.78]}/><meshStandardMaterial color="#37464b" flatShading/></mesh>
    <mesh position={[0,1.19,0]} rotation={[0,0,-.18]}><boxGeometry args={[4.7,.08,.58]}/><meshStandardMaterial color="#252f33" flatShading/></mesh>
    {Array.from({length:9},(_,i)=><mesh key={i} position={[-2.2+i*.55,1.23,0]} rotation={[0,0,-.18]}><boxGeometry args={[.1,.035,.62]}/><meshStandardMaterial color="#d5b44c" flatShading/></mesh>)}
    {[-2,0,2].map((p)=><group key={p} position={[p,.5,0]}><mesh position={[0,.18,0]}><boxGeometry args={[.16,.8,.16]}/><meshStandardMaterial color="#68787a" flatShading/></mesh><mesh position={[0,.6,0]}><boxGeometry args={[.62,.1,.92]}/><meshStandardMaterial color="#9aa4a0" flatShading/></mesh></group>)}
  </group>
}
function PerimeterFence(){
  return <group>
    {Array.from({length:16},(_,i)=><group key={'fenceN'+i} position={[-14+i*1.87,0,-19]}><mesh position={[0,.72,0]}><boxGeometry args={[.14,1.44,.14]}/><meshStandardMaterial color="#756e69" flatShading/></mesh></group>)}
    {Array.from({length:16},(_,i)=><group key={'fenceS'+i} position={[-14+i*1.87,0,19]}>{Math.abs(-14+i*1.87)<2.8?null:<mesh position={[0,.72,0]}><boxGeometry args={[.14,1.44,.14]}/><meshStandardMaterial color="#756e69" flatShading/></mesh>}</group>)}
    {[-17,-13,-9,-5,-1,3,7,11,15].map((z,i)=><group key={'fenceW'+i} position={[-14.5,0,z]}><mesh position={[0,.72,0]}><boxGeometry args={[.14,1.44,.14]}/><meshStandardMaterial color="#756e69" flatShading/></mesh></group>)}
    {[-17,-13,-9,-5,-1,3,7,11,15].map((z,i)=><group key={'fenceE'+i} position={[14.5,0,z]}><mesh position={[0,.72,0]}><boxGeometry args={[.14,1.44,.14]}/><meshStandardMaterial color="#756e69" flatShading/></mesh></group>)}
    {[.24,.76,1.28].map(y=><group key={y}>
      <mesh position={[-8.25,y,19]}><boxGeometry args={[11.5,.1,.1]}/><meshStandardMaterial color="#b5aaa0" flatShading/></mesh>
      <mesh position={[8.25,y,19]}><boxGeometry args={[11.5,.1,.1]}/><meshStandardMaterial color="#b5aaa0" flatShading/></mesh>
      <mesh position={[0,y,-19]}><boxGeometry args={[29,.1,.1]}/><meshStandardMaterial color="#b5aaa0" flatShading/></mesh>
      <mesh position={[-14.5,y,0]}><boxGeometry args={[.1,.1,38]}/><meshStandardMaterial color="#b5aaa0" flatShading/></mesh>
      <mesh position={[14.5,y,0]}><boxGeometry args={[.1,.1,38]}/><meshStandardMaterial color="#b5aaa0" flatShading/></mesh>
    </group>)}
  </group>
}
function WalkableMascot(){
  const ref=useRef<THREE.Group>(null)
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas');canvas.width=192;canvas.height=64
    const c=canvas.getContext('2d')!
    const p=(x:number,y:number,w:number,h:number,col:string)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
    const C={o:'#493b43',shadow:'#302c3c',skin:'#f5c9a5',skinShade:'#d99579',hair:'#49313a',hairHi:'#704451',pink:'#dc4b91',pinkHi:'#f47caf',pinkShade:'#a93270',white:'#fff3dc',navy:'#40516b',navyHi:'#667c96',boot:'#343746',sole:'#e9bd58',gold:'#f4cf68'}
    for(let f=0;f<4;f++){
      const ox=f*48,step=[-2,0,2,0][f],arm=[1,0,-1,0][f]
      // rear hair and side locks
      p(ox+15,13,19,18,C.o);p(ox+17,13,15,17,C.hair);p(ox+13,19,5,17,C.o);p(ox+31,19,5,17,C.o)
      p(ox+14,21,4,13,C.hair);p(ox+32,20,4,14,C.hair);p(ox+17,12,5,4,C.hairHi);p(ox+25,11,6,4,C.hairHi)
      // face, ears, cheeks
      p(ox+17,17,15,16,C.o);p(ox+18,18,13,13,C.skin);p(ox+15,22,3,5,C.skinShade);p(ox+32,22,3,5,C.skinShade)
      p(ox+20,25,2,3,C.shadow);p(ox+28,25,2,3,C.shadow);p(ox+21,25,1,1,C.white);p(ox+29,25,1,1,C.white)
      p(ox+21,30,2,1,C.skinShade);p(ox+24,31,4,1,'#a95b65');p(ox+18,29,3,1,'#ed9c9b');p(ox+30,29,3,1,'#ed9c9b')
      // layered fringe
      p(ox+16,15,17,5,C.o);p(ox+18,14,13,5,C.hair);p(ox+18,18,5,4,C.hair);p(ox+26,17,5,4,C.hairHi)
      // white work helmet with pixel shading, brim and pink BIS stripe
      p(ox+12,12,24,5,C.o);p(ox+15,8,18,5,C.o);p(ox+19,6,10,3,C.o)
      p(ox+14,12,20,3,C.white);p(ox+17,9,14,4,'#fff9eb');p(ox+20,7,8,2,'#fffdf7')
      p(ox+15,14,18,1,C.pink);p(ox+21,10,7,1,'#d9d3ca')
      // neck and pink company jacket
      p(ox+22,32,7,4,C.skinShade);p(ox+15,35,19,16,C.o);p(ox+17,36,15,13,C.pink)
      p(ox+18,37,5,8,C.pinkHi);p(ox+25,37,5,8,C.pinkShade);p(ox+23,36,3,3,C.white)
      p(ox+24,39,1,8,'#ffe0ed');p(ox+18,43,4,3,'#f7a4c8');p(ox+28,43,3,3,'#b93478')
      // reflective belt and navy work trousers
      p(ox+18,49,13,3,C.gold);p(ox+23,49,3,2,C.o)
      // arms with sleeves, cuffs and hands animate opposite each other
      p(ox+11,37+arm,6,11,C.o);p(ox+12,38+arm,4,8,C.pink);p(ox+12,45+arm,4,2,C.gold);p(ox+13,47+arm,3,3,C.skin)
      p(ox+33,37-arm,6,11,C.o);p(ox+34,38-arm,4,8,C.pink);p(ox+34,45-arm,4,2,C.gold);p(ox+34,47-arm,3,3,C.skin)
      p(ox+18,51,6,8,C.o);p(ox+26,51,6,8,C.o);p(ox+19,52+Math.max(0,-step),4,6,C.navy);p(ox+27,52+Math.max(0,step),4,6,C.navyHi)
      // safety boots and soles
      p(ox+17+Math.max(0,-step),57,8,5,C.o);p(ox+27+Math.max(0,step),57,8,5,C.o)
      p(ox+18+Math.max(0,-step),58,6,3,C.boot);p(ox+28+Math.max(0,step),58,6,3,C.boot)
      p(ox+17+Math.max(0,-step),62,8,1,C.sole);p(ox+27+Math.max(0,step),62,8,1,C.sole)
      // small radio and backpack strap
      p(ox+14,36,3,12,'#667b83');p(ox+13,34,3,4,C.gold);p(ox+31,38,3,5,'#5b6674')
    }
    const t=new THREE.CanvasTexture(canvas);t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.wrapS=THREE.ClampToEdgeWrapping;t.repeat.set(.25,1);return t
  },[])
  const [,get]=useKeyboardControls<'forward'|'backward'|'left'|'right'>()
  useFrame((state,delta)=>{
    if(!ref.current)return
    const k=get(),moving=k.forward||k.backward||k.left||k.right
    const v=3.1*delta
    if(k.forward)ref.current.position.z-=v;if(k.backward)ref.current.position.z+=v
    if(k.left)ref.current.position.x-=v;if(k.right)ref.current.position.x+=v
    ref.current.position.x=THREE.MathUtils.clamp(ref.current.position.x,-22,22)
    ref.current.position.z=THREE.MathUtils.clamp(ref.current.position.z,-15,15)
    texture.offset.x=(moving?Math.floor(state.clock.elapsedTime*8)%4:0)*.25
    ref.current.position.y=moving?Math.abs(Math.sin(state.clock.elapsedTime*8))*.025:0
  })
  return <group ref={ref} position={[0,0,13]}>
    <mesh position={[0,.02,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[.42,12]}/><meshBasicMaterial color="#283a31" transparent opacity={.28}/></mesh>
    <sprite position={[0,1.22,0]} scale={[2.0,2.65,1]}><spriteMaterial map={texture} transparent alphaTest={.05} depthWrite={false} sizeAttenuation/></sprite>
  </group>
}
function Gatehouse({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.65,0]} castShadow><boxGeometry args={[1.8,1.3,1.5]}/><meshStandardMaterial color="#f0d8df" flatShading/></mesh>
    <mesh position={[0,1.34,0]}><boxGeometry args={[2.05,.18,1.75]}/><meshStandardMaterial color="#a74779" flatShading/></mesh>
    <mesh position={[0,.84,.77]}><boxGeometry args={[.92,.52,.04]}/><meshStandardMaterial color="#4c7183" flatShading/></mesh>
    <mesh position={[0,.18,1.25]}><boxGeometry args={[3.8,.14,.16]}/><meshStandardMaterial color="#e84c91" flatShading/></mesh>
    <mesh position={[0,1.53,0]}><boxGeometry args={[.55,.16,.55]}/><meshStandardMaterial color="#fff1f5" flatShading/></mesh>
    <mesh position={[.72,.42,.79]}><boxGeometry args={[.12,.25,.04]}/><meshStandardMaterial color="#f4d078"/></mesh>
  </group>
}
function Weighbridge({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.12,0]} castShadow><boxGeometry args={[3.2,.24,7.2]}/><meshStandardMaterial color="#596568" flatShading/></mesh>
    <mesh position={[0,.27,0]}><boxGeometry args={[2.9,.08,6.8]}/><meshStandardMaterial color="#aeb4ac" flatShading/></mesh>
    {[-1.2,1.2].map(v=><mesh key={v} position={[v,.36,0]}><boxGeometry args={[.09,.06,6.5]}/><meshStandardMaterial color="#e8c65b" flatShading/></mesh>)}
    {[-2.7,2.7].map(v=><mesh key={v} position={[0,.37,v]}><boxGeometry args={[3,.08,.12]}/><meshStandardMaterial color="#e8c65b" flatShading/></mesh>)}
  </group>
}
function BatchPlant({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    {/* steel frame and mixer tower */}
    <mesh position={[0,.08,0]}><boxGeometry args={[3.1,.16,2.5]}/><meshStandardMaterial color="#777b75" flatShading/></mesh>
    <mesh position={[0,1.38,0]} castShadow><boxGeometry args={[1.25,2.15,1.15]}/><meshStandardMaterial color="#b8c2b7" flatShading/></mesh>
    <mesh position={[0,2.52,0]}><boxGeometry args={[1.8,.32,1.6]}/><meshStandardMaterial color="#e5d9c3" flatShading/></mesh>
    <mesh position={[0,2.82,0]}><cylinderGeometry args={[.42,.5,.36,8]}/><meshStandardMaterial color="#788b8b" flatShading/></mesh>
    <mesh position={[0,3.08,0]}><coneGeometry args={[.46,.28,8]}/><meshStandardMaterial color="#e5e1d7" flatShading/></mesh>
    {[-.48,.48].map(v=><mesh key={v} position={[v,.62,.4]}><boxGeometry args={[.12,1.15,.12]}/><meshStandardMaterial color="#586a70" flatShading/></mesh>)}
    {[-1.22,1.22].flatMap(xx=>[-.92,.92].map(zz=><mesh key={xx+':'+zz} position={[xx,1.15,zz]}><boxGeometry args={[.13,2.15,.13]}/><meshStandardMaterial color="#4c6266" flatShading/></mesh>))}
    {[.3,1.25,2.2].map(y=><mesh key={y} position={[0,y,-.62]}><boxGeometry args={[2.55,.09,.1]}/><meshStandardMaterial color="#e84c91" flatShading/></mesh>)}
    <mesh position={[.88,.8,0]} rotation={[0,0,-.38]}><boxGeometry args={[1.9,.18,.28]}/><meshStandardMaterial color="#39484c" flatShading/></mesh>
    <mesh position={[.88,.92,0]} rotation={[0,0,-.38]}><boxGeometry args={[1.72,.06,.2]}/><meshStandardMaterial color="#e9bd4d" flatShading/></mesh>
    <mesh position={[-.9,2.1,.72]}><boxGeometry args={[.62,.42,.08]}/><meshStandardMaterial color="#e84c91" flatShading/></mesh>
    <mesh position={[-.9,2.1,.77]}><boxGeometry args={[.42,.12,.025]}/><meshStandardMaterial color="#fff4d6" flatShading/></mesh>
    <mesh position={[0,3.32,0]}><boxGeometry args={[.18,.3,.18]}/><meshStandardMaterial color="#5a6869" flatShading/></mesh>
  </group>
}
function AggregateBay({x,z,color="#9b8c73"}:{x:number;z:number;color?:string}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.38,0]}><boxGeometry args={[2.45,.76,2.25]}/><meshStandardMaterial color="#858b83" flatShading/></mesh>
    <mesh position={[0,.82,0]}><boxGeometry args={[2.15,.12,1.95]}/><meshStandardMaterial color={color} flatShading/></mesh>
    <mesh position={[0,1.02,0]}><boxGeometry args={[1.72,.32,1.5]}/><meshStandardMaterial color={color} flatShading/></mesh>
    <mesh position={[-.22,1.24,-.12]}><boxGeometry args={[1.15,.2,1.05]}/><meshStandardMaterial color={color} flatShading/></mesh>
    <mesh position={[.34,1.36,.12]}><boxGeometry args={[.62,.16,.62]}/><meshStandardMaterial color={color} flatShading/></mesh>
    {[-1.08,1.08].map(v=><mesh key={v} position={[v,.42,0]}><boxGeometry args={[.12,.84,2.2]}/><meshStandardMaterial color="#777d77" flatShading/></mesh>)}
  </group>
}
function DrainChannel({x,z,length,rotation=0}:{x:number;z:number;length:number;rotation?:number}){
  return <group position={[x,.015,z]} rotation={[0,rotation,0]}>
    <mesh><boxGeometry args={[.28,.1,length]}/><meshStandardMaterial color="#8a938b" flatShading/></mesh>
    <mesh position={[0,.055,0]}><boxGeometry args={[.12,.025,length-.15]}/><meshStandardMaterial color="#394f4c" flatShading/></mesh>
    {Array.from({length:Math.max(2,Math.floor(length/.6))},(_,i)=><mesh key={i} position={[0,.075,-length/2+.25+i*.6]}><boxGeometry args={[.32,.025,.08]}/><meshStandardMaterial color="#c4b8a6" flatShading/></mesh>)}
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
    <color attach="background" args={['#a8d8f0']}/>
    <fog attach="fog" args={['#a8d8f0',58,108]}/>
    <ambientLight intensity={1.35}/>
    <hemisphereLight args={['#e9f5ff','#7d846d',1.05]}/>
    <directionalLight position={[18,28,14]} intensity={1.7} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.38,0]} receiveShadow><planeGeometry args={[180,180]}/><meshStandardMaterial color="#79b85e" flatShading/></mesh>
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
      <Canvas shadows dpr={1} gl={{antialias:false,powerPreference:'high-performance',toneMapping:THREE.NoToneMapping}} camera={{position:[27,34,27],fov:34}}><Factory locations={locations} selected={selected} onSelect={setSelected} characterMode={mode==='character'} showPins={showPins}/></Canvas>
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
