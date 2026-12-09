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
  const roofAngle=Math.atan2(.72,d/2)
  const roofLength=Math.sqrt((d/2)*(d/2)+.72*.72)+.18
  const bays=Math.max(3,Math.floor(w/1.15))
  return <group position={[x,0,z]}>
    {/* reinforced concrete plinth and corrugated industrial wall panels */}
    <mesh position={[0,.24,0]} castShadow receiveShadow><boxGeometry args={[w+.08,.48,d+.08]}/><meshStandardMaterial color="#858984" roughness={.96}/></mesh>
    <mesh position={[0,.48,0]}><boxGeometry args={[w,h-.48,d]}/><meshStandardMaterial color={wall} roughness={.88}/></mesh>
    {Array.from({length:Math.max(4,Math.floor(w*2))},(_,i)=><mesh key={'wallrib'+i} position={[-w/2+.08+i*(w-.16)/(Math.max(4,Math.floor(w*2))-1),h*.56,d/2+.014]}><boxGeometry args={[.035,h*.94,.028]}/><meshStandardMaterial color="#aeb2ad" metalness={.16} roughness={.7}/></mesh>)}
    {Array.from({length:Math.max(3,Math.floor(d*1.3))},(_,i)=><mesh key={'siderib'+i} position={[w/2+.014,h*.56,-d/2+.08+i*(d-.16)/(Math.max(3,Math.floor(d*1.3))-1)]}><boxGeometry args={[.028,h*.94,.035]}/><meshStandardMaterial color="#aeb2ad" metalness={.16} roughness={.7}/></mesh>)}
    {/* two pitched metal roof planes, ridge cap and eaves */}
    <mesh position={[0,h+.32,-d/4]} rotation={[roofAngle,0,0]} castShadow><boxGeometry args={[w+.38,roofLength,.14]}/><meshStandardMaterial color={roof} roughness={.72} metalness={.28}/></mesh>
    <mesh position={[0,h+.32,d/4]} rotation={[-roofAngle,0,0]} castShadow><boxGeometry args={[w+.38,roofLength,.14]}/><meshStandardMaterial color={roof} roughness={.72} metalness={.28}/></mesh>
    <mesh position={[0,h+.69,0]}><boxGeometry args={[w+.46,.13,.2]}/><meshStandardMaterial color="#515d62" metalness={.32} roughness={.65}/></mesh>
    {Array.from({length:Math.max(7,Math.floor(w*2.4))},(_,i)=><group key={'roofrib'+i} position={[-w/2-.12+i*(w+.24)/(Math.max(7,Math.floor(w*2.4))-1),h+.32,0]}>
      <mesh position={[0,.18,-d/4]} rotation={[roofAngle,0,0]}><boxGeometry args={[.035,roofLength,.035]}/><meshStandardMaterial color="#aeb7b8" metalness={.48} roughness={.48}/></mesh>
      <mesh position={[0,.18,d/4]} rotation={[-roofAngle,0,0]}><boxGeometry args={[.035,roofLength,.035]}/><meshStandardMaterial color="#aeb7b8" metalness={.48} roughness={.48}/></mesh>
    </group>)}
    {[-w*.28,0,w*.28].map((vx,i)=><group key={'vent'+i} position={[vx,h+.83,0]}>
      <mesh position={[0,.12,0]}><boxGeometry args={[.48,.22,.62]}/><meshStandardMaterial color="#657276" metalness={.35}/></mesh>
      <mesh position={[0,.25,0]}><boxGeometry args={[.68,.06,.78]}/><meshStandardMaterial color="#4c595e" metalness={.3}/></mesh>
    </group>)}
    {Array.from({length:bays+1},(_,i)=><group key={'frame'+i} position={[-w/2+i*w/bays,0,0]}>
      <mesh position={[0,h*.51,-d/2+.06]}><boxGeometry args={[.09,h,.09]}/><meshStandardMaterial color="#59666b" metalness={.35}/></mesh>
      <mesh position={[0,h*.51,d/2-.06]}><boxGeometry args={[.09,h,.09]}/><meshStandardMaterial color="#59666b" metalness={.35}/></mesh>
      <mesh position={[0,h+.04,0]}><boxGeometry args={[.08,.08,d]}/><meshStandardMaterial color="#59666b" metalness={.35}/></mesh>
    </group>)}
    {/* roller doors, personnel door and high clerestory windows */}
    {Array.from({length:Math.max(1,Math.floor(w/3))},(_,i)=><group key={'door'+i} position={[-w/2+1.25+i*(w/Math.max(1,Math.floor(w/3))),.78,d/2+.035]}>
      <mesh><boxGeometry args={[1.45,1.48,.06]}/><meshStandardMaterial color="#48565c" roughness={.72}/></mesh>
      {Array.from({length:7},(_,j)=><mesh key={j} position={[0,-.62+j*.19,.038]}><boxGeometry args={[1.36,.025,.018]}/><meshStandardMaterial color="#9aa3a4" metalness={.45}/></mesh>)}
    </group>)}
    {Array.from({length:Math.max(2,Math.floor(w/1.8))},(_,i)=><mesh key={'window'+i} position={[-w/2+.9+i*(w/Math.max(2,Math.floor(w/1.8)-1)),h-.34,d/2+.025]}><boxGeometry args={[.68,.28,.035]}/><meshStandardMaterial color="#536d78" metalness={.25} roughness={.3}/></mesh>)}
    <mesh position={[0,.055,d/2+.12]}><boxGeometry args={[Math.min(2.5,w*.32),.11,.22]}/><meshStandardMaterial color="#d94d87" roughness={.7}/></mesh>
  </group>
}
function YardStack({x,z,count=4}:{x:number;z:number;count?:number}){
  return <group position={[x,0,z]}>{Array.from({length:count},(_,i)=><mesh key={i} position={[0,.18+i*.34,0]} castShadow><boxGeometry args={[1.25,.28,.72]}/><meshStandardMaterial color={i%2?'#aaa9a3':'#c3c0b8'} roughness={1}/></mesh>)}</group>
}
function Tree({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}>
    <mesh position={[0,.78,0]} castShadow><cylinderGeometry args={[.13,.22,1.56,9]}/><meshStandardMaterial color="#66513e" roughness={1}/></mesh>
    <mesh position={[0,1.58,0]} castShadow><sphereGeometry args={[.72,12,10]}/><meshStandardMaterial color="#557451" roughness={1}/></mesh>
    <mesh position={[-.38,1.82,.08]} castShadow><sphereGeometry args={[.48,10,9]}/><meshStandardMaterial color="#64845a" roughness={1}/></mesh>
    <mesh position={[.36,1.94,-.12]} castShadow><sphereGeometry args={[.52,10,9]}/><meshStandardMaterial color="#496b49" roughness={1}/></mesh>
    <mesh position={[.02,2.22,.06]} castShadow><sphereGeometry args={[.37,10,8]}/><meshStandardMaterial color="#718e60" roughness={1}/></mesh>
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
  const [,get]=useKeyboardControls<'forward'|'backward'|'left'|'right'>()
  useFrame((_,delta)=>{
    if(!ref.current)return
    const keys=get(), speed=4*delta
    if(keys.forward)ref.current.position.z-=speed
    if(keys.backward)ref.current.position.z+=speed
    if(keys.left)ref.current.position.x-=speed
    if(keys.right)ref.current.position.x+=speed
    ref.current.position.x=THREE.MathUtils.clamp(ref.current.position.x,-13,13)
    ref.current.position.z=THREE.MathUtils.clamp(ref.current.position.z,-18,18)
  })
  return <group ref={ref} position={[0,0,13]}>
    <mesh position={[0,.68,0]} castShadow><capsuleGeometry args={[.25,.62,4,8]}/><meshStandardMaterial color="#e84c91"/></mesh>
    <mesh position={[0,1.38,0]} castShadow><sphereGeometry args={[.29,18,14]}/><meshStandardMaterial color="#ffd8c3"/></mesh>
    <mesh position={[0,1.69,0]}><cylinderGeometry args={[.34,.34,.14,16]}/><meshStandardMaterial color="#fff"/></mesh>
    <mesh position={[-.13,.12,.03]}><boxGeometry args={[.16,.24,.28]}/><meshStandardMaterial color="#252525"/></mesh>
    <mesh position={[.13,.12,.03]}><boxGeometry args={[.16,.24,.28]}/><meshStandardMaterial color="#252525"/></mesh>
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
  // Approximate site zoning follows the supplied satellite reference: production sheds
  // along the rear/north edge, processing at the west, an open central logistics yard,
  // support buildings and vehicle access toward the south, and a green drainage edge east.
  const facilitySlots:[number,number][]=[
    [0,18],[-9,16],[-12,13],[-5,16],[8,17],[-12,5],[2,17],[-7,12],[-10,1],[-10,-3],
    [-8,8],[-8,-13],[-12,-8],[-5,-6],[-12,-5],[-12,-1],[-9,2],[-9,-8],[-7,-6],[-1,-7],
    [13,2],[-2,16],[0,-3],[6,-2],[5,8],[-5,8],[6,-7],[-3,-7],[4,-13],[10,-5],
    [-9,-13],[-4,-6],[1,-6],[10,-13],[13,0],[-12,3],[9,8],[-1,-5],[10,-9],[11,7]
  ]
  const pins=useMemo(()=>locations.map((l,i)=>({...l,x:facilitySlots[i%facilitySlots.length][0],z:facilitySlots[i%facilitySlots.length][1]})),[locations])
  return <>
    <color attach="background" args={['#c8d5d0']}/>
    <fog attach="fog" args={['#c8d5d0',44,88]}/>
    <ambientLight intensity={1.18}/>
    <directionalLight position={[12,24,10]} intensity={2.05} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}/>
    {/* Site parcel, compacted yard and distinct working surfaces */}
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.28,0]} receiveShadow><planeGeometry args={[36,46]}/><meshStandardMaterial color="#71806b"/></mesh>
    <mesh position={[0,-.16,0]} receiveShadow><boxGeometry args={[29,.22,39]}/><meshStandardMaterial color="#b6ad9c" roughness={1}/></mesh>
    <mesh position={[0,-.035,-12.8]} receiveShadow><boxGeometry args={[26,.08,11.8]}/><meshStandardMaterial color="#8a8c86" roughness={.96}/></mesh>
    <mesh position={[0,-.025,3.3]} receiveShadow><boxGeometry args={[25,.07,17.2]}/><meshStandardMaterial color="#999990" roughness={1}/></mesh>
    <mesh position={[-8.7,-.018,-4.8]}><boxGeometry args={[10,.055,8.6]}/><meshStandardMaterial color="#827f75" roughness={1}/></mesh>
    <mesh position={[8.5,-.018,-5.2]}><boxGeometry args={[9.5,.055,8.2]}/><meshStandardMaterial color="#858780" roughness={1}/></mesh>
    <mesh position={[0,-.005,17.1]}><boxGeometry args={[25,.045,3.4]}/><meshStandardMaterial color="#777a78" roughness={1}/></mesh>
    {/* Internal roads: south entrance spine, west/east circulation and cross-yard aisle */}
    <mesh position={[0,.006,7.3]}><boxGeometry args={[3.4,.045,22.8]}/><meshStandardMaterial color="#666d6c" roughness={.94}/></mesh>
    <mesh position={[-11.3,.006,-1]}><boxGeometry args={[2.2,.045,30]}/><meshStandardMaterial color="#707674" roughness={.94}/></mesh>
    <mesh position={[11.3,.006,-1]}><boxGeometry args={[2.2,.045,30]}/><meshStandardMaterial color="#707674" roughness={.94}/></mesh>
    <mesh position={[0,.008,2.2]}><boxGeometry args={[24,.05,2.6]}/><meshStandardMaterial color="#686f6d" roughness={.94}/></mesh>
    {/* Rear production line: separate halls for paving/drycast, RCP, U-Ditch and piles */}
    <Building x={-8.7} z={-13.2} w={5.1} d={9.6} h={2.05} roof="#707b80"/>
    <Building x={-2.7} z={-13.2} w={5.0} d={10.2} h={2.25} roof="#626f76"/>
    <Building x={3.1} z={-13.2} w={5.1} d={10.2} h={2.25} roof="#626f76"/>
    <Building x={9.0} z={-13.2} w={4.8} d={9.8} h={2.0} roof="#707b80"/>
    {/* West process zone: AMP, aggregate handling, washing and crusher equipment */}
    <Building x={-11.0} z={-4.0} w={3.0} d={4.6} h={1.35} roof="#7b8586"/>
    <Building x={-11.0} z={-9.3} w={3.1} d={3.7} h={1.25} roof="#737f83"/>
    <StorageSilo x={-12.1} z={-13.1}/>
    <StorageSilo x={-10.2} z={-13.1}/>
    <Conveyor x={-8.2} z={-8.1} rotation={-.28}/>
    <AggregateBay x={-11.1} z={-1.1} color="#b3a28a"/>
    <AggregateBay x={-8.6} z={-1.1} color="#8b8171"/>
    <AggregateBay x={-11.1} z={2.0} color="#77756c"/>
    <AggregateBay x={-8.6} z={2.0} color="#9c907d"/>
    {/* Batching plants are grouped beside production, not scattered across the yard */}
    <BatchPlant x={-5.4} z={-6.0}/>
    <BatchPlant x={-1.8} z={-6.2}/>
    <BatchPlant x={2.0} z={-6.1}/>
    <BatchPlant x={5.8} z={-6.0}/>
    <BatchPlant x={8.7} z={-5.8}/>
    {/* Open central yard: separated precast stock bays with clear forklift/truck aisles */}
    <YardStack x={-7.6} z={7.0} count={4}/>
    <YardStack x={-4.7} z={8.0} count={3}/>
    <YardStack x={4.7} z={7.0} count={4}/>
    <YardStack x={8.0} z={8.0} count={3}/>
    <PipeStorage x={-1.5} z={10.0}/>
    <YardTruck x={5.6} z={11.5}/>
    <YardTruck x={-5.5} z={4.2}/>
    <Weighbridge x={2.0} z={14.4}/>
    {/* South support zone: maintenance, spare parts, office/lab and vehicle parking */}
    <Building x={-10.0} z={13.0} w={4.4} d={4.6} h={1.5} roof="#737d82"/>
    <Building x={-4.6} z={13.4} w={3.6} d={4.0} h={1.35} roof="#8a9290"/>
    <Building x={7.6} z={13.4} w={4.6} d={4.6} h={1.55} roof="#737d82"/>
    <Building x={11.5} z={7.5} w={2.2} d={4.2} h={1.2} roof="#8a9290"/>
    <Gatehouse x={-2.9} z={17.3}/>
    <Gatehouse x={12.2} z={1.4}/>
    {/* Marked parking courts and turning apron */}
    {[-9,-7,-5,-3].map((x,i)=><mesh key={'parkS'+i} position={[x,.035,16.2]}><boxGeometry args={[.055,.018,2.8]}/><meshStandardMaterial color="#e9dfbf"/></mesh>)}
    {[5,7,9,11].map((x,i)=><mesh key={'parkE'+i} position={[x,.035,16.1]}><boxGeometry args={[.055,.018,2.8]}/><meshStandardMaterial color="#e9dfbf"/></mesh>)}
    {Array.from({length:10},(_,i)=><mesh key={'spine'+i} position={[0,.04,16-i*1.75]}><boxGeometry args={[.12,.02,.75]}/><meshStandardMaterial color="#e6d18a"/></mesh>)}
    {Array.from({length:7},(_,i)=><mesh key={'cross'+i} position={[-1.2+i*.4,.045,2.2]}><boxGeometry args={[.18,.02,1.25]}/><meshStandardMaterial color="#e9e6dc"/></mesh>)}
    {/* Perimeter, drainage channel and green eastern buffer */}
    <PerimeterFence/>
    <DrainChannel x={13.15} z={0} length={34}/>
    <DrainChannel x={-13.3} z={0} length={34}/>
    {[-15,-10,-5,0,5,10,15].map((z,i)=><Tree key={i} x={13.8+(i%2)*.25} z={z}/>)}
    <SafetyMarkings/>
    {showPins&&pins.map(p=><group key={p.location_no} position={[p.x,.12,p.z]}>
      <mesh><cylinderGeometry args={[.19,.19,.08,16]}/><meshStandardMaterial color="#e84c91"/></mesh>
      <Html position={[0,1.05,0]} center distanceFactor={23} style={{pointerEvents:'auto'}}>
        <button className={selected===p.location_no?'pin pin-active':'pin'} onClick={e=>{e.stopPropagation();onSelect(p.location_no)}} title={p.name}>{p.location_no}</button>
      </Html>
    </group>)}
    {characterMode&&<WalkableMascot/>}
    <OrbitControls makeDefault minDistance={10} maxDistance={48} maxPolarAngle={Math.PI/2.04} target={[0,0,0]}/>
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
      <Canvas shadows dpr={[1,1.5]} gl={{antialias:true,powerPreference:'high-performance'}} camera={{position:[18,19,22],fov:40}}><Factory locations={locations} selected={selected} onSelect={setSelected} characterMode={mode==='character'} showPins={showPins}/></Canvas>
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
