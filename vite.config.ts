import {readFileSync} from 'node:fs'
import {parseEnv} from 'node:util'
import {defineConfig,type Plugin} from 'vite'
import {existsSync,renameSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {execFile} from 'node:child_process'
import {changed,check,format,parse} from './server/textfile.ts'
import {write} from './server/writer.ts'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
const offline=!existsSync('node_modules/recharts')
// `npm run dev` answers only these. Everything that changes Facebook or the connection stays on the live site.
const local=['whoami','status','find','draft','ideas']
const api:Plugin={name:'local-api',apply:'serve',configureServer(server){
 // The file wins over keys saved in Windows, which may be older.
 if(existsSync('.env.local'))Object.assign(process.env,parseEnv(readFileSync('.env.local','utf8')))
 // The database client asks for a WebSocket, which Node 20 lacks and these actions never use.
 ;(globalThis as any).WebSocket??=class{}
 server.middlewares.use('/api/manage',async(req:any,res)=>{
 const reply=(status:number,error:string)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify({error}))}
 try{
 let text='';for await(const part of req){text+=part;if(text.length>1e6)return reply(413,'Request too large')}
 req.body=JSON.parse(text||'{}')
 if(!local.includes(req.body.action))return reply(400,'This works on the live site only.')
 await (await server.ssrLoadModule('/api/manage.ts')).default(req,res)
 }catch(e){console.error(e);if(!res.headersSent)reply(500,'The local server part failed. See the terminal.')}
 })
}}
// The Video SEO page. It changes one file of this project and nothing else; pushing the file puts it on the live site.
const file='server/texts.ts'
const texts:Plugin={name:'local-texts',apply:'serve',configureServer(server){
 server.middlewares.use('/api/texts',async(req:any,res)=>{
 const reply=(status:number,body:object)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body))}
 try{
 if(req.method==='POST'){
 // Another website open in the browser can only send this type after asking, and the server then says no.
 if(req.headers['content-type']!=='application/json')return reply(415,{error:'Wrong request type.'})
 let text='';for await(const part of req){text+=part;if(text.length>1e4)return reply(413,{error:'Request too large'})}
 const body=JSON.parse(text)
 if(!/^\d+_\d+$/.test(body.id))return reply(400,{error:'Unknown video.'})
 if(body.writer){
 // Only a suggestion for the boxes on the page. Nothing is saved here.
 try{return reply(200,{text:await write(String(body.writer),String(body.post||''),Object.entries(parse(readFileSync(file,'utf8'))).filter(([id])=>id!==body.id).slice(5,9).map(e=>e[1]))})}
 catch(e){return reply(502,{error:(e as Error).message})}
 }
 let entry
 try{entry=body.remove?undefined:check(body)}catch(e){return reply(400,{error:(e as Error).message})}
 const all=parse(readFileSync(file,'utf8'))
 if(!entry)delete all[body.id]
 // A new video goes first, like in the list.
 writeFileSync(file+'.tmp',format(entry&&!all[body.id]?{[body.id]:entry,...all}:entry?{...all,[body.id]:entry}:all))
 renameSync(file+'.tmp',file)
 }
 const diff=await new Promise<string>(done=>execFile('git',['diff','-U0','origin/main','--',file],{maxBuffer:1e8},(e,out)=>done(e?'':out)))
 reply(200,{texts:parse(readFileSync(file,'utf8')),waiting:changed(diff)})
 }catch(e){console.error(e);if(!res.headersSent)reply(500,{error:'The text file could not be read or saved. See the terminal.'})}
 })
}}
export default defineConfig({
 resolve:{alias:offline?{recharts:resolve('src/chartFallback.tsx'),stream:resolve('src/browserStream.ts')}:{}},
 plugins:[react(),tailwind(),api,texts],
 // The public video feed is borrowed from the live site.
 server:{proxy:{'/api/site':{target:'https://theminigiggles.com',changeOrigin:true}}},
 worker:{format:'es'},
 // The video pages come from the server (server/seo.ts), so the names of the first script and stylesheet never change.
 build:{rollupOptions:{output:{entryFileNames:'assets/app.js',assetFileNames:a=>a.names?.includes('index.css')?'assets/app.css':'assets/[name]-[hash][extname]',manualChunks(id){
 if(id.includes('/node_modules/@supabase/'))return 'database'
 if(id.includes('/node_modules/recharts/'))return 'charts'
 }}}}
})