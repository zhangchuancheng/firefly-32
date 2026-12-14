"""Render the real emulators at fixed frame times and mux an original stereo score."""
from view import ROOT, SC, open_page, sync_playwright
import base64, hashlib, json, subprocess, sys, time
import imageio_ffmpeg

FF=imageio_ffmpeg.get_ffmpeg_exe()
VIDEO=ROOT/'萤火32.mp4'
WAVE=ROOT/'build'/'moon.wav'
FPS=30
FRAMES=52*FPS
def check():
    status=subprocess.run([FF,'-v','error','-i',str(VIDEO),'-progress','pipe:1','-f','null','-'],capture_output=True,text=True,check=True)
    assert 'frame=1560' in status.stdout and 'out_time=00:00:52' in status.stdout and not status.stderr,status
    print(status.stdout[-370:])
    report={'frames':FRAMES,'fps':FPS,'seconds':52,'size':VIDEO.stat().st_size,'hash':hashlib.sha256(VIDEO.read_bytes()).hexdigest()}
    (ROOT/'results'/'movie.json').write_text(json.dumps(report,indent=2)+'\n')
    print(report)
def picture(pg,i,lossy):
    return base64.b64decode(pg.evaluate('([i,lossy])=>frame(i,lossy)',[i,lossy]))
def previews(pg):
    for i in [56,199,285,331,462,506,567,628,775,929,988,1061,1234,1439,1503]:
        (SC/('p%04d.png'%i)).write_bytes(picture(pg,i,False))
        print(i)
def render(pg):
    from score import compose
    compose(WAVE)
    cmd=[FF,'-v','error','-nostdin','-y','-f','image2pipe','-framerate',str(FPS),'-c:v','mjpeg','-i','pipe:0','-i',str(WAVE),
         '-c:v','libx264','-preset','fast','-threads','6','-crf','16','-pix_fmt','yuv420p','-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709',
         '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-c:a','aac','-ar','48000','-b:a','192k',
         '-metadata','title=萤火 32 · 一台能运行自己的电脑','-movflags','+faststart',str(VIDEO)]
    enc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    start=time.perf_counter()
    try:
        for i in range(FRAMES):
            enc.stdin.write(picture(pg,i,True))
            if not i%150:print(i,round(time.perf_counter()-start,2),'s',flush=True)
    finally:
        enc.stdin.close()
        rc=enc.wait()
    if rc: raise RuntimeError('encoding failed')
    check()

if __name__=='__main__':
    if '--check' in sys.argv:
        check()
        sys.exit()
    with sync_playwright() as p:
        b=p.chromium.launch(headless=True,channel='msedge')
        errors=[]
        try:
            pg=open_page(b,errors,(1920,1080),file=ROOT/'build'/'film.html')
            if '--render' in sys.argv:render(pg)
            else:previews(pg)
            assert not errors,errors
        finally:b.close()

