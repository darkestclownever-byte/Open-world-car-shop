// Repairs are staged and committed only after the final operation completes.
export const STEP_DURATION=1;
export const JOB_STEPS=['remove','bench','fit'];
export function beginJob(request,key){return {request,key,step:'remove',elapsed:0,running:false}}
export function startStep(job,station){if(job.running||job.step!==station||!JOB_STEPS.includes(station))return job;return {...job,running:true,elapsed:0}}
export function advanceJob(job,dt){if(!job.running)return job;const elapsed=Math.min(STEP_DURATION,job.elapsed+Math.max(0,Math.min(dt,.25)));if(elapsed<STEP_DURATION)return {...job,elapsed};const index=JOB_STEPS.indexOf(job.step);return {...job,step:index===JOB_STEPS.length-1?'done':JOB_STEPS[index+1],running:false,elapsed:0}}
export function jobDone(job){return job.step==='done'}
