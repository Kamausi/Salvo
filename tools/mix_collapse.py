"""Replay a fixed camera's structural sound events through Classic's Web Audio bank."""
from base64 import b64decode
from hashlib import sha256
import subprocess


# A buffer source needs an absolute start time. The offline graph renders
# after scheduling, so advance the mixer's clock from the captured sim ticks.
# The game still chooses the voice, gain, filter, distance delay and panning.
MIX = """async ({events,seconds,eye,target})=>{
  const rate=48000, ctx=new OfflineAudioContext(2,Math.round(rate*seconds),rate);
  const bus=ctx.createGain(), delta=target.map((v,i)=>v-eye[i]);
  const length=Math.hypot(...delta), listener={x:eye[0],y:eye[1],z:eye[2]};
  ctx.listener.setPosition(...eye);
  ctx.listener.setOrientation(...delta.map(v=>v/length),0,1,0);
  bus.gain.value=.55;
  bus.connect(ctx.destination);
  const clock={currentTime:0,state:'running'};
  for(const key of ['createBufferSource','createBiquadFilter','createGain','createPanner'])
    clock[key]=ctx[key].bind(ctx);
  const bank=SalvoCombatAudio.create(clock,bus,RiposteFoley);
  for(const sound of new Set(events.map(e=>e.surface))){
    if(!await bank.prepare('impact',sound))throw Error('Failed to synthesize '+sound);
  }
  for(const e of events){
    if(!(e.time>=clock.currentTime&&e.time<seconds&&e.pos.every(Number.isFinite)))
      throw Error('Invalid fracture event time or position');
    clock.currentTime=e.time;
    const [x,y,z]=e.pos;
    const heard=bank.play('impact',e.surface,{listener,pos:{x,y,z},gain:e.gain,occlusion:e.occlusion});
    if(!heard)throw Error('Dropped '+e.surface+' at '+e.time);
  }
  const rendered=await ctx.startRendering();
  const samples=[rendered.getChannelData(0),rendered.getChannelData(1)];
  const pcm=new Int16Array(rendered.length*2);
  let peak=0,energy=0;
  for(let i=0;i<pcm.length;i++){
    const v=samples[i%2][i>>1];
    peak=Math.max(peak,Math.abs(v));
    energy+=v*v;
    pcm[i]=Math.round(32767*v);
  }
  if(!(peak>.0001&&peak<1))throw Error('Silent, clipped or invalid mix: '+peak);
  const bytes=new Uint8Array(pcm.buffer);
  let binary='';
  for(let i=0;i<bytes.length;i+=8192)
    binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return {raw:btoa(binary),rate,peak,rms:Math.sqrt(energy/pcm.length),...bank.stats};
}"""


def finish(page, out, events, seconds, eye, target):
    """Pair silent.mp4 with a stereo render using only the recorded callbacks."""
    payload = dict(events=events, seconds=seconds, eye=eye, target=target)
    result = page.evaluate(MIX, payload)
    pcm = b64decode(result.pop('raw'), validate=True)
    if len(pcm) != 4 * round(result['rate'] * seconds) or result['played'] != len(events):
        raise RuntimeError('Incomplete collapse audio')
    final = out/'collapse.mp4'
    subprocess.run([
        'ffmpeg', '-v', 'error', '-y', '-i', str(out/'silent.mp4'),
        '-f', 's16le', '-ar', str(result['rate']), '-ac', '2', '-i', 'pipe:0',
        '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', str(final),
    ], input=pcm, check=True)
    return dict(**result, pcmSha256=sha256(pcm).hexdigest(),
                filmSha256=sha256(final.read_bytes()).hexdigest())
