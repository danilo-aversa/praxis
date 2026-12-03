import { useId } from 'react';
import { Disclosure } from '../ui/index.tsx';
export type DiagramNode={id:string;label:string};
export type DiagramEdge={from:string;to:string;label?:string};
type DiagramProps={nodes:readonly DiagramNode[];edges:readonly DiagramEdge[];description:string};
function Relationships({nodes,edges}:Pick<DiagramProps,'nodes'|'edges'>){
  const labels=new Map(nodes.map(n=>[n.id,n.label]));
  return <div><ul>{nodes.map(n=><li key={n.id}>{n.label}</li>)}</ul><ul>{edges.map((e,i)=><li key={i}>{labels.get(e.from)??e.from} → {labels.get(e.to)??e.to}{e.label?' — '+e.label:''}</li>)}</ul></div>;
}
function DiagramGraphic({nodes,edges,description}:DiagramProps){
  const titleId=useId(),descId=useId(),arrowId=useId();
  const positions=new Map(nodes.map((n,i)=>[n.id,{x:20+(i%3)*210,y:24+Math.floor(i/3)*116}]));
  const height=Math.ceil(nodes.length/3)*116+12;
  const paths=edges.flatMap((edge,i)=>{
    const a=positions.get(edge.from),b=positions.get(edge.to);
    if(!a||!b)return [];
    const ax=a.x+90,ay=a.y+30,bx=b.x+90,by=b.y+30;
    const dx=bx-ax,dy=by-ay,trim=Math.max(Math.abs(dx)/90,Math.abs(dy)/30);
    const d=trim?'M '+(ax+dx/trim)+' '+(ay+dy/trim)+' L '+(bx-dx/trim)+' '+(by-dy/trim):'M '+(a.x+180)+' '+(a.y+24)+' c 30 -40 30 55 0 25';
    return [{i,d}];
  });
  return (
    <div className="px-diagram-scroll" tabIndex={0} aria-label="Diagram graphic">
      <svg role="img" aria-labelledby={titleId+' '+descId} viewBox={'0 0 660 '+height}>
        <title id={titleId}>Diagram</title>
        <desc id={descId}>{description}</desc>
        <defs>
          <marker id={arrowId} markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto">
            <path d="M0 0 L6 3 L0 6Z" fill="currentColor"/>
          </marker>
        </defs>
        {paths.map(p=><path key={p.i} className="px-study-edge" d={p.d} markerEnd={'url(#'+arrowId+')'}/>)}
        {nodes.map(node=>{
          const p=positions.get(node.id)!;
          return <g key={node.id}><rect className="px-study-node" x={p.x} y={p.y} width="180" height="60" rx="3"/><text x={p.x+90} y={p.y+35} textAnchor="middle">{node.label}</text><title>{node.label}</title></g>;
        })}
      </svg>
    </div>
  );
}
/** Bounded declarative graph, with complete relationships available as text. */
export function Diagram(props:DiagramProps){
  const {nodes,edges,description}=props;
  const drawable=nodes.length>0&&nodes.length<=12&&edges.length<=24&&nodes.every(n=>n.label.length<=22);
  return (
    <figure className="px-study-diagram">
      {drawable ? <DiagramGraphic {...props}/> : null}
      <figcaption>{description}</figcaption>
      {drawable ? <Disclosure label="Diagram text alternative" defer><Relationships nodes={nodes} edges={edges}/></Disclosure> : <Relationships nodes={nodes} edges={edges}/>}
    </figure>
  );
}
