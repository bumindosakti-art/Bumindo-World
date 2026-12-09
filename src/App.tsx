import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Html, Environment, KeyboardControls, useKeyboardControls } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { supabase } from './lib/supabase'
import { MapPin, Menu, Search, ArrowUpRight, Move3D, Footprints, RotateCcw, MessageCircle, Building2, Package, X } from 'lucide-react'

type Location = { id?: string; location_no: number; name: string; category: string; description?: string }
type Product = { id?: string; name: string; slug: string; category: string; short_description?: string; description?: string; specifications?: Record<string, unknown> }

const fallbackLocations: Location[] = [
'POS SATPAM','AREA PARKIR SELATAN','TOILET PEKERJA','AREA PARKIR MOBIL','AREA PARKIR ARMADA','GUDANG SPAREPART','TIMBANGAN ARMADA','TITIK KUMPUL','BENGKEL TRUK','GARASI ALAT BERAT','AREA STOK PAVING','G. PRODUKSI PAVING 01','ASPHALT MIXING PLANT','BATCHING PLANT 01','G. STOK MATERIAL AMP','AREA PENCUCIAN PASIR','AREA STOK BATU BELAH','STONE CRUSHER 01','STONE CRUSHER 02','BATCHING PLANT 07','POS SATPAM & GERBANG TIMUR','AREA PARKIR MOTOR','G. BESI & CETAKAN U-DITCH','RUANG MEETING & LAB RMC','AREA STOK U-DITCH','AREA STOK PAVING','BATCHING PLANT 08','BATCHING PLANT 02','G. PRODUKSI U-DITCH','AREA PRODUKSI TIANG PANCANG 02','G. PRODUKSI PAVING & DRYCAST','BATCHING PLANT 05','BATCHING PLANT 06','G. PRODUKSI RCP','GERBANG TIMUR','STOK MATERIAL','AREA STOK TIANG PANCANG','BATCHING PLANT 01','AREA PRODUKSI TIANG PANCANG 01','KANTOR TIANG PANCANG'
].map((name,i)=>({location_no:i+1,name,category:'facility'}))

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

const coords = (n:number) => {
  // Approximate staging layout only; replace with traced coordinates from the approved site plan.
  const col=(n-1)%8, row=Math.floor((n-1)/8)
  return {x:(col-3.5)*2.25 + (row%2)*.65, z:(row-2.25)*2.15}
}

