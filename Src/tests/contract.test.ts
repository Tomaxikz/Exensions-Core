import assert from 'node:assert/strict';
import test from 'node:test';
import type { ExtensionContext } from 'shared';
import type { AdminExtensionList } from '@/api/admin/extensions/getAdminExtensions.ts';
import type { ExtensionStatus } from '@/api/admin/extensions/manage/getExtensionStatus.ts';
import { CORE, published, registerSettings } from '../frontend/src/sdk/contract';
import { health } from '../frontend/src/sdk/inventory';
import { available, feedSchema } from '../frontend/src/releases';

const entry = { name:'Example', slug:'example', permission:'extensions.read', component:()=>null };
const context = (...extensions: unknown[]) => ({extensions}) as ExtensionContext;
test('missing, incompatible and inactive Core leave the fallback usable', () => {
  assert.equal(registerSettings(context(),entry),false);
  assert.equal(registerSettings(context({packageName:CORE}),entry),false);
  assert.equal(registerSettings(context({packageName:CORE,registerSettingsV1:()=>false}),entry),false);
  assert.equal(published('https://github.com/PLACEHOLDER_OWNER/core'),false);
});
test('registration preserves the guarded settings and existing permission', () => {
  const core = {packageName:CORE,registerSettingsV1:(arg: unknown)=>{assert.equal(arg,entry);return true}};
  assert.equal(registerSettings(context(core),entry),true);
});
test('inventory distinguishes staged, removed, disabled, failed and active extensions', () => {
  const item = {packageName:CORE};
  const list = {extensions:[item], disabled:[], pendingDisabled:[], failed:{}} as unknown as AdminExtensionList;
  const status = {pendingExtensions:[],removedExtensions:[]} as unknown as ExtensionStatus;
  assert.equal(health(CORE,list,status,true),'Ready');
  assert.equal(health(CORE,list,status,false),'Settings not registered');
  assert.equal(health(CORE,{...list,extensions:[]},status,false),'Not installed');
  assert.equal(health(CORE,{...list,failed:{[CORE]:'error'}},status,false),'Startup failed');
  assert.equal(health(CORE,{...list,disabled:[CORE],pendingDisabled:[CORE]},status,false),'Disabled');
  assert.equal(health(CORE,{...list,pendingDisabled:[CORE]},status,true),'Restart required');
  assert.equal(health(CORE,list,{...status,pendingExtensions:list.extensions},false),'Pending rebuild');
  assert.equal(health(CORE,list,{...status,removedExtensions:list.extensions},true),'Removal pending');
});
test('selects the newest compatible update and rejects invalid release data', () => {
  const base = {version:'1.5.0',panel:'^1.3.0',core:'^0.1.0',changelog:'New settings',url:'https://example.org/release'};
  const releases=[{...base,version:'2.0.0',core:'^1.0.0'},base,{...base,version:'1.9.0',panel:'^2.0.0'}];
  assert.equal(available(releases,'1.0.0','1.3.0','0.1.0')?.version,'1.5.0');
  assert.equal(available(releases,'1.5.0','1.3.0','0.1.0'),undefined);
  assert.equal(feedSchema.safeParse({packages:{[CORE]:[{...base,version:'oops'}]}}).success,false);
});

import { CapabilityRegistry } from '../frontend/src/capabilityRegistry';
import { FILE_EDITOR_CAPABILITY, getCapabilities, registerCapability } from '../frontend/src/sdk/capabilities';

test('file editors are optional and discoverable even when the host initialized first', () => {
  const registry = new CapabilityRegistry();
  const ctx = context({packageName: CORE, registerCapabilityV1: registry.register.bind(registry), getCapabilitiesV1: registry.list.bind(registry)});
  const editor = {id:'dev.example.ini', label:'INI', matches:(path:string)=>/\.ini$/i.test(path), component:()=>null};
  assert.deepEqual(getCapabilities(context(), FILE_EDITOR_CAPABILITY), []);
  assert.equal(registerCapability(context({packageName:CORE}), FILE_EDITOR_CAPABILITY, editor), false);
  assert.deepEqual(getCapabilities(ctx, FILE_EDITOR_CAPABILITY), []);
  assert.equal(registerCapability(ctx, FILE_EDITOR_CAPABILITY, editor), true);
  assert.equal(registerCapability(ctx, FILE_EDITOR_CAPABILITY, {...editor, label:'Duplicate'}), false);
  assert.equal(registry.register('another.host/widget/v1', editor), true);
  assert.equal(registry.register(FILE_EDITOR_CAPABILITY.key, {id:'malformed'}),true);
  const matches = getCapabilities(ctx, {...FILE_EDITOR_CAPABILITY}).filter(e=>e.matches('/config/settings.INI'));
  assert.deepEqual(matches,[editor]);
  matches.pop();
  assert.deepEqual(getCapabilities(ctx, FILE_EDITOR_CAPABILITY),[editor]);
});

