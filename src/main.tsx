import {inventory,Report,Scan,sections} from './inventory'
import {InventoryPanel} from './InventoryPanel'
import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Item,normalize,provider,queue} from './provider'
import './style.css'

const p=provider(new URLSearchParams(location.search).has('demo'))
const pages=['Overview','Updates','Installed','History','Settings',...sections]
const statuses=['All statuses','Available','Unknown']
function saved<T>(key:string,initial:T){
 const name=p.source+key
 const [value,set]=useState<T>(()=>JSON.parse(localStorage.getItem(name)??'null')??initial)
 useEffect(()=>localStorage.setItem(name,JSON.stringify(value)),[value])
 return [value,set] as const
}
function App(){
 const [page,go]=useState(0),[search,find]=useState(''),[filter,select]=useState(0)
 const [snapshot,save]=saved('inventory',{rows:[] as Item[],time:''})
 const [excluded,exclude]=saved<string[]>('excluded',[]),[history,log]=saved<string[]>('history',[])
 const [theme,setTheme]=saved('theme','System')
 const [busy,setBusy]=useState('Scanning'),[error,fail]=useState('')
 const [review,preview]=useState<Item[]>([]),[selected,choose]=useState<Item[]>([])
 const generation=useRef(0)
 const [reports,setReports]=useState<Partial<Record<Scan,Report>>>({})
 const extra=sections[page-5]
 async function refresh(scan:Scan){
  const current=generation.current
  let report:Report
  try {report=await inventory(scan,p.source==='Demo')}
  catch(e){report={rows:[],warnings:[String(e)]}}
  if(current===generation.current) setReports(prev=>({...prev,[scan]:report}))
 }
 const stop=useRef(false)
 async function scan(){
  setBusy('Scanning…');fail('');generation.current++;setReports({})
  void refresh('devices')
  void refresh('libraries')
  try{save({rows:normalize(await p.scan()),time:new Date().toLocaleString()})}
  catch(e){fail(String(e))}
  finally{setBusy('')}
 }
 useEffect(()=>{void scan()},[])
 const {rows,time}=snapshot
 const updates=rows.filter(r=>r.target)
 const eligible=updates.filter(r=>!excluded.includes(r.id))
 const visible=(page===1?updates:rows).filter(r=>(!filter||filter===(r.target?1:2))&&(r.name+' '+r.id).toLowerCase().includes(search.toLowerCase()))
 function open(items:Item[]){preview(items);choose(items)}
 async function install(){
  open([]);stop.current=false;go(3)
  let count=0
  await queue(p,selected,()=>stop.current,name=>setBusy(++count+' / '+selected.length+' · '+name),
   result=>log(h=>[new Date().toLocaleString()+' · '+result,...h].slice(0,200)))
  if(count<selected.length)log(h=>['Queue stopped · '+(selected.length-count)+' skipped',...h])
  await scan()
 }
 return <div data-theme={theme} className="flex min-h-screen">
 <aside><strong>◈ Update Center</strong>
 {[0,1,2,5,6,7,3,4].map(i=><button key={i} disabled={!!review.length||busy.includes('/')||busy.startsWith('Stopping')} aria-current={page===i} onClick={()=>{go(i);find('');select(0)}}>{pages[i]}</button>)}
 <small>{p.source} · Applications</small></aside>
 <main className="flex-1 p-8 min-w-0">
 <header><h1>{review.length?'Review updates':pages[page]}</h1>
 {p.source==='Demo'&&<b>DEMO · simulation only</b>}
 {!review.length&&<button disabled={!!busy} onClick={scan}>↻ Scan</button>}</header>
 {!extra&&<p role="status">{busy||'Last scan · '+(time||'Never')}</p>}
 {busy.includes('/')&&<button onClick={()=>{stop.current=true;setBusy('Stopping after current installer…')}}>Cancel remaining</button>}
 {!extra&&error&&<p role="alert">{error} {time&&'Showing saved results.'}</p>}
 {review.length?<section>
 <p>Download size unknown. Installers may request permission. The queue stops on failure.</p>
 {review.map(r=><article key={r.id}><label><input type="checkbox" checked={selected.includes(r)} onChange={()=>choose(selected.includes(r)?selected.filter(x=>x!==r):[...selected,r])}/> {r.name} · {r.id} · {r.version} → {r.target}</label></article>)}
 <button onClick={()=>open([])}>Back</button> <button className="primary" disabled={!selected.length} onClick={install}>Confirm installation ({selected.length})</button>
 </section>:page===4?<label>Appearance <select value={theme} onChange={e=>setTheme(e.target.value)}>{['System','Light','Dark'].map(t=><option key={t}>{t}</option>)}</select></label>
 :page===3?<>{history.length?history.map((h,i)=><article key={i}>{h}</article>):'No updates recorded.'}</>
 :extra?<InventoryPanel key={extra} section={extra} report={reports[extra==='Gaming'?'libraries':'devices']} demo={p.source==='Demo'}/>
 :<>
 {page===0&&<div className="grid grid-cols-4 gap-3 my-6">{['Applications','Available','Confirmed current','Unknown'].map((title,i)=><section key={title}><small>{title}</small><strong className="block text-3xl mt-2">{time?[rows.length,updates.length,0,rows.length-updates.length][i]:'—'}</strong></section>)}</div>}
 <header className="flex-wrap"><input placeholder="Search applications" aria-label="Search applications" value={search} onChange={e=>find(e.target.value)}/>
 {page!==1&&<select aria-label="Status" value={filter} onChange={e=>select(+e.target.value)}>{statuses.map((s,i)=><option value={i} key={s}>{s}</option>)}</select>}
 <button className="primary ml-auto" disabled={!!busy||!!error||!eligible.length} onClick={()=>open(eligible)}>Update All ({eligible.length})</button></header>
 {!visible.length&&!busy&&<p>No matching applications.</p>}
 {visible.map((r,i)=><article key={i}><b aria-label={p.source}>◈</b><div className="flex-1 min-w-0">{r.name}<small className="block">{r.id} · {r.version||'Unknown'} {r.target&&' → '+r.target}</small></div>
 {r.target?<><label><input type="checkbox" checked={excluded.includes(r.id)} onChange={()=>exclude(excluded.includes(r.id)?excluded.filter(x=>x!==r.id):[...excluded,r.id])}/> Exclude</label>
 <button disabled={!!busy||!!error||excluded.includes(r.id)} onClick={()=>open([r])}>Update</button></>:'Unknown'}</article>)}</>}
 </main></div>
}
createRoot(document.getElementById('root')!).render(<App/>)
