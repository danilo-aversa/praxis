import { build } from 'vite';
import { cp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const external = id => id === 'electron' || id.startsWith('node:');
for (const [part, format, extension] of [['main','es','mjs'],['preload','cjs','cjs']]) {
  await build({configFile:false, publicDir:false, build:{
    outDir:resolve('dist',part), emptyOutDir:true, minify:false, target:'node24',
    lib:{entry:resolve('src',part,'index.ts'),formats:[format],fileName:()=> 'index.'+extension},
    rollupOptions:{external}
  }});
}
await build({configFile:false,publicDir:false,build:{outDir:resolve('dist/main'),emptyOutDir:false,minify:false,target:'node24',lib:{entry:resolve('src/main/storage-worker.ts'),formats:['es'],fileName:()=> 'storage-worker.mjs'},rollupOptions:{external}}});
await build({configFile:false,root:resolve('src/renderer'),base:'./',plugins:[{name:'praxis-local-fonts',transformIndexHtml:{order:'pre',handler(){return [{tag:'link',attrs:{rel:'stylesheet',href:'/fonts.css'},injectTo:'head'}];}}}],build:{
  outDir:resolve('dist/renderer'),emptyOutDir:true,target:'chrome140'
}});
const licenses=resolve('dist/renderer/font-licenses');await mkdir(licenses,{recursive:true});
for(const name of ['space-grotesk','ibm-plex-sans','jetbrains-mono','noto-sans-jp'])await cp(resolve('node_modules/@fontsource',name,'LICENSE'),resolve(licenses,name+'.txt'));
