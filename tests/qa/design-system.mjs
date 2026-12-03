import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { readFile, readdir } from 'node:fs/promises';
import { resolve, relative, dirname, extname, sep } from 'node:path';

// Use the parser already locked by Vite. Resolve from its dependency context (pnpm).
const requireFromVite = createRequire(import.meta.resolve('vite'));
const { parseSync } = await import(pathToFileURL(requireFromVite.resolve('rolldown/utils')).href);
const covered = new Set(['button','input','select','textarea','dialog','details','summary','a','option','optgroup']);
const replacement = /^(?:@radix-ui\/|@headlessui\/|@mui\/|@chakra-ui\/|antd(?:\/|$)|react-bootstrap(?:\/|$)|@ariakit\/|react-aria-components(?:\/|$)|@mantine\/)/;
const visual = /^(?:color|background(?:Color)?|border(?:Color|Radius|Width)?|boxShadow|font(?:Family|Size|Weight)|outline(?:Color|Width)?|padding(?:Top|Right|Bottom|Left)?|margin(?:Top|Right|Bottom|Left)?|gap|rowGap|columnGap|transition(?:Duration)?|animationDuration)$/;
const cssVisual = /^(?:color|background(?:-color)?|border(?:-color|-radius|-width)?|box-shadow|font(?:-family|-size|-weight)|outline(?:-color|-width)?|padding(?:-top|-right|-bottom|-left)?|margin(?:-top|-right|-bottom|-left)?|gap|row-gap|column-gap|transition(?:-duration)?|animation-duration)$/;
const safeValue = /^(?:0(?:px)?|transparent|inherit|initial|unset|currentColor|none|auto|var\(--[\w-]+\))$/i;
const root = 'src/renderer';
const publicEntry = root + '/ui';
const normalize = p => p.split(sep).join('/');
const literal = n => n?.type === 'Literal' ? n.value : n?.type === 'StringLiteral' || n?.type === 'NumericLiteral' ? n.value : undefined;
const propName = n => n?.name ?? literal(n);
function walk(n, fn) {
  if (!n || typeof n !== 'object') return;
  if (Array.isArray(n)) { for (const child of n) walk(child, fn); return; }
  if (typeof n.type === 'string') fn(n);
  for (const [k,v] of Object.entries(n)) if (!['loc','range','parent','comments'].includes(k)) walk(v,fn);
}
function uiPath(file, spec) {
  if (spec.startsWith('.')) return normalize(relative(process.cwd(),resolve(dirname(file),spec)));
  if (spec === '@/ui' || spec.startsWith('@/ui/')) return root + spec.slice(1);
  return spec;
}
export function checkSource(file, source) {
  file = normalize(file);
  if (file.startsWith(publicEntry + '/')) return [];
  const diagnostics = [];
  const report = (node, rule, detail) => diagnostics.push({file,line:source.slice(0,node.start ?? 0).split('\n').length,rule,detail});
  const result = parseSync(file,source);
  if (result.errors.length) return result.errors.map(e=>({file,line:1,rule:'parse',detail:e.message ?? String(e)}));
  const ast = result.program;
  const reactFactories = new Set(), reactNamespaces = new Set();
  function checkImport(n,spec) {
    if(typeof spec !== 'string') return;
    if (replacement.test(spec)) report(n,'replacement-primitive',spec);
    const target = uiPath(file,spec);
    if(target.startsWith(publicEntry+'/') && !/^src\/renderer\/ui\/index(?:\.[cm]?[jt]sx?)?$/.test(target))
      report(n,'private-ui-import',spec);
  }
  walk(ast,n=>{
    if(n.type==='ImportDeclaration'){
      const spec=literal(n.source);
      if(spec==='react') for(const s of n.specifiers??[]){
        if(s.type==='ImportNamespaceSpecifier'||s.type==='ImportDefaultSpecifier') reactNamespaces.add(s.local.name);
        if(s.type==='ImportSpecifier'&&propName(s.imported)==='createElement') reactFactories.add(s.local.name);
      }
    }
  });
  function checkStyle(node) {
    if(node?.type!=='ObjectExpression') return;
    for(const p of node.properties??[]) {
      const key=propName(p.key);
      const value=literal(p.value);
      if(visual.test(key??'') && (typeof value==='number'||typeof value==='string') && !safeValue.test(String(value)))
        report(p,'hardcoded-visual-token',key+': '+value);
    }
  }
  walk(ast,n=>{
    if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration','ImportExpression'].includes(n.type)) checkImport(n,literal(n.source));
    if(n.type==='JSXOpeningElement'){
      const name=n.name?.name;
      if(covered.has(name)) report(n,'raw-control',name);
      for(const a of n.attributes??[]) if(a.type==='JSXAttribute'&&a.name?.name==='style') checkStyle(a.value?.expression);
    }
    if(n.type==='CallExpression'){
      const c=n.callee;
      if(c?.type==='Identifier'&&c.name==='require') checkImport(n,literal(n.arguments?.[0]));
      if((c?.type==='Identifier'&&reactFactories.has(c.name))||
         (c?.type==='MemberExpression'&&reactNamespaces.has(c.object?.name)&&propName(c.property)==='createElement')){
        const name=literal(n.arguments?.[0]);
        if(covered.has(name)) report(n,'raw-control',name);
        const props=n.arguments?.[1];
        if(props?.type==='ObjectExpression') for(const p of props.properties??[]) if(propName(p.key)==='style') checkStyle(p.value);
      }
    }
  });
  return diagnostics;
}
// CSS declaration check: deliberately limited to literal values on visual properties.
export function checkCss(file,source){
  file=normalize(file);
  if(file.startsWith(publicEntry+'/')) return [];
  const out=[];
  const cleaned=source.replace(/\/\*[\s\S]*?\*\//g,m=>m.replace(/[^\n]/g,' '));
  for(const m of cleaned.matchAll(/(?:^|[;{])\s*([a-z-]+)\s*:\s*([^;}]+)/g)){
    const [,key,value]=m;
    const v=value.trim();
    if(cssVisual.test(key)&&!safeValue.test(v)&&!v.includes('var(--')&&/(#[\da-f]{3,8}\b|\b(?:rgb|hsl)a?\(|\d+(?:\.\d+)?(?:px|rem|em|ms|s)\b|^[a-z]+$)/i.test(v))
      out.push({file,line:cleaned.slice(0,m.index).split('\n').length,rule:'hardcoded-css-token',detail:key+': '+v});
  }
  return out;
}
export async function scanRenderer(dir=root){
  const out=[];
  async function visit(folder){
    for(const entry of await readdir(folder,{withFileTypes:true})){
      const path=folder+'/'+entry.name;
      if(entry.isDirectory()) await visit(path);
      else if(entry.isFile()&&/\.[cm]?[jt]sx?$|\.css$/.test(entry.name)){
        const source=await readFile(path,'utf8');
        out.push(...(extname(path)==='.css'?checkCss(path,source):checkSource(path,source)));
      }
    }
  }
  await visit(dir);
  return out;
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const findings=await scanRenderer();
  for(const f of findings) console.error(f.file+':'+f.line+' ['+f.rule+'] '+f.detail);
  console.log('Design-system findings: '+findings.length);
  if(findings.length) process.exitCode=1;
}
