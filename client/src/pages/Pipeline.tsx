import {useEffect,useState} from 'react'
import {useNavigate,useSearchParams,Link} from 'react-router-dom'
import {Plus,Search,Columns3,List,Archive,CalendarDays,BadgeCheck,Clock3,FileDown,Ellipsis,Flower,Leaf,Layers,Sun,Orbit,Hexagon,Star} from 'lucide-react'
import {api} from '../services/api'
import {Lead,LeadStatus,LEAD_STATUS_OPTIONS,ServiceCategory} from '../types'
import {LeadFormModal} from '../components/LeadFormModal'
import {useAuth} from '../context/AuthContext'
const colors=['#3961d9','#dd8a10','#8e59ce','#148467','#50869d','#328557','#888']
const marks=[Flower,Leaf,Layers,Sun,Orbit,Hexagon,Star]
const palette=[['#e5edff','#254ca1'],['#f1e8ff','#7343a5'],['#fff0cd','#8c5308'],['#daf4e9','#1a7154']]
const stages=[0,1,2,4,3,5,6].map(i=>LEAD_STATUS_OPTIONS[i])
export function Pipeline(){
 const [rows,setRows]=useState<Lead[]>([]),[cats,setCats]=useState<ServiceCategory[]>([]),[q,search]=useState(''),[svc,filter]=useState(''),[stage,add]=useState<LeadStatus>(),[error,fail]=useState(''),[busy,wait]=useState(true),[version,reload]=useState(0)
 const [landed,setLanded]=useState<string>()
 const go=useNavigate(),[params,set]=useSearchParams(),{user}=useAuth()
 useEffect(()=>{if(params.has('new')){add('NEW');set({},{replace:true})}},[params,set])
 useEffect(()=>{let current=true;wait(true);fail('')
 async function fetchAll(){
 const [first,c]=await Promise.all([api.getLeads({limit:100}),api.getCategories()])
 const all=first.items
 for(let page=2;page<=first.totalPages;page++)all.push(...(await api.getLeads({limit:100,page})).items)
 if(current){setRows(all);setCats(c.categories)}
 }
 fetchAll().catch(e=>current&&fail(e.message)).finally(()=>current&&wait(false));return()=>{current=false}},[version])
 const visible=rows.filter(l=>(!svc||l.serviceNeeds.some(n=>n.serviceCategoryId===svc))&&[l.businessName,l.location,l.industry,l.description].join(' ').toLowerCase().includes(q.toLowerCase()))
 const can=(s:LeadStatus)=>user?.role!=='RESEARCHER'||s==='NEW'||s==='RESEARCHING'
 async function move(id:string,s:LeadStatus){
 if(!rows.some(l=>l.id===id&&l.status!==s))return
 if(!can(s)){fail('Researchers can only move leads to New or Researching.');return}
 fail('')
 try{const {lead}=await api.updateLead(id,{status:s});setLanded(id);setRows(list=>list.map(l=>l.id===id?lead:l))}catch(e){fail((e as Error).message)}
 }
 return <><div className="prototype">
 <section className="mast"><div><h1>Lead pipeline</h1><p><b>{visible.length} leads</b> · {visible.filter(l=>l.verificationStatus!=='VERIFIED').length} awaiting verification · {visible.filter(l=>l.status==='FOLLOW_UP_REQUIRED').length} to follow up</p></div><img className="art" src="/Plane.svg" alt=""/></section>
 <div className="toolbar"><div className="tabs"><button className="active" onClick={()=>{search('');filter('')}}><Columns3/>Board</button><button onClick={()=>go('/leads?'+new URLSearchParams({q,serviceCategoryId:svc}))}><List/>List</button><button onClick={()=>go('/leads?archived=archived')}><Archive/>Archive</button></div>
 <label className="search"><Search/><input type="search" aria-label="Find a lead" placeholder="Find a lead" value={q} onChange={e=>search(e.target.value)}/></label>
 <select aria-label="Service" value={svc} onChange={e=>filter(e.target.value)}><option value="">All services</option>{cats.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
 <Link className="btn" title="Export reports" to="/reports"><FileDown/></Link></div>
 {error&&<p className="py-4" role="alert">{error} <button onClick={()=>reload(version+1)}>Refresh</button></p>}
 {busy&&<p className="pt-4" role="status">Loading leads…</p>}
 <div className="board">{stages.map(({label,value},i)=>{
 const items=visible.filter(l=>l.status===value)
 return <section className="lane" key={value} onDragOver={e=>{e.preventDefault();e.currentTarget.classList.add('over')}} onDragLeave={e=>e.currentTarget.classList.remove('over')} onDrop={e=>{e.preventDefault();e.currentTarget.classList.remove('over');move(e.dataTransfer.getData('text/plain'),value)}}>
 <div className="laneTop"><span className="stage" style={{'--c':colors[i],'--pc':Math.min(100,i*25)+'%'} as React.CSSProperties}/>{value==='FOLLOW_UP_REQUIRED'?'Follow-up':label}<small>{items.length}</small>{can(value)&&<button aria-label={'Add to '+label} className="end" onClick={()=>add(value)}><Plus/></button>}</div>
 {items.map(l=>{const n=Array.from(l.businessName).reduce((a,b)=>a+b.charCodeAt(0),0),Mark=marks[n%marks.length],ok=l.verificationStatus==='VERIFIED'
 return <article key={l.id} role="link" className={landed===l.id?'card landed':'card'} onAnimationEnd={e=>{if(e.animationName==='land-card')setLanded(undefined)}} tabIndex={0} draggable onDragStart={e=>e.dataTransfer.setData('text/plain',l.id)} onClick={()=>go('/leads/'+l.id)} onKeyDown={e=>{if(e.key==='Enter')go('/leads/'+l.id);if(e.shiftKey&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const next=stages[i+(e.key==='ArrowLeft'?-1:1)];if(next)move(l.id,next.value)}}}>
 <div className="flex"><div className="mark" style={{background:palette[n%4][1],color:'#fff'}}><Mark/></div><div className="company">{l.businessName}<small>{l.location}</small></div><span className="more end"><Ellipsis/></span></div>
 <div className="tags">{l.serviceNeeds.map(t=>{const [background,color]=palette[Math.max(0,cats.findIndex(c=>c.id===t.serviceCategoryId))%4];return <span className="tag" key={t.id} style={{background,color}}>{t.serviceCategory.name}</span>})}</div>
 <p className="desc">{l.description}</p>
 <div className="foot"><CalendarDays/>{new Date(l.researchDate).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})}{l.isSampleData?' · Sample':''}<span className={'end '+(ok?'verified':'')}>{ok?<BadgeCheck/>:<Clock3/>} {ok?'Verified':l.verificationStatus==='NEEDS_CORRECTION'?'Flagged':'Pending'}</span></div></article>})}
 {can(value)&&<button className="plus" onClick={()=>add(value)}><Plus/>Add lead</button>}</section>})}</div>
 <p className="py-3">Open a card to edit its details. Drag between stages or use Shift + arrow keys.</p></div>
 <LeadFormModal open={!!stage} stage={stage} categories={cats} onClose={()=>add(undefined)} onSaved={()=>{search('');filter('');reload(v=>v+1)}}/></>
}
