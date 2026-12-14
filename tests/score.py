"""Moon Harbor, a 26-bar score. Generated oscillators only, stereo at 48 kHz."""
from pathlib import Path
import wave
import numpy as np

SR=48000
N=SR*52
tau=2*np.pi
def compose(file):
    song=np.zeros((N,2),dtype=np.float64)
    rand=np.random.default_rng(230187)
    def put(t,data,pan=0):
        start=int(t*SR)
        n=min(len(data),N-start)
        if n<=0:return
        angle=(1+pan)*np.pi/4
        song[start:start+n,0]+=data[:n]*np.cos(angle)
        song[start:start+n,1]+=data[:n]*np.sin(angle)
    def note(start,midi,duration,vol,voice='bell',pan=0):
        if not midi:return
        t=np.arange(round(duration*SR))/SR
        f=440*2**((midi-69)/12)
        p=tau*f*t
        fade=np.minimum(1,(duration-t)/min(.14,duration*.3))
        if voice=='bell':
            signal=np.sin(p)+.33*np.sin(2.005*p)*np.exp(-5*t)+.125*np.sin(3.99*p)*np.exp(-12*t)
            env=np.exp(-4*t/duration)*(1-np.exp(-360*t))
        elif voice=='pad':
            signal=.55*np.sin(p*1.0019)+.55*np.sin(p*.998)+.22*np.sin(p*2.004)+.09*np.sin(3*p)
            env=np.sin(np.minimum(1,t/.36)*np.pi/2)*np.minimum(1,(duration-t)/.8)**1.4
        elif voice=='bass':
            signal=np.sin(p)+.27*np.sin(2*p)+.14*np.sin(3*p)*np.exp(-2*t)
            env=(1-np.exp(-140*t))*np.exp(-1.35*t/duration)
        elif voice=='lead':
            p=p+.075*np.sin(tau*5.2*t)*np.minimum(1,t/.25)
            signal=np.sin(p)+.23*np.sin(2*p)+.23*np.sin(3*p)+.115*np.sin(5*p)+.046*np.sin(7*p)
            env=(1-np.exp(-110*t))*(.32+.68*np.exp(-3*t/duration))*np.minimum(1,(duration-t)/.15)
        elif voice=='chip':
            signal=np.sin(p)+.33*np.sin(3*p)+.19*np.sin(5*p)+.12*np.sin(7*p)
            env=np.minimum(1,t/.006)*np.exp(-4.3*t/duration)
        put(start,vol*signal*env*fade,pan)
    def drum(t0,name,gain):
        t=np.arange(int(SR*.49))/SR
        noise=rand.normal(size=len(t))
        if name=='kick':
            data=np.sin(tau*(47*t+2.5*(1-np.exp(-44*t))))*np.exp(-10*t)+noise*.04*np.exp(-230*t)
        elif name=='snap':
            data=(noise*.6+np.sin(2*np.pi*196*t)*.48)*np.exp(-21*t)+noise*.17*np.exp(-10*t)
        else:
            data=np.diff(noise,prepend=0)*np.exp(-74*t)*.3
        put(t0,data*gain*np.minimum(1,t/.001),.2 if name=='hat' else 0)
    def sweep(t0,t1,gain):
        t=np.arange(int((t1-t0)*SR))/SR
        z=rand.normal(size=len(t))
        z=np.convolve(z,np.ones(15)/15,'same')
        a=t/(t1-t0)
        put(t0,(z+.1*np.sin(tau*(131*t+468*t*t)))*gain*a*a*np.minimum(1,(1-a)*6))
    # Dmaj9, A/C#, Bm7, Gmaj9, Em7 and Asus.
    harmony=[
      (38,[54,57,61,64,69]),(37,[52,57,61,64,69]),(35,[54,57,59,62,66]),
      (31,[50,54,57,59,62]),(40,[52,55,59,62,66]),(33,[52,57,59,62,64]),
      (42,[54,57,61,66,69]),(33,[52,55,57,61,64])]
    seq=[0,3,2,6,3,4,0,5,2,3,7,2,6,3,4,5,7,0,1,2,3,4,5,7,3,0]
    melody=[
      [81,0,78,76,74,0,0,69],[71,0,74,78,0,76,74,0],
      [0,0,71,0,74,0,78,0],[0,0,73,0,69,0,0,0],[71,0,74,76,78,0,0,0],
      [79,0,78,76,0,71,74,0],[78,0,74,0,69,0,73,74],[76,0,0,0,0,0,0,0],
      [66,0,0,0,0,0,0,0],[67,0,71,74,78,0,74,0],[76,0,73,0,69,0,0,0],
      [71,0,74,0,78,0,0,81],[0,78,0,76,73,0,0,0],[74,0,78,79,81,0,0,0],
      [83,0,81,79,78,0,76,74],[76,0,0,0,0,0,0,0],[0,0,0,0,69,71,73,76],
      [81,0,78,76,74,0,0,69],[73,0,76,0,81,0,78,76],[78,0,74,71,0,74,78,0],
      [79,0,78,74,71,0,0,69],[71,0,74,76,79,0,78,74],[76,0,81,0,83,0,85,0],
      [88,0,85,81,76,0,0,73],[74,0,71,0,69,0,0,66],[74,0,0,0,0,0,0,0]]
    for bar,k in enumerate(seq):
        t=bar*2
        root,chord=harmony[k]
        quiet=bar in [0,1,8,15,16,24,25]
        for i,n in enumerate(chord[:4]):
            note(t+.026*i,n,2.62,.071,'pad',(i-1.5)*.43)
        if bar==25:
            note(t,root,1.98,.21,'bass')
        else:
            for d,len_,pitch in [(0,.81,root),(.85,.34,root+12),(1.25,.69,root+7)]:
                note(t+d,pitch,len_,.17 if quiet else .23,'bass')
        for i,index in enumerate([0,2,3,1,4,1,2,3]):
            if bar==25 and i>=4:break
            note(t+i*.25,chord[index]+12,.46,.083 if not quiet else .056,'bell',(-1)**i*.53)
            if 11<=bar<=14 or 17<=bar<23:
                note(t+i*.25+.125,chord[(index+1)%5],.22,.045,'chip',-.36)
        for i,pitch in enumerate(melody[bar]):
            if not pitch:continue
            j=i+1
            while j<8 and melody[bar][j]==0:j+=1
            duration=(j-i)*.25+.068
            note(t+i*.25,pitch,duration,.133 if bar<17 else .162,'lead' if not quiet else 'bell',-.12)
            note(t+i*.25+.011,pitch-12,duration,.038,'lead',.31)
        if not quiet:
            for j in ([0,3,5] if bar%2 else [0,4,7]):
                drum(t+j*.25,'kick',.295 if j==0 else .192)
            for j in [2,6]:drum(t+j*.25,'snap',.115)
            for j in range(8):drum(t+j*.25,'hat',.052 if j%2 else .032)
    # Short calls, locked to the cuts, the two echoes, the bridge and the beacon.
    for s,tones in [(0,[74,81,86]),(9.1,[79,83,86]),(14.39,[76,81,86]),(19.85,[79,83,86,90]),
                    (29.43,[76,79,83,88]),(33.83,[81,86]),(35.9,[86,90]),(38.33,[86,90,93]),
                    (40.4,[79,83,86,90]),(44.36,[81,86,88,93]),(50,[74,81,86,90])]:
        for j,p in enumerate(tones):
            note(s+j*.078,p,1.1,.107,'bell',-.35+j*.19)
    for cut in [4,10,16,22,32,34,44.467,48.5]:sweep(cut-.55,cut+.06,.22)
    for delay,level in [(.282,.128),(.383,.085),(.751,.06),(.9,.035)]:
        n=int(delay*SR)
        song[n:]+=level*song[:-n,::-1]
    sig=np.tanh(song*1.48)
    sig*=.88/np.max(np.abs(sig))
    fade=int(.69*SR)
    sig[-fade:]*=np.cos(np.linspace(0,np.pi/2,fade))[:,None]**2
    with wave.open(str(file),'wb') as out:
        out.setparams((2,2,SR,N,'NONE','not compressed'))
        out.writeframes((sig*32767).astype('<i2').tobytes())

if __name__=='__main__':compose(Path(__file__).resolve().parents[1]/'build'/'moon.wav')

