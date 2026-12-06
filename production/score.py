"""Render the original chapel score as two phase-aligned, looping stems."""
import ctypes as c
from ctypes.util import find_library
from pathlib import Path
import subprocess
import numpy as np
lib=c.CDLL(find_library('fluidsynth'))
def bind(name,result,*args):
 f=getattr(lib,name);f.restype=result;f.argtypes=args;return f
P=c.c_void_p;I=c.c_int;D=c.c_double;S=c.c_char_p
settings=bind('new_fluid_settings',P)()
bind('fluid_settings_setnum',I,P,S,D)(settings,b'synth.sample-rate',32000)
bind('fluid_settings_setnum',I,P,S,D)(settings,b'synth.gain',.65)
rate=32000
# 12 slow bars in D minor. A rising minor third is the signal answered by the viola.
beat=.54
roots=[38,38,34,36,43,41,33,33,38,34,36,33]
chords=[[50,57,65],[50,57,64],[46,53,62],[48,55,64],[50,55,62],[48,53,60],[45,52,62],[45,52,61],[50,57,65],[46,53,62],[48,55,64],[45,52,61]]
mel=[[62,65,64],[62],[57,60,62],[],[62,67,65],[64,60],[62,61],[57],[65,69,67],[65,62],[60,64,62],[61]]
asset=Path(__file__).resolve().parents[1]/'assets'/'audio'
for layer in ['vigil','iron']:
 synth=bind('new_fluid_synth',P,P)(settings);bind('fluid_synth_sfload',I,P,S,I)(synth,b'/usr/share/sounds/sf2/TimGM6mb.sf2',1)
 pg=bind('fluid_synth_program_change',I,P,I,I);cc=bind('fluid_synth_cc',I,P,I,I,I)
 for ch,prog in enumerate([42,48,41,46,43,47,45]):
  pg(synth,ch,prog);cc(synth,ch,10,[54,76,68,91,48,72,40][ch]);cc(synth,ch,91,63)
 events=[];span=6*len(roots)
 def note(ch,k,t,d,v):events.extend([(t,1,ch,k,v),(t+d,0,ch,k,0)])
 for repeat in range(2):
  for i,(root,triad,line) in enumerate(zip(roots,chords,mel)):
   t=repeat*span+6*i
   if layer=='vigil':
    note(0,root,t,5.82,51)
    for j,k in enumerate(triad):note(1,k,t+j*.09,5.72-j*.1,37+j*2)
    for j,k in enumerate(line):note(2,k,t+[.6,2.7,4.1][j],([2.0,1.32,1.65][j] if len(line)>1 else 3.7),59-j*3)
    if i in (1,4,7,10):note(3,triad[2]+12,t+4.45,.73,37)
   else:
    for j in (0,1.5,2.5,3,4.5,5.5):note(6,root+12+(7 if j in (2.5,5.5) else 0),t+j,.62,63 if j in (0,3) else 48)
    for j in ([0,3,5.3] if i%4==3 else [0,3]):note(5,root,t+j,.98,72 if j==0 else 53)
    note(4,root,t+.07,2.3,59)
 nframes=round(span*2*beat*rate);buf=np.zeros((nframes,2),dtype=np.int16);cursor=0
 write=bind('fluid_synth_write_s16',I,P,I,P,I,I,P,I,I)
 on=bind('fluid_synth_noteon',I,P,I,I,I);off=bind('fluid_synth_noteoff',I,P,I,I)
 for t,trigger,ch,k,v in sorted(events)+[(span*2,0,0,0,0)]:
  pos=min(nframes,round(t*beat*rate));ptr=buf.ctypes.data+cursor*4
  if pos>cursor:write(synth,pos-cursor,ptr,0,2,ptr,1,2)
  cursor=pos
  if trigger:on(synth,ch,k,v)
  else:off(synth,ch,k)
 samples=buf[nframes//2:].astype(np.float32);samples*=21000/max(1,np.max(np.abs(samples)))
 subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar',str(rate),'-ac','2','-i','-','-c:a','libvorbis','-q:a','3',str(asset/(layer+'.ogg'))],input=samples.astype('<i2').tobytes(),check=True)
