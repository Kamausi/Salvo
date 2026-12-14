"""Check a Pier 07 delivery against its original gameplay frames and session."""
import argparse
from collections import Counter
from fractions import Fraction
from hashlib import sha256
import json
import math
from pathlib import Path
import re
import subprocess


def require(condition, message):
    if not condition:
        raise ValueError(message)


def validate_session(session, events, *, archived=False):
    require((session['width'],session['height'])==(3840,2160),'Expected a native UHD capture')
    revision = '185' if archived else '187'
    require(session['three']==revision, f'Expected a Three.js r{revision} capture')
    fps = session['fps']
    require(fps > 0 and session['duration']==20 and session['frames']==fps*20,
            'Capture duration or sample count changed')
    result=session['result']
    require(result['won'] and result['done'] and result['hits']==result['total']==6,
            'Incomplete match')
    clock=[event['time'] for event in events]
    require(clock and all(math.isfinite(t) and 0<=t<=20 for t in clock) and clock==sorted(clock),
            'Gameplay events are missing or out of order')
    count=Counter(e['type'] for e in events)
    require(count['win']==1 and count['kill']==6 and count['step']>0 and count['reload']==1,
            'Event log does not describe the recorded take')
    end=next(e['time'] for e in events if e['type']=='win')
    require(abs(end-result['elapsed'])<1/60,'Completion time and event log disagree')
    return count


def inspect_movie(movie, session):
    probe=subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',movie])
    streams=json.loads(probe)['streams']
    video,=[s for s in streams if s['codec_type']=='video']
    audio,=[s for s in streams if s['codec_type']=='audio']
    require((video['width'], video['height'])==(session['width'],session['height']),
            'Encoded size changed')
    require(video['codec_name']=='h264' and video['pix_fmt']=='yuv420p'
            and video['color_space']=='bt709','Unsupported delivery format')
    require(int(video['nb_frames'])==session['frames'] and
            Fraction(video['avg_frame_rate'])==session['fps'],'Video cadence mismatch')
    require(audio['codec_name']=='aac' and audio['channels']==2 and
            int(audio['sample_rate'])==48000,'Expected the stereo 48 kHz mix')
    for stream in (audio,video):
        require(abs(float(stream['duration'])-20)<.025 and abs(float(stream['start_time']))<.025,
                'Stream timing mismatch')
    meter=subprocess.run(['ffmpeg','-nostdin','-hide_banner','-i',movie,'-vn',
                          '-af','ebur128=peak=true','-f','null','-'],
                         check=True,capture_output=True,text=True).stderr
    summary=meter.split('Summary:')[-1]
    peak=float(re.search(r'Peak:\s+([-0-9.]+) dBFS',summary)[1])
    loudness=float(re.search(r'I:\s+([-0-9.]+) LUFS',summary)[1])
    require(peak<=-1 and -21<=loudness<=-12,'Check encoded audio headroom or loudness')
    return {'video':'H.264 BT.709','audio':'AAC stereo 48 kHz',
            'truePeakDbTP':peak,'integratedLUFS':loudness,
            'sha256':sha256(movie.read_bytes()).hexdigest()}


def compare(directory, movie, session):
    # Convert the original canvas exports with the same full-to-limited range
    # and color matrix as capture.py. SSIM measures encode fidelity only.
    n=session['frames']
    frames=sorted(directory.glob('[0-9][0-9][0-9][0-9].jpg'))
    require([path.name for path in frames]==[f'{i:04d}.jpg' for i in range(n)],
            'Missing or additional source images')
    digests=[sha256(path.read_bytes()).digest() for path in frames]
    require(len(set(digests))==n,'Repeated canvas frame in the input sequence')
    result=subprocess.run(['ffmpeg','-nostdin','-v','error','-xerror','-filter_complex_threads','2',
        '-threads','2','-framerate',str(session['fps']),'-i',directory/'%04d.jpg',
        '-threads','2','-i',movie,'-filter_complex',
        '[0:v]scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p[raw];'
        '[raw][1:v]ssim=stats_file=-:shortest=1',
        '-an','-f','null','-'],check=True,capture_output=True,text=True)
    scores=[float(x) for x in re.findall(r'All:([0-9.]+)',result.stdout)]
    require(len(scores)==n,'Frame verification count mismatch')
    mean=sum(scores)/n
    require(min(scores)>.83 and mean>.91,'Inspect compression and synchronization')
    return {'comparedFrames':len(scores),'uniqueCanvasFrames':len(set(digests)),
            'frameSequenceSHA256':sha256(b''.join(digests)).hexdigest(),
            'meanSSIM':mean,'minimumSSIM':min(scores),
            'lowestFrame':scores.index(min(scores))}


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('directory',type=Path)
    cli.add_argument('movie',type=Path)
    cli.add_argument('--out',type=Path)
    cli.add_argument('--archived-r185', action='store_true', help='Check an original r185 recording')
    args=cli.parse_args()
    session=json.loads((args.directory/'session.json').read_text())
    events=json.loads((args.directory/'events.json').read_text())
    counts=validate_session(session,events,archived=args.archived_r185)
    metadata=inspect_movie(args.movie,session)
    report=compare(args.directory,args.movie,session)
    text=json.dumps(dict(**metadata,events=counts,**report),indent=2)
    print(text)
    if args.out:
        args.out.write_text(text+'\n')


if __name__=='__main__':
    main()