import { PartRegistry } from '../frontend/src/partRegistry';
import { declarePartUse, definePart, FILE_EDITOR, getParts, providePart } from '../frontend/src/sdk/parts';

const partCore = (registry: PartRegistry) => ({
  packageName: CORE,
  providePartV2: registry.provide.bind(registry),
  getPartsV2: registry.list.bind(registry),
  usePartV2: registry.use.bind(registry),
  subscribePartsV2: registry.subscribe.bind(registry),
  partsVersionV2: registry.currentVersion.bind(registry),
});
const fileEditor = { matches: (path: string) => /\.ini$/i.test(path), component: () => null };

test('parts do nothing, without throwing, when Core or the other side is missing', () => {
  const provider = { id: 'dev.example.ini', label: 'INI', value: fileEditor };
  assert.equal(providePart(context(), FILE_EDITOR, provider), false);
  assert.equal(providePart(context({ packageName: CORE }), FILE_EDITOR, provider), false);
  assert.deepEqual(getParts(context(), FILE_EDITOR), []);
  assert.equal(declarePartUse(context(), FILE_EDITOR, 'dev.example.host'), false);
  const broken = { get extensions(): never { throw new Error('no context'); } } as unknown as ExtensionContext;
  assert.equal(providePart(broken, FILE_EDITOR, provider), false);
  assert.deepEqual(getParts(broken, FILE_EDITOR), []);
});

test('parts are shared through Core and checked on both sides', () => {
  const registry = new PartRegistry();
  const ctx = context(partCore(registry));
  let notified = 0;
  registry.subscribe(() => notified++);
  const provider = { id: 'dev.example.ini', label: 'INI', value: fileEditor };
  assert.equal(providePart(ctx, FILE_EDITOR, { ...provider, value: {} as never }), false);
  assert.equal(providePart(ctx, FILE_EDITOR, provider), true);
  assert.equal(providePart(ctx, FILE_EDITOR, provider), true);
  assert.equal(providePart(ctx, FILE_EDITOR, { ...provider, value: { ...fileEditor } }), false);
  assert.equal(registry.provide(FILE_EDITOR.key, undefined, { id: 'malformed', label: 'Bad', value: 1 }), true);
  assert.deepEqual(getParts(ctx, FILE_EDITOR), [provider]);
  assert.equal(declarePartUse(ctx, FILE_EDITOR, 'dev.example.host'), true);
  assert.equal(notified, 3);
  assert.equal(registry.currentVersion(), 3);
  const throwing = definePart(FILE_EDITOR.key, 'Throws', (value): value is never => { throw new Error(String(value)); });
  assert.deepEqual(getParts(ctx, throwing), []);
  assert.deepEqual(registry.describe(), [{
    key: FILE_EDITOR.key, title: 'File editors',
    providers: [{ id: 'dev.example.ini', label: 'INI' }, { id: 'malformed', label: 'Bad' }],
    users: ['dev.example.host'],
  }]);
});

test('parts and the first capability API see the same registrations', () => {
  const parts = new PartRegistry();
  const old = new CapabilityRegistry(parts);
  const oldCore = context({ packageName: CORE, registerCapabilityV1: old.register.bind(old), getCapabilitiesV1: old.list.bind(old) });
  const provider = { id: 'dev.example.ini', label: 'INI', value: fileEditor };
  assert.equal(providePart(oldCore, FILE_EDITOR, provider), true);
  assert.deepEqual(getParts(oldCore, FILE_EDITOR).map(({ id, label }) => [id, label]), [['dev.example.ini', 'INI']]);
  assert.equal(getCapabilities(oldCore, FILE_EDITOR_CAPABILITY).length, 1);
  assert.equal(getParts(context(partCore(parts)), FILE_EDITOR).length, 1);
});
