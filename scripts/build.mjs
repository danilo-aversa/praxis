import { build } from 'vite';
import { resolve } from 'node:path';
const external = id => id === 'electron' || id.startsWith('node:');
for (const [part, format, extension] of [['main','es','mjs'],['preload','cjs','cjs']]) {
  await build({configFile:false, publicDir:false, build:{
    outDir:resolve('dist',part), emptyOutDir:true, minify:false, target:'node24',
    lib:{entry:resolve('src',part,'index.ts'),formats:[format],fileName:()=> 'index.'+extension},
    rollupOptions:{external}
  }});
}
await build({configFile:false,root:resolve('src/renderer'),base:'./',build:{
  outDir:resolve('dist/renderer'),emptyOutDir:true,target:'chrome140'
}});
