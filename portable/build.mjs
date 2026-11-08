import{build}from'vite';import ts from'typescript';import{readFileSync,writeFileSync,mkdirSync}from'node:fs';
mkdirSync('portable-core',{recursive:true});
for(const name of ['engine','demo','validation','paper']){const text=readFileSync(`lib/${name}.ts`,'utf8');const out=ts.transpileModule(text,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText.replaceAll("'./engine'","'./engine.mjs'");writeFileSync(`portable-core/${name}.mjs`,out);}
await build({configFile:'portable/vite.config.mjs'});
// Bundle the only runtime library so the delivered prebuilt app needs no npm install.
await build({configFile:false,build:{lib:{entry:'lib/validation.ts',formats:['es'],fileName:()=> 'validation.mjs'},outDir:'portable-core',emptyOutDir:false}});
