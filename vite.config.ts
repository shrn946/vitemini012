import {defineConfig} from 'vite'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
const offline=!existsSync('node_modules/recharts')
export default defineConfig({
 resolve:{alias:offline?{recharts:resolve('src/chartFallback.tsx'),stream:resolve('src/browserStream.ts')}:{}},
 plugins:[react(),tailwind()],
 worker:{format:'es'},
 build:{rollupOptions:{output:{manualChunks(id){
 if(id.includes('/node_modules/@supabase/'))return 'database'
 if(id.includes('/node_modules/recharts/'))return 'charts'
 }}}}
})