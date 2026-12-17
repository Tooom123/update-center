export type Item={id:string,name:string,version:string,target:string}
export type Provider={
 source:string
 scan():Promise<Item[]>
 update(item:Item):Promise<string>
 cancellation:'between'
}
export function normalize(data:unknown):Item[]{
 if(!Array.isArray(data)||data.some(r=>!r||['id','name','version','target'].some(k=>typeof r[k]!=='string')))throw Error('Invalid inventory')
 return [...new Map(data.map(r=>[JSON.stringify([r.id,r.name,r.version,r.target]),r])).values()]
}
export function provider(demo:boolean):Provider{
 if(demo){
  const rows=['Canvas','Orbit','Atlas','Studio'].map((name,i)=>({name,id:'Demo.'+name,version:'1.0',target:i<2?'2.0':''}))
  return {source:'Demo',cancellation:'between',scan:async()=>structuredClone(rows),async update(item){
   await new Promise(resolve=>setTimeout(resolve,800))
   Object.assign(rows.find(r=>r.id===item.id)!,{version:item.target,target:''})
   return 'Simulated success'
  }}
 }
 async function invoke<T>(command:string,args?:object):Promise<T>{
  const api=(window as any).__TAURI__?.core
  if(!api)throw Error('Windows desktop required. Use ?demo for simulation.')
  return api.invoke(command,args)
 }
 return {source:'WinGet',cancellation:'between',scan:()=>invoke<Item[]>('scan'),update:({id,target})=>invoke<string>('upgrade',{id,target})}
}
export async function queue(p:Provider,items:Item[],stop:()=>boolean,start:(s:string)=>void,record:(s:string)=>void){
 for(const item of items){
  if(stop())break
  start(item.name)
  let result:string
  try{result=await p.update(item)}
  catch(e){record(item.id+' · '+String(e));break}
  record(item.id+' → '+item.target+' · '+result)
  if(result==='Restart required')break
 }
}
