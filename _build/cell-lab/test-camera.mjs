import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../../models/city/camera-controls.js',import.meta.url),'utf8');
const {bindDragLook}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
class Target{style={};events={};addEventListener(n,f){this.events[n]=f;}removeEventListener(n){delete this.events[n];}emit(n,e){this.events[n]?.({button:0,pointerId:1,pointerType:'mouse',clientX:0,clientY:0,...e});}setPointerCapture(){throw new Error('Simulated unsupported capture');}}
const el=new Target(),pose={yaw:0,pitch:0};let blocked=false;const controls=bindDragLook(el,pose,()=>blocked);
el.emit('pointermove',{clientX:100});assert.equal(pose.yaw,0);el.emit('pointerdown',{});el.emit('pointermove',{clientX:100,clientY:50});assert.equal(pose.yaw,-.3);assert.equal(pose.pitch,-.15);el.emit('pointermove',{clientX:100,clientY:-10000});assert.equal(pose.pitch,1.2);el.emit('pointercancel',{});const saved={...pose};el.emit('pointermove',{clientX:200});assert.deepEqual(pose,saved);blocked=true;el.emit('pointerdown',{});el.emit('pointermove',{clientX:200});assert.deepEqual(pose,saved);blocked=false;el.emit('pointerdown',{pointerType:'touch'});el.emit('pointermove',{clientX:200,pointerType:'touch'});assert.deepEqual(pose,saved);controls.destroy();assert.equal(Object.keys(el.events).length,0);
console.log('Camera PASS: drag works without pointer lock/capture support; pitch clamps; cancel and overlays stop input; touch remains independent.');
