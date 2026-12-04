import { useEffect, useLayoutEffect, useId, useRef, useState } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { appearanceThemes } from '../../shared/desktop.ts';
import type { AppearancePreferences, AppearanceTheme } from '../../shared/desktop.ts';
import '../fonts.css';
import './tokens.css';
import './components.css';

export const themeNames = appearanceThemes;
export type ThemeName = AppearanceTheme;
export type ThemeMode = AppearancePreferences['mode'];
const defaultAppearance:AppearancePreferences={theme:'Spectrum',mode:'system',textScale:1,resourceSaver:false};
function useAppearanceTokens(value:AppearancePreferences) {
  useLayoutEffect(()=>{
    const root=document.documentElement;
    root.dataset.theme=value.theme;
    root.dataset.mode=value.mode;
    root.dataset.resourceSaver=String(value.resourceSaver);
    root.style.setProperty('--text-scale',String(value.textScale));
  },[value.theme,value.mode,value.resourceSaver,value.textScale]);
}
// Component Studio is intentionally independent of privileged application services.
export function useAppearance() {
  const [value,setValue]=useState<AppearancePreferences>(defaultAppearance);
  useAppearanceTokens(value);
  return {...value, setTheme:(theme:ThemeName)=>setValue(v=>({...v,theme})),setMode:(mode:ThemeMode)=>setValue(v=>({...v,mode})),setTextScale:(textScale:number)=>setValue(v=>({...v,textScale})),setResourceSaver:(resourceSaver:boolean)=>setValue(v=>({...v,resourceSaver}))};
}
export function usePersistentAppearance() {
  const [value,setValue]=useState<AppearancePreferences>(defaultAppearance);
  const [loaded,setLoaded]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const acknowledged=useRef(defaultAppearance);
  const sequence=useRef(0);
  const queue=useRef<Promise<void>>(Promise.resolve());
  useAppearanceTokens(value);
  useEffect(()=>{
    let active=true;
    void window.praxis.getAppearance().then(next=>{if(active){acknowledged.current=next;setValue(next);}}).catch(e=>{if(active)setError(String(e));}).finally(()=>{if(active)setLoaded(true);});
    return ()=>{active=false;};
  },[]);
  const patch=(change:Partial<AppearancePreferences>)=>{
    if(!loaded)return;
    const id=++sequence.current;
    setSaving(true);setError('');setValue(v=>({...v,...change}));
    queue.current=queue.current.then(async()=>{
      try{
        acknowledged.current=await window.praxis.setAppearance(change);
        if(id===sequence.current)setValue(acknowledged.current);
      }catch(e){if(id===sequence.current){setValue(acknowledged.current);setError('Appearance could not be saved: '+String(e));}}
      finally{if(id===sequence.current)setSaving(false);}
    });
  };
  return {...value, loaded,saving,error,setTheme:(theme:ThemeName)=>patch({theme}),setMode:(mode:ThemeMode)=>patch({mode}),setTextScale:(textScale:number)=>patch({textScale}),setResourceSaver:(resourceSaver:boolean)=>patch({resourceSaver})};
}
export function Button({ variant = 'secondary', className = '', type = 'button', busy, disabled, onClick, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'quiet'; busy?: boolean }) {
  return <button {...props} type={type} className={'px-button px-button--' + variant + ' ' + className} disabled={disabled} aria-busy={busy || undefined} aria-disabled={busy || disabled || undefined}
    onClick={e => { if (busy) { e.preventDefault(); return; } onClick?.(e); }}>
    {busy !== undefined && <span className="px-busy-slot" aria-hidden="true">{busy && <span className="px-spinner"/>}</span>}<span className="px-button-label">{children}</span>
  </button>;
}
export function Select({ label, children, options, id, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string; options?: ReadonlyArray<{value:string;label:string}> }) {
  const generated = useId();
  const controlId = id ?? generated;
  return <label className="px-field" htmlFor={controlId}><span id={generated + "-label"}>{label}</span><select {...props} id={controlId} aria-labelledby={generated + "-label"}>{options?.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}{children}</select></label>;
}
export function Switch({label,checked,onChange,disabled}:{label:string;checked:boolean;onChange:(value:boolean)=>void;disabled?:boolean}){
  return <label className="px-switch"><input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={e=>onChange(e.currentTarget.checked)}/><span className="px-switch-track" aria-hidden="true"/><span>{label}</span></label>;
}
export function TextField({ label, hint, error, id, ...props }: InputHTMLAttributes<HTMLInputElement> & {label: string; hint?: string; error?: string}) {
  const generated=useId();
  const controlId=id??generated;
  const describedBy=[props['aria-describedby'],hint?generated+'-hint':undefined,error?generated+'-error':undefined].filter(Boolean).join(' ');
  return <div className="px-field">
    <label htmlFor={controlId}>{label}</label>
    <input {...props} id={controlId} aria-invalid={error ? true : props['aria-invalid']} aria-describedby={describedBy || undefined}/>
    {hint && <span id={generated+'-hint'} className="px-field-hint">{hint}</span>}
    {error && <span id={generated+'-error'} className="px-field-error">{error}</span>}
  </div>;
}
/** Multiline native field for literal authored text; no rich HTML. */
export function TextArea({label,hint,error,id,...props}:TextareaHTMLAttributes<HTMLTextAreaElement>&{label:string;hint?:string;error?:string}){
  const generated=useId(),controlId=id??generated;
  const describedBy=[props['aria-describedby'],hint?generated+'-hint':undefined,error?generated+'-error':undefined].filter(Boolean).join(' ');
  return <div className="px-field"><label htmlFor={controlId}>{label}</label><textarea {...props} id={controlId} aria-invalid={error?true:props['aria-invalid']} aria-describedby={describedBy||undefined}/>{hint&&<span id={generated+'-hint'} className="px-field-hint">{hint}</span>}{error&&<span id={generated+'-error'} className="px-field-error">{error}</span>}</div>;
}
export function ConfirmDialog({open,title,children,confirmLabel='Confirm',cancelLabel='Cancel',onConfirm,onDismiss}: {open:boolean;title:string;children:ReactNode;confirmLabel?:string;cancelLabel?:string;onConfirm:()=>void;onDismiss:()=>void}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const titleId=useId();
  useLayoutEffect(()=>{
    const node=dialog.current;
    if(!node)return;
    if(open&&!node.open){node.showModal();node.querySelector<HTMLButtonElement>('.px-actions button')?.focus();}
    else if(!open&&node.open)node.close();
  },[open]);
  return <dialog ref={dialog} className="px-dialog" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();onDismiss();}}>
    <h2 id={titleId}>{title}</h2><div className="px-dialog-body" tabIndex={0}>{children}</div>
    <Actions><Button autoFocus onClick={onDismiss}>{cancelLabel}</Button><Button variant="primary" onClick={onConfirm}>{confirmLabel}</Button></Actions>
  </dialog>;
}
export function LoadingState({children='Loading…'}:{children?:ReactNode}) {
  return <div className="px-loading" role="status"><span className="px-spinner" aria-hidden="true"/>{children}</div>;
}
export function AppearanceControls({ appearance, children, extended=false }: { appearance: ReturnType<typeof useAppearance>; children?: ReactNode; extended?: boolean }) {
  return <div className="px-fields">
    <Select label="Theme" value={appearance.theme} onChange={e => appearance.setTheme(e.currentTarget.value as ThemeName)}>{themeNames.map(name => <option key={name}>{name}</option>)}</Select>
    <Select label="Color mode" value={appearance.mode} onChange={e => appearance.setMode(e.currentTarget.value as ThemeMode)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></Select>{extended&&<><Select label="Text scale" value={appearance.textScale} onChange={e=>appearance.setTextScale(Number(e.currentTarget.value))}>{[...new Set([.8,1,1.25,1.5,1.75,2,appearance.textScale])].sort((a,b)=>a-b).map(n=><option key={n} value={n}>{Math.round(n*100)}%</option>)}</Select><Switch label="Resource saver" checked={appearance.resourceSaver} onChange={appearance.setResourceSaver}/></>}{children}
  </div>;
}
export type NavigationArea='home'|'library'|'knowledge'|'search'|'profile'|'explorer'|'settings';
export function Icon({ name }: { name: NavigationArea|'folder' }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {name === 'home' ? <path d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"/> : name === 'knowledge' ? <><path d="M4 5h7v15H4zM13 5h7v15h-7z"/><path d="M6 9h3m6 0h3M6 13h3m6 0h3"/></> : name === 'search' ? <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></> : name === 'explorer' ? <><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="12" cy="19" r="2"/><path d="M7 6h10M6 8l5 9m7-9-5 9"/></> : name === 'profile' ? <><circle cx="12" cy="7.5" r="3.5"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2z"/></> : name === 'folder' ? <path d="M3 6h7l2 3h9v12H3z"/> : <><path d="M4 6h16M4 12h16M4 18h16"/><path d="M8 3v6m8 0v6m-6 0v6"/></>}
  </svg>;
}
export function AppFrame({ area, onNavigate, navigationDisabled = false, children }: { area?: NavigationArea; onNavigate?: (area: NavigationArea) => void; navigationDisabled?: boolean; children: ReactNode }) {
  return <div className="px-frame"><header className="px-header"><span className="px-mark" aria-hidden="true">P</span><h1>Praxis</h1></header>
    <div className="px-workspace">{area && onNavigate && <nav aria-label="Main navigation" className="px-activity" data-area={area}>
      <Button disabled={navigationDisabled} variant="quiet" title="Home" aria-label="Home" aria-current={area === 'home' ? 'page' : undefined} onClick={() => onNavigate('home')}><Icon name="home"/></Button>
      <Button disabled={navigationDisabled} variant="quiet" title="Library" aria-label="Library" aria-current={area === 'library' ? 'page' : undefined} onClick={() => onNavigate('library')}><Icon name="folder"/></Button>
      <Button disabled={navigationDisabled} variant="quiet" title="Knowledge Base" aria-label="Knowledge Base" aria-current={area==='knowledge'?'page':undefined} onClick={()=>onNavigate('knowledge')}><Icon name="knowledge"/></Button>
      <Button disabled={navigationDisabled} variant="quiet" title="Search" aria-label="Search" aria-current={area==='search'?'page':undefined} onClick={()=>onNavigate('search')}><Icon name="search"/></Button>
      <Button disabled={navigationDisabled} variant="quiet" title="Explorer" aria-label="Explorer" aria-current={area==='explorer'?'page':undefined} onClick={()=>onNavigate('explorer')}><Icon name="explorer"/></Button>
      <Button disabled={navigationDisabled} variant="quiet" title="Profile" aria-label="Profile" aria-current={area==='profile'?'page':undefined} onClick={()=>onNavigate('profile')}><Icon name="profile"/></Button>
      <Button disabled={navigationDisabled} variant="quiet" title="Settings" aria-label="Settings" aria-current={area === 'settings' ? 'page' : undefined} onClick={() => onNavigate('settings')}><Icon name="settings"/></Button>
    </nav>}<main className="px-main">{children}</main></div></div>;
}
export function PageHeading({ title, eyebrow, description, motif = 'dots', focused = false }: { title: string; eyebrow?: string; description?: string; motif?: 'dots' | 'grid' | 'circuit'; focused?: boolean }) {
  return <header className="px-page-heading"><div className={'px-motif px-motif--' + motif} aria-hidden="true">{motif === 'circuit' && <svg viewBox="0 0 180 120" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M0 22H42L58 38H112L135 15H180M0 58H30L57 85H106L137 54H180M0 102H48L63 117H148L163 102H180"/>{[[42,22],[112,38],[57,85],[106,85],[148,117]].map(([x,y])=><circle key={x+','+y} cx={x} cy={y} r="4" fill="currentColor"/>)}</svg>}</div><div data-layout-anchor="main" className={focused ? 'px-heading-inner px-heading-inner--focused' : 'px-heading-inner'}>{eyebrow && <p className="px-eyebrow">{eyebrow}</p>}<h2>{title}</h2>{description && <p>{description}</p>}</div></header>;
}
export function Panel({ title, children }: { title?: string; children: ReactNode }) {
  return <section className="px-panel" data-layout-group="">{title && <h3>{title}</h3>}{children}</section>;
}
export function Notice({ kind = 'info', children }: { kind?: 'info' | 'error' | 'success'; children: ReactNode }) {
  return <div className={'px-notice px-notice--' + kind} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}
export function PathDisplay({ children }: { children: string }) { return <code className="px-path">{children}</code>; }
export function Actions({ children }: { children: ReactNode }) { return <div className="px-actions" data-layout-group="">{children}</div>; }
export function EmptyState({ children, title = 'Your library is empty' }: { children?: ReactNode; title?: string }) { return <section className="px-empty"><Icon name="folder"/><h2>{title}</h2>{children}</section>; }
export function Content({ children, focused = false, stationary = false }: { children: ReactNode; focused?: boolean; stationary?: boolean }) { return <div data-layout-anchor="main" className={(focused ? "px-content px-content--focused" : "px-content")+(stationary?" px-content--stationary":"")}>{children}</div>; }
export function Disclosure({ label, children, defer = false }: { label: string; children: ReactNode; defer?: boolean }) {
  // Avoid mounting expensive optional content on every route entry. After
  // its first opening, keep the subtree mounted to preserve interaction state.
  const [opened,setOpened]=useState(false);
  return <details className="px-disclosure" onToggle={defer?event=>{if(event.currentTarget.open)setOpened(true);}:undefined}><summary>{label}</summary>{(!defer||opened)&&<div className="px-disclosure-body">{children}</div>}</details>;
}
export function PathList({ paths }: { paths: Array<{ label: string; path: string; overridden?: boolean }> }) {
  return <dl className="px-path-list">{paths.map(item => <div key={item.label}><dt>{item.label}{item.overridden && <span> · Override</span>}</dt><dd><PathDisplay>{item.path}</PathDisplay></dd></div>)}</dl>;
}



/** A single semantic question; the browser owns radio keyboard navigation. */
export function ChoiceGroup({label,choices,value,onChange,disabled=false}:{label:string;choices:ReadonlyArray<{id:string;label:string}>;value?:string;onChange:(id:string)=>void;disabled?:boolean}){
  const name=useId();
  return <fieldset className="px-choice-group" disabled={disabled}>
    <legend>{label}</legend>
    {choices.map(choice=><label key={choice.id} className="px-choice"><input type="radio" name={name} value={choice.id} checked={value===choice.id} onChange={()=>onChange(choice.id)}/><span>{choice.label}</span></label>)}
  </fieldset>;
}
/** A code example is always literal text, never an executable command. */
export function CodeExample({language,code}:{language?:string;code:string}){
  return <figure className="px-code-example">{language&&<figcaption>{language}</figcaption>}<pre tabIndex={0} aria-label={language?language+' code example':'Code example'}><code>{code}</code></pre></figure>;
}
export function CompletionLabel({completed,fullCompletion}:{completed:boolean;fullCompletion:boolean}){
  return <span className={'px-completion'+(completed?' px-completion--done':'')}>{fullCompletion?'Full Completion':completed?'Completed':'In progress'}</span>;
}

/** A native read-only indicator; values originate in the owning domain service. */
export function ProgressMeter({label,value,max=1,description}:{label:string;value:number;max?:number;description?:string}){
  const id=useId();
  return <div className="px-progress-meter"><label htmlFor={id}>{label}</label><progress id={id} value={value} max={max} aria-describedby={description?id+'-description':undefined}/>{description&&<span className="px-field-hint" id={id+'-description'}>{description}</span>}</div>;
}
