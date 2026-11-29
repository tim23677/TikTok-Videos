import numpy as np, wave, subprocess, json
SR=44100; T=60.0; N=int(SR*T); t=np.arange(N)/SR; rs=np.random.RandomState(5)
def env(a,b,fi=0.05,fo=0.2):
    e=np.zeros(N); i0,i1=int(a*SR),int(b*SR); n=i1-i0
    x=np.ones(n); fi_n=int(fi*SR); fo_n=int(fo*SR)
    x[:fi_n]=np.linspace(0,1,fi_n); x[-fo_n:]=np.minimum(x[-fo_n:],np.linspace(1,0,fo_n)); e[i0:i1]=x; return e
# Klangteppich: Moll-Drone mit langsamer Modulation
pad=np.zeros(N)
for f,a in [(55,.55),(82.41,.4),(110,.35),(164.81,.22),(220.5,.14)]:
    for d in (-0.35,0.0,0.4):
        ph=rs.rand()*6.28; lfo=1+.25*np.sin(2*np.pi*(.05+rs.rand()*.07)*t+rs.rand()*6)
        pad+=a*np.sin(2*np.pi*(f+d)*t+ph)*lfo/3
shim=np.zeros(N)
for f in (659.3,987.8,1318.5):
    shim+=np.sin(2*np.pi*f*t+rs.rand()*6)*(.5+.5*np.sin(2*np.pi*.11*t+f))*0.03
pad+=shim*np.clip((t-20)/25,0,1)
pad*=np.clip(t/2,0,1)*np.clip((T-t)/1.5,0,1)
def whoosh(a,b,f0,f1,gain):
    n=int((b-a)*SR); x=rs.randn(n); y=np.zeros(n); lp=0.; 
    k=np.exp(-2*np.pi*np.linspace(f0,f1,n)/SR); k=np.clip(k,0.001,0.999)
    for i in range(n): lp=k[i]*lp+(1-k[i])*x[i]; y[i]=lp
    y=np.diff(y,prepend=0)*0+y; y/=np.abs(y).max()+1e-9
    e=np.sin(np.linspace(0,np.pi,n))**1.6; out=np.zeros(N); out[int(a*SR):int(a*SR)+n]=y*e*gain; return out
sfx=np.zeros(N)
for a,b,f0,f1,g in [(8.6,12.0,200,3500,.55),(16.4,18.4,300,5000,.6),(23.8,25.6,300,5000,.6),(32.2,34.4,300,6000,.65),(46.5,48.8,200,9000,.9),(55.6,56.0,3000,200,.4)]:
    sfx+=whoosh(a,b,f0,f1,g)
def ping(a,f=1760,g=.5,d=.6):
    m=(t>=a)&(t<a+d*5); tt=t[m]-a; out=np.zeros(N); out[m]=np.sin(2*np.pi*f*tt)*np.exp(-tt/d)*g+np.sin(2*np.pi*f*2.01*tt)*np.exp(-tt/(d*.5))*g*.25; return out
for a in (2.95,5.3,36.9,56.2): sfx+=ping(a)
sfx+=ping(12.9,880,.3,.5)+ping(18.5,660,.25,.7)+ping(25.7,660,.25,.7)+ping(34.5,660,.25,.7)+ping(49.0,523,.3,1.0)
# Licht-Impuls: ansteigender Ton
for a,b in ((12.9,15.9),(37.0,44.0)):
    m=(t>=a)&(t<b); u=(t[m]-a)/(b-a); ph=2*np.pi*np.cumsum(300+900*u**2)/SR
    sfx[m]+=np.sin(ph)*0.10*np.sin(np.pi*np.clip(u,0,1))
# Schlag beim Loop-Schnitt
m=(t>=56.0)&(t<57.6); tt=t[m]-56.0; sfx[m]+=np.sin(2*np.pi*(110*np.exp(-tt*2.5)+35)*tt*1.0)*np.exp(-tt*2.2)*.9
mix=pad*.30+sfx*.5; mix=np.tanh(mix*1.2)
stereo=np.stack([mix,np.roll(mix,int(0.006*SR))*0.96],axis=1)
w=wave.open("music.wav","wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(stereo,-1,1)*32000).astype('<i2').tobytes()); w.close()
# Sprecherspur
S=[0.0,5.3,12.8,17.6,25.3,34.0,48.5,56.0]
inputs=[]; fl=[]
for i,s in enumerate(S):
    inputs+=["-i",f"voice_{i}.mp3"]; fl.append(f"[{i}:a]aresample=44100,adelay={int(s*1000)}|{int(s*1000)},volume=1.0[v{i}]")
fl.append("".join(f"[v{i}]" for i in range(len(S)))+f"amix=inputs={len(S)}:normalize=0,apad=whole_dur={T}[voice]")
subprocess.check_call(["ffmpeg","-v","error","-y",*inputs,"-filter_complex",";".join(fl),"-map","[voice]","-ac","2","-t",str(T),"voice.wav"])
# Mischen: Musik unter Stimme absenken (Sidechain), danach Lautheit
subprocess.check_call(["ffmpeg","-v","error","-y","-i","voice.wav","-i","music.wav","-filter_complex",
 "[1:a]volume=0.9[m];[m][0:a]sidechaincompress=threshold=0.03:ratio=8:attack=20:release=400[md];[0:a]volume=1.0[v];[v][md]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=9[out]",
 "-map","[out]","-ar","44100","-t",str(T),"mix.wav"])
print("audio ok")
