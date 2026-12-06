import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {chooseEntry} from '../src/platform.js';
import {publicFiles} from '../tools/public-files.mjs';

const desktop={secure:true,desktop:true,webgl:true};
const xr=supported=>({isSessionSupported:async mode=>{
  assert.equal(mode,'immersive-vr');
  return supported;
}});

test('native immersive VR wins on both a headset and a tethered desktop',async()=>{
  for(const fine of [true,false])
    assert.equal(await chooseEntry({...desktop,desktop:fine,xr:xr(true)}),'native');
});
test('a secure desktop can simulate without a headset or an XR API',async()=>{
  for(const api of [undefined,xr(false)])
    assert.equal(await chooseEntry({...desktop,xr:api}),'simulation');
});
test('touch-only, insecure, blocked and WebGL-less browsers can practice',async()=>{
  for(const patch of [{desktop:false},{secure:false,xr:xr(true)},{webgl:false},
    {xr:{isSessionSupported:async()=>{throw new Error('blocked');}}}])
    assert.equal(await chooseEntry({...desktop,...patch}),'practice');
});
test('the Pages bundle includes the pinned emulator, ZIP library and only public demo exports',async()=>{
  const js=await readFile(new URL('../vendor/iwer/iwer-2.9.2.js',import.meta.url));
  assert.equal(createHash('sha256').update(js).digest('hex'),'93d58d3fb6dfec36e8819b5eb3060e619c20efc1b4f2798e41f5c1d2d8d43e3f');
  const zipPath='vendor/jszip/jszip-3.10.1.min.js';
  assert.ok(publicFiles.includes(zipPath)&&publicFiles.includes('src/history-export.js'));
  const zip=await readFile(new URL('../'+zipPath,import.meta.url));
  assert.equal(createHash('sha256').update(zip).digest('hex'),'acc7e41455a80765b5fd9c7ee1b8078a6d160bbbca455aeae854de65c947d59e');
  assert.equal(new Set(publicFiles).size,publicFiles.length);
  for(const name of publicFiles){
    assert.doesNotMatch(name,/^(?:output|tools|tests|node_modules)\/|\.key$/);
    if(/\/session\.json$/.test(name)){
      const data=JSON.parse(await readFile(new URL('../'+name,import.meta.url)));
      assert.equal(data.meta.simulation.runtime,'IWER');
    }
  }
});
