import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const src = p => readFileSync(new URL('../'+p,import.meta.url),'utf8');

test('legacy saves and network species preserve identity and use the new art',()=>{
  const api=vm.runInNewContext(src('actors.js')+'\nAtlasActors');
  for(const [species,old,art] of [[1,'Болотный дух','shadow'],[2,'Костяной гончий','skull'],[3,'Кристальный голем','wood'],[9,'Бамбуковая панда','panda'],[10,'Тленыш','zombie'],[11,'Кремнезуб','flint'],[12,'Жаломуха','fly']]){
    assert.equal(api.groundedKind({kind:'mob',species}),art);
    assert.equal(api.groundedKind({kind:'mob',name:old}),art);
  }
  assert.equal(api.groundedKind({kind:'shadow',name:'Nyx'}),null);
  for(const [species,art] of [[0,'zharokryl'],[4,'ugleglaz'],[5,'msharik'],[6,'cloverhorn'],[7,'shelesten'],[8,'kamnerog']])
    assert.equal(api.groundedKind({kind:'mob',species}),art);
});

test('each sheet has unique turns, all combat poses and stable portrait scale',()=>{
  const api=vm.runInNewContext(src('field-creature-data.js')+'\n'+src('field-creatures.js')+'\nAtlasFieldCreatures');
  assert.equal(vm.runInNewContext(src('field-creature-data.js')+'\nObject.keys(FieldCreatureFrames).length'),7);
  const defs=vm.runInNewContext(src('field-creature-data.js')+'\nFieldCreatureFrames');
  for(const [kind,d] of Object.entries(defs)){
    assert.equal(new Set(d.idle).size,8,kind);
    assert.equal(new Set(d.walk).size,4,kind);
    assert.ok(d.death.length>=3,kind);
    assert.equal(api.pick(kind,'idle',7,.05,true).key,api.pick(kind,'idle',7,.95,true).key,kind);
    assert.equal(api.pick(kind,'attack',7,.6,true).mirror,true,kind);
    let scaled=[];
    for(const state of ['idle','walk','attack','feint','hit','defend','death','alert']){
      for(const key of d[state]) assert.ok(d.frames[key],kind+' '+state+' '+key);
      if(state==='death')continue;
      for(const p of [.05,.32,.6,.91]){
        const v=api.pick(kind,state==='walk'?'crawl':state,7,p,true);
        const [, , w,h,x,y,landmark] = d.frames[v.key];
        assert.ok(x>=0&&x<=w&&y>=0&&y<=h+8,kind+' anchor');
        if(state!=='walk')scaled.push(v.scale*landmark);
        const ox=api.placement(d.frames[v.key],v.scale);
        assert.ok(ox-x*v.scale>=-37.1 && ox+(w-x)*v.scale<=37.1 && y*v.scale<=64.1,kind+' '+v.key);
      }
    }
    assert.ok(Math.max(...scaled)-Math.min(...scaled)<.01,kind);
  }
});