function WalkableMascot(){\n  const ref=useRef<THREE.Group>(null)\n  const [,get]=useKeyboardControls<'forward' | 'backward' | 'left' | 'right'>()\n  useFrame((_,delta)=>{\n    if(!ref.current)return\n    const keys=get()\n    const speed=4*delta\n    if(keys.forward)ref.current.position.z-=speed\n    if(keys.backward)ref.current.position.z+=speed\n    if(keys.left)ref.current.position.x-=speed\n    if(keys.right)ref.current.position.x+=speed\n    ref.current.position.x=THREE.MathUtils.clamp(ref.current.position.x,-18,18)\n    ref.current.position.z=THREE.MathUtils.clamp(ref.current.position.z,-11,11)\n  })\n  return <group ref={ref} position={[0,.2,7]}>\n    <mesh position={[0,.55,0]} castShadow><capsuleGeometry args={[.24,.55,4,8]}/><meshStandardMaterial color="#e84c91"/></mesh>\n    <mesh position={[0,1.18,0]}><sphereGeometry args={[.28,16,16]}/><meshStandardMaterial color="#ffd8c3"/></mesh>\n    <mesh position={[0,1.45,0]}><cylinderGeometry args={[.34,.34,.15,16]}/><meshStandardMaterial color="#fff"/></mesh>\n  </group>\n}\n\nfunction Factory({locations, selected, onSelect, characterMode}:{locations:Location[],selected:number|null,onSelect:(n:number)=>void,characterMode:boolean}){
  const nodes=useMemo(()=>locations.map(l=>({...l,...coords(l.location_no)})),[locations])
  return <>
    <color attach="background" args={['#c8e4ed']} />
    <fog attach="fog" args={['#c8e4ed',28,65]} />
    <ambientLight intensity={1.8}/>
    <directionalLight position={[12,18,8]} intensity={2.2} castShadow/>
    <Environment preset="city"/>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.18,0]} receiveShadow>
      <planeGeometry args={[42,28]}/><meshStandardMaterial color="#8da66b"/>
    </mesh>
    <mesh position={[0,-.08,0]} receiveShadow>
      <boxGeometry args={[21,.18,15]}/><meshStandardMaterial color="#c8b89e"/>
    </mesh>
    {Array.from({length:8},(_,i)=><mesh key={i} position={[-8+i*2.3,.035,0]} rotation={[-Math.PI/2,0,0]}><planeGeometry args={[.07,14]}/><meshBasicMaterial color="#eee2cc"/></mesh>)}
    {nodes.map((p,i)=>{
      const production=['production','processing','warehouse','storage'].includes(p.category) || /PRODUKSI|BATCHING|STONE CRUSHER|GUDANG|STOK/.test(p.name)
      const w=production?1.7:1.05, h=production?1.25:.65, d=production?1.25:.9
      return <group key={p.location_no} position={[p.x,0,p.z]}>
        <mesh position={[0,h/2,0]} castShadow receiveShadow><boxGeometry args={[w,h,d]}/><meshStandardMaterial color={production?'#e7e5e1':'#f5f1e9'}/></mesh>
        <mesh position={[0,h+.08,0]} rotation={[0,0,0]} castShadow><boxGeometry args={[w+.12,.18,d+.12]}/><meshStandardMaterial color="#687888" roughness={.8}/></mesh>
        <mesh position={[0,h/2+.012,d/2+.012]}><boxGeometry args={[w*.86,h*.76,.025]}/><meshStandardMaterial color="#e84c91"/></mesh>
        <mesh position={[0,.025,0]}><cylinderGeometry args={[.13,.13,.05,16]}/><meshStandardMaterial color="#e84c91"/></mesh>
        <Html position={[0,h+ .5,0]} center distanceFactor={18} style={{pointerEvents:'auto'}}>
          <button className={selected===p.location_no?'pin pin-active':'pin'} onClick={(e)=>{e.stopPropagation();onSelect(p.location_no)}} title={p.name}>{p.location_no}</button>
        </Html>
      </group>
    })}
    <group position={[-10,.2,0]}>
      <mesh position={[0,1,0]} castShadow><boxGeometry args={[.5,2,.5]}/><meshStandardMaterial color="#e84c91"/></mesh>
      <mesh position={[0,2.15,0]}><sphereGeometry args={[.55,16,16]}/><meshStandardMaterial color="#e84c91"/></mesh>
    </group>
    {characterMode && <group position={[0,.65,7]}>
      <mesh position={[0,.5,0]}><capsuleGeometry args={[.24,.55,4,8]}/><meshStandardMaterial color="#e84c91"/></mesh>
      <mesh position={[0,1.15,0]}><sphereGeometry args={[.28,16,16]}/><meshStandardMaterial color="#ffd8c3"/></mesh>
      <mesh position={[0,1.42,0]}><cylinderGeometry args={[.34,.34,.15,16]}/><meshStandardMaterial color="#fff"/></mesh>
    </group>}
    <OrbitControls makeDefault minDistance={9} maxDistance={35} maxPolarAngle={Math.PI/2.08} target={[0,0,0]} />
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
    if(supabase){const {error}=await supabase.from('quote_requests').insert(payload);if(error){alert('Permintaan belum terkirim. Silakan hubungi WhatsApp sales.');return}}
    setSent(true)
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
      <p className="map-disclaimer">Concept preview: facility positions are illustrative placeholders and will be aligned to the approved site-plan image and verified facility dimensions during 3D reconstruction.</p>
    </section>
    <section className="products-section" id="products"><div className="section-head"><div><div className="eyebrow"><span/> WHAT WE BUILD</div><h2>OUR CORE<br/><em>SOLUTIONS.</em></h2></div><p>From precast concrete to infrastructure support, explore the solutions in Bumindo's portfolio.</p></div><div className="product-grid">{products.map((p,i)=><article className="product-card" key={p.slug}><div className="product-number">0{i+1}</div><div className={'product-art art-'+(i%4)}><div className="concrete-shape">{i%4===0?'▰':i%4===1?'◫':i%4===2?'◯':'▱'}</div><span>{p.category}</span></div><div className="product-card-bottom"><div><h3>{p.name}</h3><p>{p.short_description}</p></div><button aria-label={'Request '+p.name} onClick={()=>setQuote(true)}><ArrowUpRight/></button></div></article>)}</div></section>
    <section className="about-section" id="about"><div><div className="eyebrow"><span/> ABOUT BUMINDO</div><h2>BUILT ON<br/><em>TRUST.</em></h2></div><div className="about-copy"><p className="about-lead">PT Bumindo Sakti is a construction company established in 2013 and based in Driyorejo, Gresik, East Java.</p><p>Starting as a precast concrete producer of piles and U-Ditch, Bumindo has expanded into stone crushing, heavy equipment rental, hotmix asphalt, ready-mix concrete, and paving block.</p><div className="stats"><div><b>2013</b><span>ESTABLISHED</span></div><div><b>40</b><span>FACTORY POINTS</span></div><div><b>14</b><span>PRODUCT & SERVICE LINES</span></div></div></div></section>
    <footer><div className="footer-brand">BIS<span> / BUMINDO WORLD</span></div><p>BUILDING THE NEXT CHAPTER OF INFRASTRUCTURE.<br/>Driyorejo, Gresik · bumindosakti@gmail.com · 085-100-24-8000</p><div className="footer-actions"><button onClick={()=>setQuote(true)}>LET'S BUILD SOMETHING <ArrowUpRight size={16}/></button><a href="https://wa.me/6285100248000" target="_blank" rel="noreferrer">WHATSAPP SALES <ArrowUpRight size={14}/></a></div><small>© {new Date().getFullYear()} PT Bumindo Sakti. Virtual experience concept.</small></footer>
    {quote&&<div className="modal-backdrop" onClick={()=>setQuote(false)}><div className="quote-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setQuote(false)}><X/></button>{sent?<><div className="eyebrow dark">REQUEST RECEIVED</div><h2>THANK YOU.</h2><p>Your request has been recorded. Our team can follow up using the contact details provided.</p><button className="primary-btn" onClick={()=>{setQuote(false);setSent(false)}}>CLOSE</button></>:<><div className="eyebrow dark">LET'S WORK TOGETHER</div><h2>GET A QUOTE.</h2><p>Tell us what your project needs.</p><form onSubmit={sendQuote}><input name="name" placeholder="Your name" required/><input name="company" placeholder="Company (optional)"/><input name="whatsapp" placeholder="WhatsApp number" required/><select name="product"><option value="">Select product / service</option>{products.map(p=><option key={p.slug}>{p.name}</option>)}</select><textarea name="message" placeholder="Project details (optional)"/><button className="primary-btn" type="submit">SEND REQUEST <ArrowUpRight size={16}/></button></form></>}</div></div>}
  </main>
}
