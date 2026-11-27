'use strict';
// Developer smoke test on a local fixture. No Premiere project is modified.
const fs=require('fs'),path=require('path');
const Service=require('../extension/service');
async function main() {
  const root=path.resolve(__dirname,'..','extension');
  const fixture=path.resolve(__dirname,'..','.work','speech.wav');
  if(!fs.existsSync(fixture)) throw new Error('Önce .work/speech.wav yerel test kaydını oluştur.');
  const service=new Service(root,async()=>true,message=>console.log(message));
  const originalRun=service.runProcess.bind(service);
  const proof=[];
  service.runProcess=async(exe,args)=>{const r=await originalRun(exe,args);if(exe.endsWith('whisper-cli.exe'))proof.push(r.stderr);return r;};
  service.exportTracks=async()=>[fixture];
  const audio=require('../extension/core/audio');
  const info=audio.wavInfo(fs.readFileSync(fixture));
  const duration=info.bytes/(info.sampleRate*info.channels*2);
  const expected={fps:25,startFrame:250,endFrame:250+Math.ceil(duration*25),duration,key:'gpu-smoke-fixture',sequenceID:'fixture',sequenceName:'Fixture'};
  const result=await service.transcribe(expected,[0],'en',38,'gpu');
  if(result.device!=='gpu'||!result.captions.length)throw new Error('GPU transkripsiyonu tamamlanamadı.');
  fs.writeFileSync(path.resolve(__dirname,'..','.work','gpu-smoke-proof.json'),JSON.stringify({device:result.device,captions:result.captions,backendLog:proof},null,2));
  console.log(JSON.stringify({device:result.device,cueCount:result.captions.length,text:result.captions.map(c=>c.text).join(' ')}));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
