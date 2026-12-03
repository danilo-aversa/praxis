// Runs inside Chromium via page.evaluate(auditLayout). No dependencies or network.
export function auditLayout() {
  const issues=[];
  const root=document.documentElement;
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
  const px=v=>Number.parseFloat(v)||0;
  const visible=e=>{
    const r=rect(e),s=getComputedStyle(e);
    return r.width>0&&r.height>0&&s.visibility==='visible'&&s.display!=='none'&&s.opacity!=='0'&&!e.closest('[hidden],[aria-hidden="true"]');
  };
  const id=e=>e.id?'#'+e.id:e.tagName.toLowerCase()+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\s+/).join('.'):'');
  const add=(code,severity,e,observed,threshold)=>issues.push({code,severity,element:id(e),bounds:rect(e),observed,threshold});
  if(root.scrollWidth>root.clientWidth+1)add('document-overflow','error',root,root.scrollWidth-root.clientWidth,1);
  const scope=document.querySelector('main')||document.body;
  const controls=[...document.querySelectorAll('button,input,select,textarea,summary,a[href],[role="button"],[role="tab"]')].filter(visible);
  for(const e of controls){
    const r=rect(e);
    if(r.width<24||r.height<24)add('small-target','warning',e,Math.min(r.width,r.height),24);
    if(e.scrollWidth>e.clientWidth+2&&e.tagName==='BUTTON')add('clipped-control','error',e,e.scrollWidth-e.clientWidth,2);
    if(e.tagName==='BUTTON'&&(e.innerText||'').trim()&&r.width>320){const range=document.createRange();range.selectNodeContents(e);const textWidth=range.getBoundingClientRect().width;if(textWidth>0&&textWidth/r.width<.22)add('oversized-control','warning',e,Math.round(textWidth/r.width*100),22);}
  }
  for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
    const a=controls[i],b=controls[j];
    if(a.parentElement!==b.parentElement||a.contains(b)||b.contains(a))continue;
    const sameNav=Boolean(a.closest('nav')&&a.closest('nav')===b.closest('nav')); // contiguous nav targets are intentional; overlap is not
    const x=rect(a),y=rect(b);
    const ox=Math.min(x.right,y.right)-Math.max(x.x,y.x),oy=Math.min(x.bottom,y.bottom)-Math.max(x.y,y.y);
    if(ox>2&&oy>2)add('overlapping-controls','error',a,{other:id(b),intersection:[ox,oy]},2);
    else if(!sameNav&&((ox>8&&oy<=0&&oy>-4)||(oy>8&&ox<=0&&ox>-4)))add('crowded-controls','warning',a,{other:id(b),gap:Math.max(-ox,-oy)},4);
  }
  const outlined=e=>{const s=getComputedStyle(e);return ['Top','Right','Bottom','Left'].every(side=>px(s['border'+side+'Width'])>=1&&s['border'+side+'Style']!=='none'&&s['border'+side+'Color']!=='transparent'&&s['border'+side+'Color']!=='rgba(0, 0, 0, 0)');};
  const containers=[...scope.querySelectorAll('section,article,fieldset,div')].filter(e=>visible(e)&&e.children.length&&outlined(e));
  for(const e of containers){
    const ancestors=containers.filter(a=>a!==e&&a.contains(e));
    if(ancestors.length>=1)add('nested-outlines','warning',e,{depth:ancestors.length+1,outer:id(ancestors.at(-1))},1);
  }
  for(const e of scope.querySelectorAll('[data-layout-group]')){
    if(!visible(e))continue;
    const children=[...e.children].filter(visible).filter(c=>getComputedStyle(c).position!=='absolute');
    if(children.length<2)continue;
    const s=getComputedStyle(e),r=rect(e);
    const axis=s.display.includes('flex')&&s.flexDirection.startsWith('row')?'horizontal':'vertical';
    const boxes=children.map(rect);
    if(axis==='vertical'&&s.alignItems!=='center'&&s.alignItems!=='end'&&s.alignItems!=='flex-end'){
      const aligned=children.filter(c=>['auto','normal','stretch','start','flex-start'].includes(getComputedStyle(c).alignSelf));
      if(aligned.length>=3){const xs=aligned.map(c=>rect(c).x);const drift=Math.max(...xs)-Math.min(...xs);if(drift>8)add('misaligned-group','warning',e,Math.round(drift),8);}
    }
    // Compare adjacent children only when they overlap on the perpendicular axis.
    for(let i=1;i<boxes.length;i++){
      const a=boxes[i-1],b=boxes[i];
      const same=axis==='horizontal'?Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)>4:Math.min(a.right,b.right)-Math.max(a.x,b.x)>4;
      if(!same)continue;
      const gap=axis==='horizontal'?b.x-a.right:b.y-a.bottom;
      if(gap>=0&&gap<4)add('compressed-group','warning',children[i],gap,4);
      if(gap>64)add('excessive-group-gap','warning',children[i],gap,64);
    }
    const left=Math.min(...boxes.map(v=>v.x)),right=Math.max(...boxes.map(v=>v.right)),top=Math.min(...boxes.map(v=>v.y)),bottom=Math.max(...boxes.map(v=>v.bottom));
    if(outlined(e)&&Math.min(left-r.x,r.right-right,top-r.y,r.bottom-bottom)<6)add('tight-outlined-container','warning',e,Math.min(left-r.x,r.right-right,top-r.y,r.bottom-bottom),6);
    // Only explicit bounded groups: do not penalize empty states or broad application canvases.
    if(r.height>=200&&r.width>=300&&((right-left)*(bottom-top))/(r.width*r.height)<.3)add('sparse-group','warning',e,Number((((right-left)*(bottom-top))/(r.width*r.height)).toFixed(2)),.3);
  }
  const anchors=new Map();
  for(const e of scope.querySelectorAll('[data-layout-anchor]')){
    if(!visible(e))continue;
    const key=e.getAttribute('data-layout-anchor');
    const x=rect(e).x+px(getComputedStyle(e).paddingLeft)+px(getComputedStyle(e).borderLeftWidth);
    if(anchors.has(key)&&Math.abs(anchors.get(key).x-x)>4)add('grid-anchor-drift','warning',e,{other:anchors.get(key).id,delta:Math.round(Math.abs(anchors.get(key).x-x))},4);
    else if(!anchors.has(key))anchors.set(key,{x,id:id(e)});
  }
  const textSeen=new Map();
  for(const e of scope.querySelectorAll('p,h1,h2,h3,h4,label')){
    if(!visible(e))continue;
    const t=(e.innerText||'').trim().replace(/\s+/g,' ');
    if(!t)continue;
    if(e.tagName==='P'&&/\b(?:click|press|use)\s+(?:the|this)\s+(?:[\w-]+\s+){0,4}button\b|\b(?:clicca|premi|usa)\s+(?:il|questo)\s+(?:pulsante|tasto)\b/i.test(t))add('instructional-copy','warning',e,{characters:t.length},'review necessity');
    if(t.length>=100&&e.tagName==='P'){
      const font=px(getComputedStyle(e).fontSize);
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      if(ctx&&font>0){const style=getComputedStyle(e);ctx.font=style.fontSize+' '+style.fontFamily;const sample='The quick brown fox jumps over the lazy dog. 0123456789';const avg=ctx.measureText(sample).width/sample.length;const estimate=rect(e).width/avg;if(estimate>85)add('wide-prose','warning',e,Math.round(estimate),85);}
    }
    if(t.length>=20){const k=t.toLowerCase();if(textSeen.has(k))add('repeated-copy','warning',e,{other:textSeen.get(k),characters:t.length},1);else textSeen.set(k,id(e));}
  }
  const visibleTextBlocks=[...scope.querySelectorAll('p,h1,h2,h3,h4,label,dt,dd')].filter(visible).length;
  const report={viewport:{width:root.clientWidth,height:root.clientHeight},counts:{controls:controls.length,textBlocks:visibleTextBlocks,outlinedContainers:containers.length,errors:issues.filter(x=>x.severity==='error').length,warnings:issues.filter(x=>x.severity==='warning').length},issues};
  return report;
}
