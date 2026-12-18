import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
test('Poly Haven downloader verifies source files and rejects unsafe inputs',()=>{
 const result=spawnSync('python3',['test/polyhaven_downloader_test.py'],{encoding:'utf8'});
 assert.equal(result.status,0,result.stderr||result.stdout||String(result.error));
});
