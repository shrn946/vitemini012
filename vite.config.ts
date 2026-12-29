import {readFileSync} from 'node:fs'
import {parseEnv} from 'node:util'
import {defineConfig,type Plugin} from 'vite'
import {existsSync,writeFileSync} from 'node:fs'
import {heads,headTags} from './server/heads.ts'
import {homeBody,pageBody,plain,storyLinks,top,topicLinks,type Post} from './server/seo.ts'
import {t} from './src/words.ts'
import {resolve} from 'node:path'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
const offline=!existsSync('node_modules/recharts')
// `npm run dev` answers only these. Everything that changes Facebook or the connection stays on the live site.
const local=['whoami','status','find','draft','ideas','views']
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
// The live server builds the video pages. Here the video comes from the live page and is shown with the local code.
const live='https://theminigiggles.com'
const videos:Plugin={name:'local-videos',apply:'serve',configureServer(server){
 // The short list for the home page is cut from the live list with the local code.
 let saved:{at:number;body:Promise<any>}|undefined
 server.middlewares.use('/api/site',async(req,res,next)=>{
 if(!new URL(req.url||'/',live).searchParams.has('home'))return next()
 try{
 if(!saved||Date.now()-saved.at>6e4)saved={at:Date.now(),body:fetch(live+'/api/site',{signal:AbortSignal.timeout(20000)}).then(r=>{if(!r.ok)throw Error('The live list could not be read');return r.json()})}
 const {pictures:_,...all}=await saved.body,{homeOnly}=await server.ssrLoadModule('/server/public.ts')
 res.setHeader('Content-Type','application/json')
 res.end(JSON.stringify({...all,...homeOnly(all),at:Date.now()}))
 }catch(e){saved=undefined;next(e)}
 })
 server.middlewares.use('/video/',async(req,res,next)=>{
 try{
 const path='/video'+new URL(req.url||'/',live).pathname
 const r=await fetch(live+path,{signal:AbortSignal.timeout(20000)})
 const data=(await r.text()).match(/<script type="application\/json" id="watch">[\s\S]*?<\/script>/)?.[0]
 if(!r.ok||!data){res.statusCode=r.ok?502:r.status;return res.end('This video page could not be read from the live website.')}
 const page=readFileSync('index.html','utf8').replace('<div id="root"></div>',root=>root+data)
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.end(await server.transformIndexHtml(path,page))
 }catch(e){next(e)}
 })
}}
// Every main page gets a file of its own, with its own title, description and share picture. See vercel.json for their addresses.
const mark='<!--head-->'
const pages:Plugin={name:'page-heads',
 transformIndexHtml(html,ctx){return ctx.server?html.replace(mark,()=>headTags((ctx.originalUrl||'').split(/[?#]/)[0].slice(1))):html},
 async writeBundle(options){
 const html=readFileSync(resolve(options.dir!,'index.html'),'utf8')
 if(!html.includes(mark))throw Error('index.html has no place for the page titles')
 const root='<div id="root"></div>',name='MiniGiggles'
 if(!html.includes(root))throw Error('index.html has no place for the home page')
 // The list of videos is asked for at once, not only after the scripts have loaded.
 const feed=(page:string)=>`<link rel="preload" href="/api/site${page?'':'?home'}" as="fetch" crossorigin>`
 // The home page also gets its text, so it can be read before the scripts have run.
 // The newest videos of the live site, so the home page links to videos before any script runs. Without them it is built all the same.
 const newest:Post[]=await fetch(live+'/api/site?home',{signal:AbortSignal.timeout(20000)}).then(r=>r.json()).then(d=>d.videos.slice(0,8).filter((v:Post)=>v.page),()=>[])
 const fill=(body:string)=>html.replace(root,()=>'<div id="root">'+body+'</div>')
 const home=fill(homeBody(name,t('headline1')+' '+t('headline2'),t('tagline'),t('intro'),newest))
 const bodies:Record<string,string>={
 topics:pageBody(name,t('topicsTitle'),[t('topicsText')],topicLinks()),
 stories:pageBody(name,t('storiesTitle'),[t('storiesText')],storyLinks()),
 gallery:pageBody(name,t('gallery'),[t('galleryText')]),
 about:pageBody(name,t('aboutTitle',{name}),[t('about1',{name}),t('about2')],'<p><a href="/videos">All videos</a></p>'+topicLinks()),
 contact:pageBody(name,t('contactTitle'),[t('contactText')]),
 terms:pageBody(name,t('terms'),[heads.terms.about]),
 privacy:pageBody(name,t('privacy'),[heads.privacy.about])
 }
 for(const page of Object.keys(heads))if(page!=='videos')writeFileSync(resolve(options.dir!,(page||'index')+'.html'),(page?page==='login'?html:fill(bodies[page]||top(name)):home).replace(mark,()=>headTags(page)+(heads[page].hidden?'':feed(page))).replace('</head>',()=>(page==='login'?'':plain)+'</head>'))
 }}
export default defineConfig({
 resolve:{alias:offline?{recharts:resolve('src/chartFallback.tsx'),stream:resolve('src/browserStream.ts')}:{}},
 plugins:[react(),tailwind(),api,videos,pages],
 // The public video feed is borrowed from the live site.
 server:{proxy:Object.fromEntries(['/api/site','/api/contact','/picture/','/cover/','/clip/'].map(p=>[p,{target:live,changeOrigin:true}]))},
 worker:{format:'es'},
 // The video pages come from the server (server/seo.ts), so the names of the first script and stylesheet never change.
 build:{rollupOptions:{output:{entryFileNames:'assets/app.js',assetFileNames:a=>a.names?.includes('index.css')?'assets/app.css':'assets/[name]-[hash][extname]',manualChunks(id){
 if(id.includes('/node_modules/@supabase/'))return 'database'
 if(id.includes('/node_modules/recharts/'))return 'charts'
 }}}}
})