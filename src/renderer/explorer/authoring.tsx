import { useEffect, useRef, useState } from 'react';
import type { ModelConfig, ModelDefinition, ModelMetric, ModelTemplate, ScenarioDefinition } from '../../shared/explorer.ts';
import type { Objective } from '../../shared/learning.ts';
import type { AuthoredBlock } from '../../shared/content.ts';
import { Actions, Button, LoadingState, Notice, Select, TextArea, TextField } from '../ui/index.tsx';
import { ConfigForm, integer } from './configuration.tsx';
import { metricLabels, PreviewModel } from './model.tsx';
import './explorer.css';

function useTemplates(){
  const [templates,setTemplates]=useState<ModelTemplate[]>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const mounted=useRef(true);
  const load=async()=>{setBusy(true);setError('');try{const result=await window.praxis.listModelTemplates();if(mounted.current)setTemplates(result);}catch(e){if(mounted.current)setError(String(e));}finally{if(mounted.current)setBusy(false);}};
  useEffect(()=>{mounted.current=true;void load();return()=>{mounted.current=false;};},[]);
  return {templates,error,busy,load};
}
export function TemplatePicker({onAdd,onCancel}:{onAdd:(definition:ModelDefinition)=>void;onCancel:()=>void}){
  const {templates,error,busy,load}=useTemplates();
  const [selected,setSelected]=useState('');
  const template=templates?.find(t=>t.type===selected)??templates?.[0];
  return <div className="px-model-form"><h4>Registered model templates</h4>{error&&<Notice kind="error">{error}</Notice>}{busy&&!templates?<LoadingState>Loading templates…</LoadingState>:templates?.length?<><Select label="Model template" value={template?.type??''} options={templates.map(t=>({value:t.type,label:t.title}))} onChange={e=>setSelected(e.currentTarget.value)}/>{template&&<><p>{template.description}</p><p className="px-model-meta">{template.assumptions}</p></>}</>:!error?<p>No model templates available.</p>:null}
    <Actions>{template&&<Button variant="primary" disabled={busy} onClick={()=>onAdd(structuredClone(template.defaultDefinition))}>Add model block</Button>}{error&&<Button disabled={busy} onClick={()=>void load()}>Retry templates</Button>}<Button onClick={onCancel}>Cancel model selection</Button></Actions>
  </div>;
}
export function ModelDefinitionEditor({value,onChange}:{value:ModelDefinition;onChange:(definition:ModelDefinition)=>void}){
  const [preview,setPreview]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const alive=useRef(true),current=useRef(value);current.current=value;
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const apply=async(config:ModelConfig)=>{
    if(busy)return false;setBusy(true);setError('');setMessage('');const expected=current.current;
    try{const next={...expected,config};await window.praxis.previewExplorer(next,[]);
      if(!alive.current||current.current!==expected)return false;
      onChange(next);setPreview(false);setMessage('Model configuration validated and applied to draft.');return true;
    }catch(e){if(alive.current)setError(String(e));return false;}finally{if(alive.current)setBusy(false);}
  };
  return <div className="px-model-form">
    <TextField label="Model title" value={value.title} maxLength={200} disabled={busy} onChange={e=>{setPreview(false);setMessage('');onChange({...value,title:e.currentTarget.value});}}/>
    <TextArea label="Model explanation" value={value.description} rows={3} maxLength={4000} disabled={busy} onChange={e=>{setPreview(false);setMessage('');onChange({...value,description:e.currentTarget.value});}}/>
    <p className="px-model-meta">Registered type: {value.config.type} · schema {value.schemaVersion}. Input edits are applied only after native validation. Preview does not alter the draft or create a learner session.</p>
    <ConfigForm key={JSON.stringify(value.config)} value={value.config} label="Apply model configuration" onApply={apply} busy={busy}/>
    {error&&<Notice kind="error">{error}</Notice>}{message&&<Notice kind="success">{message}</Notice>}
    <Actions><Button disabled={busy} onClick={()=>setPreview(v=>!v)}>{preview?'Close configuration preview':'Preview model configuration'}</Button></Actions>
    {preview&&<PreviewModel key={JSON.stringify(value)} definition={value}/>}
  </div>;
}
export function ScenarioDefinitionEditor({value,blocks,objectives,onApply,onCancel}:{value?:ScenarioDefinition;blocks:AuthoredBlock[];objectives:Objective[];onApply:(scenario:ScenarioDefinition)=>void;onCancel?:()=>void}){
  const models=blocks.filter((b):b is Extract<AuthoredBlock,{type:'explorer'}>=>b.type==='explorer');
  const {templates,error,busy,load}=useTemplates();
  const [blockId,setBlockId]=useState(value?.blockId??models[0]?.id??'');
  const [objectiveId,setObjectiveId]=useState(value?.objectiveId??objectives[0]?.id??'');
  const [metric,setMetric]=useState<ModelMetric|''>(value?.metric??'');
  const [operator,setOperator]=useState<ScenarioDefinition['operator']>(value?.operator??'eq');
  const [raw,setRaw]=useState(String(value?.value??0)),[validation,setValidation]=useState('');
  const block=models.find(b=>b.id===blockId);
  const metrics=templates?.find(t=>t.type===block?.definition.config.type)?.metrics??[];
  const actualMetric=metric&&metrics.includes(metric)?metric:metrics[0];
  const apply=()=>{setValidation('');try{if(!block||!objectives.some(o=>o.id===objectiveId)||!actualMetric)throw Error('Choose an existing model, objective and supported metric.');const number=integer(raw,'Predicate value',Number.MIN_SAFE_INTEGER,Number.MAX_SAFE_INTEGER);onApply({id:value?.id??'scenario-'+crypto.randomUUID(),blockId,objectiveId,metric:actualMetric,operator,value:number});}catch(e){setValidation(String(e));}};
  return <div className="px-model-form"><p>Scenario tasks assess an explicit observed numeric metric from the authored model inputs. They record theory/observation evidence, not practical code mastery. Final Assessment remains question-based.</p>
    {error&&<Notice kind="error">{error}</Notice>}{busy&&!templates&&<LoadingState>Loading supported metrics…</LoadingState>}
    <Select label="Scenario model" value={blockId} disabled={busy} options={[{value:'',label:'Choose a model'},...models.map(b=>({value:b.id,label:b.definition.title}))]} onChange={e=>{setBlockId(e.currentTarget.value);setMetric('');}}/>
    <Select label="Scenario objective" value={objectiveId} options={[{value:'',label:'Choose an objective'},...objectives.map(o=>({value:o.id,label:o.text}))]} onChange={e=>setObjectiveId(e.currentTarget.value)}/>
    <Select label="Observation metric" value={actualMetric??''} disabled={!metrics.length||busy} options={[{value:'',label:'Choose supported metric'},...metrics.map(m=>({value:m,label:metricLabels[m]}))]} onChange={e=>setMetric(e.currentTarget.value as ModelMetric)}/>
    <Select label="Predicate operator" value={operator} options={[{value:'eq',label:'Equals'},{value:'lte',label:'At most'},{value:'gte',label:'At least'}]} onChange={e=>setOperator(e.currentTarget.value as ScenarioDefinition['operator'])}/>
    <TextField label="Predicate value" type="number" step={1} value={raw} onChange={e=>setRaw(e.currentTarget.value)}/>
    {validation&&<Notice kind="error">{validation}</Notice>}
    <Actions><Button variant="primary" disabled={busy||!block||!objectiveId||!actualMetric} onClick={apply}>{value?'Apply scenario configuration':'Add scenario task'}</Button>{error&&<Button onClick={()=>void load()}>Retry metrics</Button>}{onCancel&&<Button onClick={onCancel}>Cancel scenario creation</Button>}</Actions>
  </div>;
}
