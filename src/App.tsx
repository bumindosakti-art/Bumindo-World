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
      {Array.from({length:7},(_,j)=><mesh key={j} position={[0,-.62+j*.19,.038]}><boxGeometry args={[1.36,.025,.018]}/><meshStandardMaterial color="#9aa3a4" metalness={.45}}/></mesh>)}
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
    {Array.from({length:16},(_,i)=><group key={'fenceS'+i} position={[-14+i*1.87,0,19]}><mesh position={[0,.72,0]}><boxGeometry args={[.09,1.44,.09]}/><meshStandardMaterial color="#606a6a"/></mesh></group>)}
    {[-17,-13,-9,-5,-1,3,7,11,15].map((z,i)=><group key={'fenceW'+i} position={[-14.5,0,z]}><mesh position={[0,.72,0]}><boxGeometry args={[.09,1.44,.09]}/><meshStandardMaterial color="#606a6a"/></mesh></group>)}
    {[-17,-13,-9,-5,-1,3,7,11,15].map((z,i)=><group key={'fenceE'+i} position={[14.5,0,z]}><mesh position={[0,.72,0]}><boxGeometry args={[.09,1.44,.09]}/><meshStandardMaterial color="#606a6a"/></mesh></group>)}
    {[.18,.72,1.26].map(y=><group key={y}>
      <mesh position={[0,y,-19]}><boxGeometry args={[29,.045,.045]}/><meshStandardMaterial color="#899393" metalness={.4}/></mesh>
      <mesh position={[0,y,19]}><boxGeometry args={[29,.045,.045]}/><meshStandardMaterial color="#899393" metalness={.4}/></mesh>
      <mesh position={[-14.5,y,0]}><boxGeometry args={[.045,.045,38]}/><meshStandardMaterial color="#899393" metalness={.4}/></mesh>
      <mesh position={[14.5,y,0]}><boxGeometry args={[.045,.045,38]}/><meshStandardMaterial color="#899393" metalness={.4}/></mesh>
    </group>)}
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
function Factory({locations,selected,onSelect,characterMode,showPins}:{locations:Location[];selected:number|null;onSelect:(n:number)=>void;characterMode:boolean;showPins:boolean}){
  // The arrangement follows the portrait satellite image: long production roofs in the
  // upper half, a broad open work yard in the middle, and separate sheds along the south.
  const pinSlots:[number,number][]=[[-12,17],[-9,15],[-12,11],[-8,11],[-4,11],[-12,5],[-7,7],[-2,16],[-12,1],[-9,-3],[9,10],[8,4],[1,-17],[-3,-4],[-7,-16],[-11,-7],[-8,-10],[-4,-15],[0,-15],[4,-15],[12,-17],[11,14],[6,-2],[2,2],[5,9],[10,7],[7,-5],[3,-9],[8,-12],[11,-8],[-1,14],[-5,16],[4,-10],[-2,-12],[13,4],[13,8],[-10,17],[0,-17],[5,-17],[10,-12]]
  const pins=useMemo(()=>locations.map((l,i)=>({...l,x:pinSlots[i%pinSlots.length][0],z:pinSlots[i%pinSlots.length][1]})),[locations])
  return <>
    <color attach="background" args={['#c8d5d0']}/>
    <fog attach="fog" args={['#c8d5d0',42,82]}/>
    <ambientLight intensity={1.25}/>
    <directionalLight position={[12,24,10]} intensity={2.1} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048}/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.22,0]} receiveShadow><planeGeometry args={[34,44]}/><meshStandardMaterial color="#71806b"/></mesh>
    <mesh position={[0,-.12,0]} receiveShadow><boxGeometry args={[29,.2,39]}/><meshStandardMaterial color="#b5aa96"/></mesh>
    {/* perimeter access and internal concrete circulation */}
    <mesh position={[0,-.005,2]}><boxGeometry args={[25,.035,3.1]}/><meshStandardMaterial color="#777a78"/></mesh>
    <mesh position={[-10,-.002,0]}><boxGeometry args={[2.1,.04,34]}/><meshStandardMaterial color="#858681"/></mesh>
    <mesh position={[10,-.002,1]}><boxGeometry args={[2,.04,29]}/><meshStandardMaterial color="#858681"/></mesh>
    {/* north / upper production sheds */}
    <Building x={-10} z={-12} w={2.6} d={11.5} h={1.45}/>
    <Building x={-6.1} z={-11.2} w={4.4} d={12.4} h={1.8}/>
    <Building x={-.3} z={-9.6} w={5.2} d={15.4} h={2.5} roof="#626d75"/>
    <Building x={5.1} z={-8.8} w={5.5} d={14.2} h={2.3} roof="#626d75"/>
    <Building x={10.2} z={-12.2} w={2.7} d={7.8} h={1.4}/>
    {/* loading canopy and smaller west-side work sheds */}
    <Building x={-10.1} z={-2.2} w={3.1} d={4.2} h={1.15} roof="#7d8585"/>
    <Building x={-6.4} z={-1.9} w={2.5} d={3.4} h={1.1}/>
    {/* central open yard: aggregate / precast staging areas */}
    <YardStack x={-8} z={5} count={3}/>
    <YardStack x={-4.8} z={6.4} count={4}/>
    <YardStack x={-.9} z={7.1} count={3}/>
    <YardStack x={3.2} z={6.6} count={4}/>
    <YardStack x={7.2} z={7.2} count={3}/>
    <PipeStorage x={-1.5} z={12.3}/>
    <YardTruck x={5.8} z={11.2}/>
    <YardTruck x={-8.5} z={1.2}/>
    <SafetyMarkings/>
    <StorageSilo x={-11.3} z={-12.8}/>
    <StorageSilo x={-9.3} z={-12.8}/>
    <Conveyor x={-5.1} z={-8.1} rotation={-.22}/>
    <PerimeterFence/>
    <mesh position={[-7,.12,10]}><cylinderGeometry args={[1.2,1.35,.24,20]}/><meshStandardMaterial color="#aaa69b"/></mesh>
    <mesh position={[-2,.12,11]}><cylinderGeometry args={[1.05,1.2,.24,20]}/><meshStandardMaterial color="#aaa69b"/></mesh>
    {/* south / lower buildings visible at the bottom of the satellite image */}
    <Building x={-8.4} z={15.1} w={8.8} d={4.8} h={1.55} roof="#717c82"/>
    <Building x={1.7} z={16.1} w={7.3} d={4.2} h={1.55} roof="#717c82"/>
    <Building x={9.1} z={13.3} w={3.8} d={5.8} h={1.35}/>
    <Building x={-11.7} z={10.7} w={2.3} d={5.1} h={1.05}/>
    {/* eastern green edge / drainage corridor */}
    {[-14,-9,-4,1,6,11,16].map((z,i)=><Tree key={i} x={13.1+(i%2)*.7} z={z}/>)}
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
