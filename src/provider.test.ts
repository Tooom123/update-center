import {test,expect} from 'vitest'
import {normalize,provider,queue} from './provider'
const row={id:'App.Editor',name:'Éditeur 日本語',version:'1',target:'2'}
test('localized records and duplicates',()=>expect(normalize([row,row])).toEqual([row]))
test('malformed output',()=>expect(()=>normalize([{id:1}])).toThrow())
test('missing desktop bridge',async()=>{await expect(provider(false).scan()).rejects.toThrow()})
test('failed update stops queue',async()=>{
 const results:string[]=[]
 await queue({...provider(true),async update(){throw Error('failed')}},[row,row],()=>false,()=>{},s=>results.push(s))
 expect(results).toEqual(['App.Editor · Error: failed'])
})
test('cancel remaining',async()=>{
 let count=0
 await queue({...provider(true),async update(){return 'ok'}},[row,row],()=>count>0,()=>{},()=>count++)
 expect(count).toBe(1)
})
