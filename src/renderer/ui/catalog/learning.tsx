import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Actions, AppFrame, AppearanceControls, Button, ChoiceGroup, CodeExample, CompletionLabel, Content, Notice, PageHeading, Panel, ProgressMeter, useAppearance } from '../index.tsx';
import { Observations, Sequence, StateGraph } from '../../explorer/visuals.tsx';
import { Diagram } from '../../learning/diagram.tsx';
import '../../learning/learning.css';
function Studio(){
  const appearance=useAppearance(),[answer,setAnswer]=useState<string>();
  const [submitted,setSubmitted]=useState(false);
  return <AppFrame><PageHeading title="Learning Component Studio" eyebrow="DEVELOPMENT / CATALOG"/><Content focused>
    <Panel title="Preview"><AppearanceControls appearance={appearance} extended/></Panel>
    <Panel title="Text and code"><p>Original synthetic display fixture. The code is a literal example, not a command.</p><CodeExample language="TypeScript" code={'const value = "<script>not executable</script>";\nconst '+('LongTechnicalIdentifier'.repeat(12))+' = 1;'}/></Panel>
    <Panel title="Diagram"><Diagram description="A comparison directs the search to one side of the sorted array." nodes={[{id:'a',label:'Compare midpoint'},{id:'b',label:'Lower half'},{id:'c',label:'Upper half'}]} edges={[{from:'a',to:'b',label:'Less than'},{from:'a',to:'c',label:'Greater than'}]}/></Panel>
    <Panel title="Read-only progress"><ProgressMeter label="Sample progress toward next level" value={0} description="0 of 100 XP"/><ProgressMeter label="Sample progress with long localized technical label" value={.55} description="55 of 100 XP"/><ProgressMeter label="Sample completed target" value={1} description="100 of 100 XP"/></Panel>
    <Panel title="Explorer visualization primitives"><p>Synthetic presentation-only fixture. State is supplied by a registered model in production.</p><Sequence label="Sequence state" items={[{id:'a',label:'2',state:'visited'},{id:'b',label:'4',state:'current'},{id:'c',label:'6',state:'excluded'},{id:'d',label:'8',state:'found'}]}/><Sequence label="Empty queue" items={[]}/><StateGraph label="Graph state" nodes={[{id:'a',label:'A',state:'visited'},{id:'b',label:'B',state:'current'},{id:'c',label:'C',state:'frontier'}]} edges={[{from:'a',to:'b'},{from:'a',to:'c'}]}/><Observations items={[{label:'Model comparisons',value:2},{label:'Observation',value:'Match at index 3'}]}/></Panel>
    <Panel title="Choice and result"><ChoiceGroup label="Which requirement supports binary search?" choices={[{id:'sorted',label:'The collection is sorted'},{id:'other',label:'The collection contains a deliberately long option label to verify accessible wrapping at 200 percent text scale.'}]} value={answer} onChange={v=>{setAnswer(v);setSubmitted(false);}}/><Actions><Button variant="primary" disabled={!answer} onClick={()=>setSubmitted(true)}>Preview submitted state</Button></Actions>{submitted&&<Notice>Presentation fixture: no grading or persisted completion.</Notice>}<CompletionLabel completed={false} fullCompletion={false}/><CompletionLabel completed fullCompletion={false}/><CompletionLabel completed fullCompletion/></Panel>
  </Content></AppFrame>;
}
createRoot(document.getElementById('root')!).render(<Studio/>);
