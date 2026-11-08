import test from 'node:test';
import assert from 'node:assert/strict';
import {deploymentConfig,validateBackup} from '../portable/deployment.mjs';
test('Render domain and HTTPS origin are exact; trial storage is explicit',()=>{
 const d=deploymentConfig({RENDER_EXTERNAL_HOSTNAME:'weilan.onrender.com',CLOUD_TRIAL:'1'});
 assert.equal(d.publicHost,'weilan.onrender.com');assert.equal(d.publicOrigin,'https://weilan.onrender.com');assert.equal(d.ephemeral,true);
 assert.equal(deploymentConfig({}).ephemeral,false);
});
test('V5 backup supports all namespaces but rejects duplicates and malformed records',()=>{
 const records=['advanced-execution:a','lab-journal','lab-enabled','custom-scan:abc','scan-index:a','intelligence:samples:a','crypto-paper','calendar-data'].map(key=>({key,value:{example:true}}));
 assert.equal(validateBackup({format:'weilan-portable-v1',records}).length,records.length);
 assert.throws(()=>validateBackup({format:'weilan-portable-v1',records:[...records,records[0]]}));
 assert.throws(()=>validateBackup({format:'weilan-portable-v1',records:[{key:'bad\nkey',value:1}]}));
 assert.throws(()=>validateBackup({format:'other',records}));
});
