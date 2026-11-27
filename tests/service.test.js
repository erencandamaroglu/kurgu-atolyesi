'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Service = require('../extension/service');

function isolated() {
  const s = new Service(path.resolve(__dirname,'../extension'),async () => true,()=>{});
  const directory = fs.mkdtempSync(path.join(os.tmpdir(),'ka-device-test-'));
  s.cache = directory; s.legacyCache = null;
  s.exportTracks = async () => ['fixture.wav'];
  return { s, directory, cleanup: () => fs.rmSync(directory,{recursive:true,force:true}) };
}
const expected = { fps:25,startFrame:250,endFrame:325,duration:3,key:'device-test' };

test('GPU silence dispatch uses the native GPU worker, never the CPU energy implementation', async () => {
  const f=isolated();
  try {
    let executable;
    f.s.runProcess = async (exe,args) => {executable=exe;return {stdout:JSON.stringify({device:'gpu',backend:'Direct3D11',levels:Array(50).fill(-10).concat(Array(50).fill(-120),Array(50).fill(-10)),stepSeconds:.02,duration:3})};};
    const result = await f.s.analyze(expected,[0],{minimumMs:600,beforeMs:120,afterMs:180,thresholdDb:-40,automatic:false},'gpu');
    assert.match(executable,/ka-gpu-audio\.exe$/);assert.equal(result.device,'gpu');assert.equal(result.cuts.length,1);
  } finally {f.cleanup();}
});
test('GPU captions use CUDA executable and normalize actual whisper JSON times', async () => {
  const f=isolated();
  try {
    f.s.devices = async () => ({available:true,nvidia:true});
    f.s.runProcess = async (exe,args) => {
      assert.match(exe,/whisper-cli\.exe$/);
      assert.equal(args.includes('--no-gpu'),false);
      const prefix=args[args.indexOf('-of')+1];
      fs.writeFileSync(prefix+'.json',JSON.stringify({transcription:[{offsets:{from:250,to:1500},text:'İyi günler Türkiye.'}]}));
      return {stdout:'',stderr:'whisper_backend_init_gpu: using CUDA0 backend'};
    };
    const result=await f.s.transcribe(expected,[0],'tr',38,'gpu');
    assert.equal(result.device,'gpu');assert.equal(result.captions[0].start,10.25);assert.equal(result.captions[0].end,11.5);
  } finally {f.cleanup();}
});
test('GPU captions keep engine word times from tokens', async () => {
  const f=isolated();
  try {
    f.s.devices = async () => ({available:true,nvidia:true});
    f.s.runProcess = async (exe,args) => {
      assert.ok(args.includes('-ojf'));
      const prefix=args[args.indexOf('-of')+1];
      const tok=(text,from,to)=>({text,offsets:{from,to}});
      fs.writeFileSync(prefix+'.json',JSON.stringify({transcription:[{offsets:{from:0,to:2600},text:' Nazlanacak hiç',tokens:[tok('[_BEG_]',0,0),tok(' Naz',0,300),tok('lan',450,590),tok('acak',590,980),tok(' hiç',980,1260),tok('[_TT_130]',2600,2600)]}]}));
      return {stdout:'',stderr:'whisper_backend_init_gpu: using CUDA0 backend'};
    };
    const result=await f.s.transcribe(expected,[0],'tr',38,'gpu');
    const words=result.captions[0].words;
    assert.deepEqual(words.map(w=>w.text),['Nazlanacak','hiç']);
    assert.equal(words[1].start,10.98);
  } finally {f.cleanup();}
});
test('explicit GPU caption mode refuses silent CPU fallback', async () => {
  const f=isolated();
  try {
    f.s.devices=async()=>({available:true,nvidia:true});
    f.s.runProcess=async()=>({stdout:'',stderr:'using CPU backend'});
    await assert.rejects(()=>f.s.transcribe(expected,[0],'tr',38,'gpu'),/GPU kullanımı doğrulanamadı/);
  } finally {f.cleanup();}
});
test('unsupported GPU captions return a usable CPU choice instead of starting an unsupported engine', async () => {
  const f=isolated();
  try {
    f.s.devices=async()=>({available:true,nvidia:false});
    await assert.rejects(()=>f.s.transcribe(expected,[0],'tr',38,'gpu'),/NVIDIA CUDA/);
  } finally {f.cleanup();}
});
