"""Sustain short CC0 engine recordings at a fixed crank speed for the game.
Only time and amplitude are changed. Spectral details remain those of the takes.
"""
from turbo import time,fade,unit,band,field,rate,air,take,curve,join
import numpy as np
from scipy import ndimage,signal
def loop_end(x,periods,base,overlap):
    # Choose a seam at the same crank angle and overlap the engine orders.
    length=round(periods*rate/base)
    size=round(overlap*rate)
    assert length+size<=len(x)
    start=(len(x)-length-size)//2
    a=x[start:start+length].copy()
    tail=x[start+length:start+length+size]
    gain=fade(np.arange(size)/size)
    a[:size]=gain*a[:size]+(1-gain)*tail
    return a
def stable(name,harmonic,anchor,lo,hi,t0,t1,hz):
    data=field(name)
    t=np.arange(len(data))/rate
    guide=np.interp(t,*zip(*anchor))
    # Dechirp around a stable measured firing harmonic, then estimate phase
    # residuals in a narrow band. Discard aperiodic transients at the edges.
    phase=np.cumsum(guide*harmonic)/rate
    wrapped=signal.sosfiltfilt(signal.butter(3,8,fs=rate,output='sos'),data*np.exp(-2j*np.pi*phase))
    phi=np.unwrap(np.angle(wrapped))/(2*np.pi)
    correction=ndimage.gaussian_filter1d(np.interp(np.arange(len(t))/256,np.arange(len(phi[::256])),phi[::256])[::128],9.)
    phase+=np.interp(np.arange(len(t))/128,np.arange(len(correction)),correction)
    mask=(t>=t0)&(t<t1)
    ph=phase[mask]/harmonic/hz
    assert np.all(np.diff(ph)>0)
    raw=band(data,lo,hi)[mask]
    y=np.interp(np.arange(ph[0],ph[-1],1/rate),ph,raw)
    local=ndimage.uniform_filter1d(y*y,size=round(rate*.148))
    y=y/np.sqrt(local+.38*local.mean()+1e-10)
    return unit(y)
def engines():
    # Each base frequency is a crank reference, not an audible oscillator.
    bank=stable('bank',3,[(0,60.2),(.23,64.2),(.65,71.1),(1.17,79)],78,4260,.055,1.123,61)
    smooth=stable('load',3,[(0,52.8),(.38,53.7),(1.76,55.4)],64,3940,.075,1.71,54.75)
    block=stable('body',2,[(0,85),(.27,87),(.88,86),(1.26,85.8),(1.48,87.5),(2.39,92)],92,3030,.25,1.327,83)
    top=stable('gear',5,[(.33,45.6),(.87,51.9),(1.45,58.4),(1.76,61.6)],120,4910,.383,1.69,44.5)
    def engine(x,base,n,weight,texture,seed):
        g=np.random.default_rng(seed)
        t=np.arange(len(x))/rate
        growl=air(t,g,75,243)*.65+air(t,g,258,810)*.28+air(t,g,771,2100)*.091
        mid=unit(band(x,210,1340))
        drive=unit(band(x,98,4750))*weight+mid*(1-weight)
        flow=drive+texture*growl
        flow+=.11*unit(band(x,1450,2790))
        loop=loop_end(flow,n,base,.128)
        loop=np.tanh(unit(loop)*.54)
        return .875*loop/np.max(abs(loop))
    return {'v8':engine(bank,61,46,.871,.46,61),
            'six':engine(smooth,54.75,51,.72,.52,55),
            'v10':engine(top,44.5,41,.772,.52,44),
            'charge':engine(block,83,63,.87,.36,83)}
def driving():
    g=np.random.default_rng(422)
    # An airy rush across a road pad. The faster reference is a strip of
    # resonating pavement under each axle, without a firearm-like attack.
    t=time(.604)
    velo=curve(t,(0,0),(.055,.6),(.146,1),(.282,.52),(.49,.126),(.59,0))
    width=curve(t,(0,0),(.082,.43),(.195,1),(.307,.67),(.534,0))
    hum=air(t,g,87,283)*.56+air(t,g,321,676)*.221
    ripple=1+.135*np.sin(2*np.pi*(29*t+4*t*t))
    wash=air(t,g,440,1350)*.223+air(t,g,1380,4030)*.092
    x=velo*hum*ripple+width*wash
    strip=join(t,x,width*air(t,g,621,2532)*.61,303)
    t=time(.271)
    shift=take(t,'gear',.07,.846,90,720,attack=.022,decay=.133)
    shift=shift*.473+take(t,'spool',.71,.821,680,4650,attack=.037,decay=.165)*.181
    shift+=air(t,g,75,290)*curve(t,(0,0),(.029,.45),(.111,.13),(.223,0))
    t=time(.341)
    grip=take(t,'spool',.624,1.039,514,3550,attack=.034,decay=.225)*.16
    grip+=air(t,g,151,510)*curve(t,(0,0),(.03,.66),(.094,.41),(.3,0))
    grip+=air(t,g,475,1300)*curve(t,(0,0),(.053,.37),(.162,.12),(.31,0))
    t=time(.421)
    slip=air(t,g,428,1550)*.316+air(t,g,1600,3800)*.086+air(t,g,150,512)*.39
    slip*=curve(t,(0,0),(.046,1),(.11,.82),(.235,.28),(.4,0))
    t=time(.696)
    blip=take(t,'growl',.015,.991,69,1599,attack=.021,decay=.229)*.71
    blip+=take(t,'piston',.032,.8,60,966,attack=.069,decay=.326)*.62
    blip+=take(t,'induct',.051,.841,240,2167,at=.022,attack=.081,decay=.34)*.27
    ignition=join(t,blip,blip*.51,61)
    def level(x):return .85*x/np.max(abs(x))
    return {'strip':strip,'shift':level(shift),'catch':level(grip),'slip':level(slip),'ignition':ignition}

