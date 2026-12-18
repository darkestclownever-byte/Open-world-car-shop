// Synthesized in-browser, no remote media or autoplay. Created on a user gesture.
export function createGameAudio(){
 let ctx,master,engine,gain,wind,muted=false;
 function ensure(){
  if(!ctx){const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;ctx=new AudioContext();master=ctx.createGain();master.gain.value=muted?0:.28;master.connect(ctx.destination);
   engine=ctx.createOscillator();engine.type='sawtooth';engine.frequency.value=42;
   const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=350;
   gain=ctx.createGain();gain.gain.value=0;engine.connect(filter).connect(gain).connect(master);engine.start();
   const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
   const noise=ctx.createBufferSource();noise.buffer=buffer;noise.loop=true;const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=280;wind=ctx.createGain();wind.gain.value=.004;noise.connect(low).connect(wind).connect(master);noise.start();
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }
 function tone(freq,duration,volume,type='sine'){if(!ctx||muted)return;const osc=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;osc.type=type;osc.frequency.setValueAtTime(freq,now);g.gain.setValueAtTime(volume,now);g.gain.exponentialRampToValueAtTime(.001,now+duration);osc.connect(g).connect(master);osc.start(now);osc.stop(now+duration)}
 return {start:ensure,update(speed,driving){if(!ctx)return;const now=ctx.currentTime;engine.frequency.setTargetAtTime(38+Math.abs(speed)*4,now,.1);gain.gain.setTargetAtTime(driving?.035+Math.min(Math.abs(speed)*.002,.05):0,now,.12);wind.gain.setTargetAtTime(driving?.004+Math.min(Math.abs(speed)*.0007,.018):0,now,.2)},collision(){tone(70,.16,.14,'triangle')},success(){tone(560,.12,.10);if(ctx)setTimeout(()=>tone(760,.2,.10),120)},toggle(){muted=!muted;if(ctx)master.gain.setTargetAtTime(muted?0:.28,ctx.currentTime,.03);return muted}};
}
