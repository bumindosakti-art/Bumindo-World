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
  return <group position={[x,0,z]}>
    <mesh position={[0,h/2,0]} castShadow receiveShadow><boxGeometry args={[w,h,d]}/><meshStandardMaterial color={wall} roughness={.9}/></mesh>
    <mesh position={[0,h+.07,0]} castShadow><boxGeometry args={[w+.18,.16,d+.18]}/><meshStandardMaterial color={roof} roughness={.82} metalness={.22}/></mesh>
    {Array.from({length:Math.max(3,Math.floor(w*2.2))},(_,i)=><mesh key={'rib'+i} position={[-w/2+.12+i*(w/Math.max(3,Math.floor(w*2.2)-1)),h+.16,0]}><boxGeometry args={[.035,.035,d+.12]}/><meshStandardMaterial color="#aab1b3" metalness={.42} roughness={.55}/></mesh>)}
    {Array.from({length:Math.max(2,Math.floor(w/1.6))},(_,i)=><mesh key={'door'+i} position={[-w/2+.55+i*(w/Math.max(2,Math.floor(w/1.6)-1)),h*.48,d/2+.012]}><boxGeometry args={[.42,.62,.025]}/><meshStandardMaterial color="#59636a"/></mesh>)}
    <mesh position={[0,.06,d/2+.03]}><boxGeometry args={[Math.min(2.2,w*.35),.12,.08]}/><meshStandardMaterial color="#e84c91"/></mesh>
  </group>
}
function YardStack({x,z,count=4}:{x:number;z:number;count?:number}){
  return <group position={[x,0,z]}>{Array.from({length:count},(_,i)=><mesh key={i} position={[0,.18+i*.34,0]} castShadow><boxGeometry args={[1.25,.28,.72]}/><meshStandardMaterial color={i%2?'#aaa9a3':'#c3c0b8'} roughness={1}/></mesh>)}</group>
}
function Tree({x,z}:{x:number;z:number}){
  return <group position={[x,0,z]}><mesh position={[0,.7,0]}><cylinderGeometry args={[.12,.18,1.4,7]}/><meshStandardMaterial color="#6b5744"/></mesh><mesh position={[0,1.65,0]}><sphereGeometry args={[.85,8,7]}/><meshStandardMaterial color="#587a55" roughness={1}/></mesh></group>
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
function Factory({locations,selected,onSelect,characterMode}:{locations:Location[];selected:number|null;onSelect:(n:number)=>void;characterMode:boolean}){
  // The arrangement follows the portrait satellite image: long production roofs in the
  // upper half, a broad open work yard in the middle, and separate sheds along the south.
  const pins=useMemo(()=>locations.map((l,i)=>({...l,x:-10+(i%5)*5,z:-15+Math.floor(i/5)*4.1})),[locations])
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
    <mesh position={[-7,.12,10]}><cylinderGeometry args={[1.2,1.35,.24,20]}/><meshStandardMaterial color="#aaa69b"/></mesh>
    <mesh position={[-2,.12,11]}><cylinderGeometry args={[1.05,1.2,.24,20]}/><meshStandardMaterial color="#aaa69b"/></mesh>
    {/* south / lower buildings visible at the bottom of the satellite image */}
    <Building x={-8.4} z={15.1} w={8.8} d={4.8} h={1.55} roof="#717c82"/>
    <Building x={1.7} z={16.1} w={7.3} d={4.2} h={1.55} roof="#717c82"/>
    <Building x={9.1} z={13.3} w={3.8} d={5.8} h={1.35}/>
    <Building x={-11.7} z={10.7} w={2.3} d={5.1} h={1.05}/>
    {/* eastern green edge / drainage corridor */}
    {[-14,-9,-4,1,6,11,16].map((z,i)=><Tree key={i} x={13.1+(i%2)*.7} z={z}/>)}
    {pins.map(p=><group key={p.location_no} position={[p.x,.12,p.z]}>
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
  const [products,setProducts]=useState<Product[]>(fallbackProducts)
  const [selected,setSelected]=useState<number|null>(null)
  const [mode,setMode]=useState<'camera'|'character'>('camera')
  const [query,setQuery]=useState('')
  const [menu,setMenu]=useState(false)
  const [quote,setQuote]=useState(false)
  const [sent,setSent]=useState(false)
  const [loading,setLoading]=useState(true)
  const active=locations.find(x=>x.location_no===selected)
  useEffect(()=>{let alive=true;(async()=>{
    if(supabase){const [l,p]=await Promise.all([supabase.from('factory_locations').select('*').eq('is_active',true).order('location_no'),supabase.from('products').select('*').eq('is_active',true).order('sort_order')]);if(alive&&l.data?.length)setLocations(l.data);if(alive&&p.data?.length)setProducts(p.data)}
    if(alive)setLoading(false)
  })();return()=>{alive=false}},[])
  const filtered=locations.filter(l=>(l.name+' '+l.location_no).toLowerCase().includes(query.toLowerCase()))
  const sendQuote=async(e:FormEvent<HTMLFormElement>)=>{
    e.preventDefault();const fd=new FormData(e.currentTarget);const payload={customer_name:String(fd.get('name')),company_name:String(fd.get('company')||''),whatsapp:String(fd.get('whatsapp')),product_name:String(fd.get('product')||''),message:String(fd.get('message')||'')}
    if(supabase){const {error}=await supabase.from('quote_requests').insert(payload);if(error){alert('Permintaan belum terkirim. Silakan hubungi WhatsApp sales.');return}setSent(true);return}
    const message = [
      'Halo PT Bumindo Sakti, saya ingin meminta penawaran.',
      'Nama: '+payload.customer_name,
      'Perusahaan: '+(payload.company_name||'-'),
      'WhatsApp: '+payload.whatsapp,
      'Produk/Jasa: '+(payload.product_name||'-'),
      'Detail: '+(payload.message||'-')
    ].join('\n')
    window.open('https://wa.me/6285100248000?text='+encodeURIComponent(message),'_blank','noopener,noreferrer')
    setQuote(false)
  }
  return <main className="app-shell">
    <header className="topbar"><a className="brand" href="#"><span className="brand-mark">BIS</span><span>BUMINDO<span className="brand-light">WORLD</span><small>VIRTUAL FACTORY EXPERIENCE</small></span></a><nav><a href="#explore">Explore</a><a href="#products">Products</a><a href="#about">About</a></nav><button className="quote-top" onClick={()=>setQuote(true)}>GET A QUOTE <ArrowUpRight size={16}/></button><button className="mobile-menu" onClick={()=>setMenu(!menu)}><Menu/></button></header>
    {menu&&<div className="mobile-nav"><a href="#explore" onClick={()=>setMenu(false)}>Explore</a><a href="#products" onClick={()=>setMenu(false)}>Products</a><a href="#about" onClick={()=>setMenu(false)}>About</a></div>}
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><span/> YOUR CONSTRUCTION PARTNER</div><h1>BUILD<br/><em>BEYOND</em><br/>LIMITS.</h1><p>Explore the world of PT Bumindo Sakti. Discover our factory, production facilities, and construction solutions in one interactive experience.</p><div className="hero-actions"><a href="#explore" className="primary-btn">EXPLORE BUMINDO <ArrowUpRight size={17}/></a><span className="hero-note">Driyorejo, Gresik · East Java</span></div></div>
      <div className="hero-stamp"><span>BUILT TO<br/>MOVE THE<br/>FUTURE</span><b>2012</b></div>
      <div className="hero-bottom"><span>CONCRETE / INFRASTRUCTURE / SOLUTIONS</span><span>01 — 04</span></div>
    </section>
    <section className="world-section" id="explore">
      <div className="section-head"><div><div className="eyebrow dark"><span/> INTERACTIVE FACTORY MAP</div><h2>EXPLORE OUR<br/><em>WORLD.</em></h2></div><p>Pick a location, explore the facility, and get to know how Bumindo builds infrastructure.</p></div>
      <div className="world-layout">
        <div className="scene-wrap"><div className="scene-label"><span className="live-dot"/> LIVE FACTORY MAP <span>ISOMETRIC 3D PREVIEW</span></div><KeyboardControls map={[{name:'forward',keys:['ArrowUp','w','W']},{name:'backward',keys:['ArrowDown','s','S']},{name:'left',keys:['ArrowLeft','a','A']},{name:'right',keys:['ArrowRight','d','D']}]}> <Canvas shadows camera={{position:[17,17,19],fov:42}}><Factory locations={locations} selected={selected} onSelect={setSelected} characterMode={mode==='character'}/></Canvas></KeyboardControls><div className="scene-controls"><button onClick={()=>setMode('camera')} className={mode==='camera'?'control-active':''}><Move3D size={16}/> FREE CAMERA</button><button onClick={()=>setMode('character')} className={mode==='character'?'control-active':''}><Footprints size={16}/> CHARACTER</button><span>{mode==='character'?'W A S D / ARROW KEYS TO WALK · DRAG TO ROTATE':'DRAG TO ROTATE · SCROLL TO ZOOM'}</span></div></div>
        <aside className="location-panel"><div className="panel-top"><div><span className="eyebrow dark">FACILITY DIRECTORY</span><h3>Find a place.</h3></div><span className="count">{locations.length.toString().padStart(2,'0')} LOCATIONS</span></div><label className="searchbox"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search facility or number"/></label><div className="location-list">{filtered.map(l=><button key={l.location_no} className={selected===l.location_no?'location-row selected':'location-row'} onClick={()=>setSelected(l.location_no)}><span>{String(l.location_no).padStart(2,'0')}</span><b>{l.name}</b><ArrowUpRight size={14}/></button>)}</div>{active&&<div className="selected-info"><span>SELECTED FACILITY</span><b>{String(active.location_no).padStart(2,'0')} / {active.name}</b><p>Explore this point on the factory map. Detailed facility photos and production information can be added as assets become available.</p></div>}</aside>
      </div>
      <p className="map-disclaimer">3D layout reconstructed from the user's satellite reference. Building footprints and circulation are approximations; numbered facility pins remain provisional until each area is confirmed on site.</p>
    </section>
    <section className="products-section" id="products"><div className="section-head"><div><div className="eyebrow"><span/> WHAT WE BUILD</div><h2>OUR CORE<br/><em>SOLUTIONS.</em></h2></div><p>From precast concrete to infrastructure support, explore the solutions in Bumindo's portfolio.</p></div><div className="product-grid">{products.map((p,i)=><article className="product-card" key={p.slug}><div className="product-number">0{i+1}</div><div className={'product-art art-'+(i%4)} style={{backgroundImage:`linear-gradient(180deg,rgba(18,20,20,.02) 20%,rgba(18,20,20,.78) 100%),url("${productPhotos[p.slug] || productPhotos['default']}")`}}><span>{p.category}</span></div><div className="product-card-bottom"><div><h3>{p.name}</h3><p>{p.short_description}</p></div><button aria-label={'Request '+p.name} onClick={()=>setQuote(true)}><ArrowUpRight/></button></div></article>)}</div></section>
    <section className="about-section" id="about"><div><div className="eyebrow"><span/> ABOUT BUMINDO</div><h2>BUILT ON<br/><em>TRUST.</em></h2></div><div className="about-copy"><p className="about-lead">PT Bumindo Sakti is a construction company established in December 2012 and based in Driyorejo, Gresik, East Java.</p><p>Starting as a precast concrete producer of piles and U-Ditch, Bumindo has expanded into stone crushing, heavy equipment rental, hotmix asphalt, ready-mix concrete, and paving block.</p><div className="stats"><div><b>2012</b><span>ESTABLISHED</span></div><div><b>40</b><span>FACTORY POINTS</span></div><div><b>14</b><span>PRODUCT & SERVICE LINES</span></div></div></div></section>
    <footer><div className="footer-brand">BIS<span> / BUMINDO WORLD</span></div><p>BUILDING THE NEXT CHAPTER OF INFRASTRUCTURE.<br/>Driyorejo, Gresik · bumindosakti@gmail.com · 085-100-24-8000</p><div className="footer-actions"><button onClick={()=>setQuote(true)}>LET'S BUILD SOMETHING <ArrowUpRight size={16}/></button><a href="https://wa.me/6285100248000" target="_blank" rel="noreferrer">WHATSAPP SALES <ArrowUpRight size={14}/></a></div><small>© {new Date().getFullYear()} PT Bumindo Sakti. Virtual experience concept.</small></footer>
    {quote&&<div className="modal-backdrop" onClick={()=>setQuote(false)}><div className="quote-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setQuote(false)}><X/></button>{sent?<><div className="eyebrow dark">REQUEST RECEIVED</div><h2>THANK YOU.</h2><p>Your request has been recorded. Our team can follow up using the contact details provided.</p><button className="primary-btn" onClick={()=>{setQuote(false);setSent(false)}}>CLOSE</button></>:<><div className="eyebrow dark">LET'S WORK TOGETHER</div><h2>GET A QUOTE.</h2><p>Tell us what your project needs.</p><form onSubmit={sendQuote}><input name="name" placeholder="Your name" required/><input name="company" placeholder="Company (optional)"/><input name="whatsapp" placeholder="WhatsApp number" required/><select name="product"><option value="">Select product / service</option>{products.map(p=><option key={p.slug}>{p.name}</option>)}</select><textarea name="message" placeholder="Project details (optional)"/><button className="primary-btn" type="submit">SEND REQUEST <ArrowUpRight size={16}/></button></form></>}</div></div>}
  </main>
}
