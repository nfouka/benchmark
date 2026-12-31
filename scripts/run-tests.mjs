import { readdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const scriptsDir=path.join(root,'scripts');
const alone=new Set(['test-brightness.mjs','test-audio.mjs','test-nav.mjs']);
const files=(await readdir(scriptsDir)).filter((name)=>/^test-.*\.mjs$/.test(name)).sort();
if(!files.length)throw new Error('Aucun script de test trouvé');

function runTest(file){
  return new Promise((resolve)=>{
    const child=spawn(process.execPath,[path.join(scriptsDir,file)],{cwd:root,stdio:['ignore','pipe','pipe']});
    let output='';
    const collect=(chunk)=>{output=(output+chunk.toString()).slice(0,12000);};
    child.stdout.on('data',collect);
    child.stderr.on('data',collect);
    child.on('error',(error)=>{output+=` ${error.message}`;});
    child.on('close',(code)=>{
      const ok=code===0;
      const detail=output.replace(/\s+/g,' ').trim().slice(0,600);
      console.log(`${ok?'OK':'ÉCHEC'} ${file}${!ok&&detail?` — ${detail}`:''}`);
      resolve(ok);
    });
  });
}

let failed=false;
const special=files.filter((file)=>alone.has(file));
const regular=files.filter((file)=>!alone.has(file));
for(const file of special){
  if(!await runTest(file))failed=true;
}
for(let index=0;index<regular.length;index+=2){
  const results=await Promise.all(regular.slice(index,index+2).map(runTest));
  if(results.some((result)=>!result))failed=true;
}
if(failed)process.exitCode=1;
