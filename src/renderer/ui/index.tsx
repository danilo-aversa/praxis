import { useEffect, useId, useState } from 'react';
import type { ButtonHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import './tokens.css';
import './components.css';

export const themeNames = ['Spectrum', 'Blueprint', 'Botanical', 'Graphite', 'Aurora'] as const;
export type ThemeName = typeof themeNames[number];
export type ThemeMode = 'system' | 'light' | 'dark';
export function useAppearance() {
  const [theme, setTheme] = useState<ThemeName>('Spectrum');
  const [mode, setMode] = useState<ThemeMode>('system');
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.mode = mode;
  }, [theme, mode]);
  return { theme, setTheme, mode, setMode };
}
export function Button({ variant = 'secondary', className = '', type = 'button', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'quiet' }) {
  return <button type={type} className={'px-button px-button--' + variant + ' ' + className} {...props}/>;
}
export function Select({ label, children, id, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { label: string }) {
  const generated = useId();
  const controlId = id ?? generated;
  return <label className="px-field" htmlFor={controlId}><span id={generated + "-label"}>{label}</span><select {...props} id={controlId} aria-labelledby={generated + "-label"}>{children}</select></label>;
}
export function AppearanceControls({ appearance }: { appearance: ReturnType<typeof useAppearance> }) {
  return <div className="px-fields">
    <Select label="Theme" value={appearance.theme} onChange={e => appearance.setTheme(e.currentTarget.value as ThemeName)}>{themeNames.map(name => <option key={name}>{name}</option>)}</Select>
    <Select label="Color mode" value={appearance.mode} onChange={e => appearance.setMode(e.currentTarget.value as ThemeMode)}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></Select>
  </div>;
}
export function Icon({ name }: { name: 'home' | 'settings' | 'folder' }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {name === 'home' ? <path d="M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z"/> : name === 'folder' ? <path d="M3 6h7l2 3h9v12H3z"/> : <><path d="M4 6h16M4 12h16M4 18h16"/><path d="M8 3v6m8 0v6m-6 0v6"/></>}
  </svg>;
}
export function AppFrame({ area, onNavigate, children }: { area?: 'home' | 'settings'; onNavigate?: (area: 'home' | 'settings') => void; children: ReactNode }) {
  return <div className="px-frame"><header className="px-header"><span className="px-mark" aria-hidden="true">P</span><h1>Praxis</h1></header>
    <div className="px-workspace">{area && onNavigate && <nav aria-label="Main navigation" className="px-activity">
      <Button variant="quiet" title="Home" aria-label="Home" aria-current={area === 'home' ? 'page' : undefined} onClick={() => onNavigate('home')}><Icon name="home"/></Button>
      <Button variant="quiet" title="Settings" aria-label="Settings" aria-current={area === 'settings' ? 'page' : undefined} onClick={() => onNavigate('settings')}><Icon name="settings"/></Button>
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
export function EmptyState({ children }: { children: ReactNode }) { return <section className="px-empty"><Icon name="folder"/><h2>Your library is empty</h2>{children}</section>; }
export function Content({ children, focused = false }: { children: ReactNode; focused?: boolean }) { return <div data-layout-anchor="main" className={focused ? "px-content px-content--focused" : "px-content"}>{children}</div>; }
export function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  return <details className="px-disclosure"><summary>{label}</summary><div className="px-disclosure-body">{children}</div></details>;
}
export function PathList({ paths }: { paths: Array<{ label: string; path: string; overridden?: boolean }> }) {
  return <dl className="px-path-list">{paths.map(item => <div key={item.label}><dt>{item.label}{item.overridden && <span> · Override</span>}</dt><dd><PathDisplay>{item.path}</PathDisplay></dd></div>)}</dl>;
}

export { Gallery } from './gallery.tsx';
