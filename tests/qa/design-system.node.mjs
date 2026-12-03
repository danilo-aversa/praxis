import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSource, checkCss } from './design-system.mjs';
const file='src/renderer/features/example.tsx';
const rules=source=>checkSource(file,source).map(f=>f.rule);
test('semantic layout, public primitives and token variables pass',()=>{
  assert.deepEqual(rules("import { Button } from '../ui'; export const X=()=> <main><h1>Title</h1><Button style={{color:'var(--text)'}}>OK</Button><svg><path d='M0 0'/></svg></main>"),[]);
});
test('raw controls and aliased React factory fail',()=>{
  assert.deepEqual(rules("import {createElement as el} from 'react'; const a=<button/>; const b=el('input');"),['raw-control','raw-control']);
});
test('private and replacement imports fail, including aliases',()=>{
  assert.deepEqual(rules("import {Button as B} from '../ui/components/Button'; import * as R from '@radix-ui/react-dialog';"),['private-ui-import','replacement-primitive']);
});
test('hardcoded inline and CSS tokens fail while library internals pass',()=>{
  assert.deepEqual(rules("const a=<div style={{color:'#abc',padding:12}}/>;"),['hardcoded-visual-token','hardcoded-visual-token']);
  assert.deepEqual(checkCss(file,'.x { color: #fff; padding: 8px; gap: var(--space); }').map(f=>f.rule),['hardcoded-css-token','hardcoded-css-token']);
  assert.deepEqual(checkSource('src/renderer/ui/Button.tsx','const b=<button/>'),[]);
});
test('invalid TSX is not silently accepted',()=>assert.ok(rules('const a=<button').includes('parse')));
