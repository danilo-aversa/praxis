import { expect, test } from 'vitest';
import { checkSource, checkCss } from './design-system.mjs';
const file='src/renderer/features/example.tsx';
const rules=source=>checkSource(file,source).map(f=>f.rule);
test('semantic layout, public primitives and token variables pass',()=>{
  expect(rules("import { Button } from '../ui'; export const X=()=> <main><h1>Title</h1><Button style={{color:'var(--text)'}}>OK</Button><svg><path d='M0 0'/></svg></main>")).toEqual([]);
});
test('raw controls and aliased React factory fail',()=>{
  expect(rules("import {createElement as el} from 'react'; const a=<button/>; const b=el('input');")).toEqual(['raw-control','raw-control']);
});
test('private and replacement imports fail, including aliases',()=>{
  expect(rules("import {Button as B} from '../ui/components/Button'; import * as R from '@radix-ui/react-dialog';")).toEqual(['private-ui-import','replacement-primitive']);
});
test('hardcoded inline and CSS tokens fail while library internals pass',()=>{
  expect(rules("const a=<div style={{color:'#abc',padding:12}}/>;")).toEqual(['hardcoded-visual-token','hardcoded-visual-token']);
  expect(checkCss(file,'.x { color: #fff; padding: 8px; gap: var(--space); }').map(f=>f.rule)).toEqual(['hardcoded-css-token','hardcoded-css-token']);
  expect(checkSource('src/renderer/ui/Button.tsx','const b=<button/>')).toEqual([]);
});
test('invalid TSX is not silently accepted',()=>expect(rules('const a=<button')).toContain('parse'));
