import { useId } from 'react';
import { Disclosure } from '../ui/index.tsx';
import './explorer.css';

export type StateItem={id:string;label:string;detail?:string;state?:'current'|'visited'|'frontier'|'excluded'|'found'};
const stateLabel:Record<NonNullable<StateItem['state']>,string>={current:'Current',visited:'Visited',frontier:'Frontier',excluded:'Outside interval',found:'Match'};

/** Native ordered sequence. State is supplied by the registered engine, never inferred here. */
export function Sequence({label,items,empty='Empty'}:{label:string;items:readonly StateItem[];empty?:string}){
  return <section className="px-model-sequence"><h4>{label}</h4>{items.length===0?<p>{empty}</p>:<ol aria-label={label} className="px-model-cells">{items.map((item,i)=><li key={item.id} data-state={item.state??'normal'}><span className="px-model-index">{i}</span><strong>{item.label}</strong>{item.state&&<span className="px-model-state">{stateLabel[item.state]}</span>}{item.detail&&<span className="px-model-meta">{item.detail}</span>}</li>)}</ol>}</section>;
}
export type StateEdge={from:string;to:string;label?:string};
export function StateGraph({label,nodes,edges}:{label:string;nodes:readonly StateItem[];edges:readonly StateEdge[]}){
  const arrowId=useId();
  // Graph layout is presentation only: edge traversal/order comes exclusively from the engine.
  const small=nodes.length<=4;
  const width=small?340:540,height=small?(nodes.length<=2?142:260):320;
  const positions=new Map(nodes.map((n,i)=>{const a=-Math.PI/2+i*2*Math.PI/nodes.length;return [n.id,small?{x:nodes.length===1?170:85+(i%2)*170,y:60+Math.floor(i/2)*118}:{x:270+205*Math.cos(a),y:158+105*Math.sin(a)}];}));
  const labels=new Map(nodes.map(n=>[n.id,n.label]));
  const drawable=nodes.length>0&&nodes.length<=12&&edges.length<=28&&nodes.every(n=>n.label.length<=5);
  return <figure className="px-model-graph"><figcaption>{label}</figcaption>{drawable&&<div className="px-model-graph-scroll" tabIndex={0} aria-label={label+' graphic'}><svg role="img" aria-label={label+' (see graph text for all states and edges)'} viewBox={'0 0 '+width+' '+height}><defs><marker id={arrowId} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6Z" fill="currentColor"/></marker></defs>{edges.map((e,i)=>{const a=positions.get(e.from),b=positions.get(e.to);if(!a||!b)return null;const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);const reciprocal=edges.some(other=>other.from===e.to&&other.to===e.from);const bend=reciprocal?22:0;const d=len?'M '+(a.x+dx*24/len)+' '+(a.y+dy*24/len)+' Q '+((a.x+b.x)/2-dy*bend/len)+' '+((a.y+b.y)/2+dx*bend/len)+' '+(b.x-dx*28/len)+' '+(b.y-dy*28/len):'M '+(a.x-15)+' '+(a.y-17)+' C '+(a.x-35)+' '+(a.y-50)+' '+(a.x+35)+' '+(a.y-50)+' '+(a.x+15)+' '+(a.y-17);return <path key={i} className="px-model-edge" d={d} markerEnd={'url(#'+arrowId+')'}/>;})}{nodes.map(n=>{const p=positions.get(n.id)!;return <g key={n.id} data-state={n.state??'normal'}><circle cx={p.x} cy={p.y} r="23"/><text x={p.x} y={p.y+4} textAnchor="middle">{n.label}</text>{n.state&&<text x={p.x} y={p.y+38} textAnchor="middle" className="px-model-graph-status">{stateLabel[n.state]}</text>}</g>;})}</svg></div>}
    {!drawable&&<p>Text view: the graph is too dense or its labels are too long for a clear diagram.</p>}
    <Disclosure label="Graph text alternative"><Sequence label="Nodes and state" items={nodes}/><ul className="px-model-edges">{edges.map((e,i)=><li key={i}>{labels.get(e.from)??e.from} → {labels.get(e.to)??e.to}{e.label?' · '+e.label:''}</li>)}</ul>{edges.length===0&&<p>No edges.</p>}</Disclosure>
  </figure>;
}
export function Observations({items}:{items:readonly {label:string;value:string|number}[]}){
  return <dl className="px-model-observations">{items.map((item,i)=><div key={i}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>;
}
