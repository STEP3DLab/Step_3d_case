"""ORBIT 06 · common layout for the WebGL model and the STEP assembly. All lengths in mm.
X along the spindle; Y up; Z toward visitor. Local origins at the axle except for stationary base parts."""
from math import sin,cos,atan,acos,pi,radians,sqrt
import json, pathlib
root=pathlib.Path(__file__).resolve().parent
H=1300
R=680
sun,planet,module=104,32,10
ratio=1+sun/planet
TAU=2*pi
parts={}
def add(group,typ,mat,params):
    parts.setdefault(group,[]).append([typ,mat,*[round(n,5) if type(n)==float else n for n in params]])
def box(g,m,x,y,z,l,h,d,rot=0,fillet=3):add(g,'b',m,[x,y,z,l,h,d,rot,fillet])
def cyl(g,m,x,y,z,r,l,axis='x',inner=0,sides=48):add(g,'c',m,[x,y,z,r,l,axis,inner,sides])
def ring(g,m,x,r,ri,d,y=0,z=0):cyl(g,m,x,y,z,r,d,'x',ri,128 if r>200 else 48)
def stud(g,x,y,z,r=10,s=1,m='steel'):
    cyl(g,'inox',x,y,z,1.27*r,3,'x',0,16)
    cyl(g,m,x+s*4.5,y,z,r,7,'x',0,6)
def bead(g,x,y,z,r=10):
    cyl(g,'inox',x,y,z,r*1.2,3,'z',0,16)
    cyl(g,'steel',x,y,z+4,r,7,'z',0,6)
def radial(g,m,x,r,a,l,h,d,fr=3):
    box(g,m,x,r*cos(a),r*sin(a),l,h,d,a,fr)
def gearpath(t):
    # Standard 20 degree involute, polygonal representation. No tool fillet. Large wheels are relieved.
    rp=module*t/2; rb=rp*cos(radians(20)); ra=rp+module; rf=rp-1.25*module
    def inv(r):
        u=sqrt(max(0,(r/rb)**2-1))
        return u-atan(u)
    def xy(r,a):return [round(r*cos(a),5),round(r*sin(a),5)]
    def da(r):return .5*pi/t+inv(rp)-inv(r)
    pts=[]
    for i in range(t):
        a=i*TAU/t
        rs=[rf]+[max(rb,rf)+(ra-max(rb,rf))*i/4 for i in range(1,5)]
        for d in [-1,1]:
            for r in (rs if d<0 else rs[::-1]):pts.append(xy(r,a+d*da(r)))
    return pts
def gear(g,x,t,phase=0):
    add(g,'g','titanium' if t==sun else 'copper',[x,t,phase])
# Welded base with pads and longitudinal crossmembers
for s in [-1,1]:
    for k in [-1,1]:
        x,z=s*1030,k*907
        cyl('base','rubber',x,14,z,76,28,'y')
        cyl('base','steel',x,34,z,66,12,'y')
        cyl('base','titanium',x,58,z,26,36,'y')
        cyl('base','steel',x,73,z,42,19,'y',0,6)
        box('base','black',x,91,z,150,20,145,0,5)
        box('base','ink',x,151,z,166,104,165,0,6)
        for q in [-1,1]:
            stud('base',s*1114,155,z+q*47,10,s)
    box('base','black',s*1030,149,-80,110,96,2060,0,5)
    box('base','black',0,147,s*950,1944,100,95,0,5)
    box('base','iron',s*576,151,-44,65,90,1860)
    # side stands
    x=s*1040
    for k in [-1,1]:
        low,high=210,1280
        dy=high-low
        a=-k*atan(810/dy)
        box('base','black',x,(low+high)/2,k*405,113,(810**2+dy**2)**0.5,130,a,7)
        box('base','iron',s*1098,(low+high)/2,k*405,6,1080,71,a,2)
        box('base','accent',s*1102,(low+high)/2+86,k*340,3,112,21,a,1)
        box('base','iron',x,225,k*813,153,64,234,0,5)
        for h in [-1,1]:stud('base',s*1112,225,k*813+h*68,10,s)
    box('base','black',x,448,0,86,77,1250,0,4)
    box('base','black',x,1242,0,120,180,330,0,8)
    for k in [-1,1]:
        for h in [1193,1268]:stud('base',s*1103,h,k*126,11,s)
    ring('base','iron',s*1040,151,56,108,H)
    ring('base','steel',s*1099,125,55,11,H)
    for i in range(8):
        a=i*TAU/8
        stud('base',s*1106,H+105*cos(a),105*sin(a),9,s)
    ring('base','black',s*1002,106,53,36,H)
# Gear motor on the negative X side; stationary output bearing at the other end
cyl('base','black',1107,H,0,71,24)
cyl('base','accent',1119.6,H,0,47,0.8)
cyl('motor','iron',-1121,H,0,96,40)
box('motor','iron',-1210,H,0,158,265,254,0,19)
for n in [-1,1]:
    for q in [-1,1]:stud('motor',-1290,H+n*104,q*100,10,-1)
for i in range(5):box('motor','titanium',-1153-i*25,H,0,5,273,263,0,2)
cyl('motor','accent',-1354,H,0,105,135)
for i in range(20):
    a=TAU*i/20
    box('motor','accent',-1347,H+106*cos(a),106*sin(a),102,14,6,a,2)
cyl('motor','black',-1415,H,0,112,38)
cyl('motor','iron',-1435,H,0,94,10)
for i in range(-4,5):box('motor','void',-1439.5,H+16*i,0,1,8,2*sqrt(78**2-(16*i)**2),0,0)
box('motor','black',-1346,H+126,0,90,49,101,0,5)
# Front face, grease drawer, rear heat bank. Charcoal is outside the load sweep.
box('base','iron',0,146,1004,2200,107,16,0,4)
for s in [-1,1]:
    for j in range(8):
        box('base','void',s*(585+j*47),145,1013,21,54,4,0,2)
    for j in [120,175]:bead('base',s*1052,j,1015,9)
box('tray','inox',0,219,0,1860,20,1930,0,4)
for s in [-1,1]:
    box('tray','steel',s*925,259,0,10,70,1930,0,2)
    box('tray','steel',0,259,s*960,1840,70,10,0,2)
    box('tray','inox',s*920,296,0,32,7,1934,0,2)
    box('tray','black',s*947,238,0,15,72,1930,0,3)
box('tray','black',0,260,984,1890,112,36,0,7)
box('tray','inox',0,260,1004,1844,79,9,0,3)
for s in [-1,1]:
    for v in [-1,1]:
        box('tray','iron',s*566+v*142,259,1054,36,47,96,0,6)
        bead('tray',s*850+v*22,260,1012,8)
    cyl('tray','black',s*566,259,1097,22,317)
    for v in [-1,1]:cyl('tray','accent',s*566+v*121,259,1097,23,10)
for s in [-1,1]:
    box('fire','black',s*912,989,-1156,72,1602,79,0,5)
    box('fire','black',s*912,204,-1045,112,75,390)
    box('fire','steel',s*909,1080,-1053,30,1444,94,0,3)
    for j in range(4):bead('fire',s*911,469+j*407,-1003)
box('fire','black',0,1080,-1227,1875,1430,26,0,6)
for x in [-601,0,601]:
    box('fire','iron',x,1090,-1173,592,1328,42,0,5)
    box('fire','ember',x,1100,-1109,545,1250,82,0,2)
    for k in [-1,1]:box('fire','iron',x+k*279,1100,-1097,24,1325,170)
    for i in range(11):cyl('fire','iron',x+(i-5)*49,1100,-1016,9,1276,'y',0,12)
    for i in range(6):box('fire','iron',x,495+i*244,-1009,575,23,18,0,3)
    box('fire','black',x,439,-1106,583,73,180)
    box('fire','steel',x,1746,-1104,586,32,190)
    box('fire','black',x,377,-1111,585,49,176)
    for s in [-1,1]:box('fire','iron',x+s*111,1805,-1090,18,90,22)
    cyl('fire','iron',x,1847,-1090,14,239)
# Side-indexed wheel and through axle
cyl('rotor','inox',-19,0,0,52,2154)
cyl('rotor','titanium',0,0,0,67,1592,'x',53)
for s in [-1,1]:
    x=s*850
    g='left' if s<0 else 'right'
    ring(g,'black',x,761,708,49)
    ring(g,'iron',x,774,760,56)
    ring(g,'accent',x+s*27,760,745,5)
    ring(g,'steel',x-s*27,768,759,4)
    ring(g,'iron',x,185,54,65)
    ring(g,'titanium',x-s*43,133,54,21)
    ring(g,'accent',x+s*37,150,120,9)
    ring(g,'steel',x+s*42,115,54,13)
    for i in range(6):
        a=TAU*i/6
        # spokes, relief strips, journal mounting blocks
        radial(g,'black',x,391,a,48,504,104,6)
        radial(g,'iron',x+s*25,390,a,5,409,59,2)
        radial(g,'void',x+s*28,395,a,3,242,30,1)
        radial(g,'accent',x+s*30,527,a,3,63,29,1)
        radial(g,'iron',x,680,a,53,137,166,7)
        y,z=R*cos(a),R*sin(a)
        ring(g,'steel',x+s*29,62,26,8,y,z)
        ring(g,'black',x+s*36,49,26,10,y,z)
        ring(g,'titanium',x-s*35,50,26,17,y,z)
        for b in [-1,1]:
            stud(g,x+s*29,y-66*b*sin(a),z+66*b*cos(a),8,s)
            t=a+b*.278
            stud(g,x+s*25,729*cos(t),729*sin(t),9,s)
        stud(g,x+s*33,167*cos(a),167*sin(a),11,s)
        stud(g,x+s*49,95*cos(a),95*sin(a),10,s)
# Stationary sun and cover
gear('sun',925,sun)
ring('sun','iron',960,83,54,97)
ring('sun','steel',950,143,83,21)
ring('sun','iron',943,484,465,6)
for i in range(12):
    a=i*TAU/12
    stud('sun',962,120*cos(a),120*sin(a),11)
ring('guard','black',924,880,856,92)
ring('guard','iron',965,873,88,12)
ring('guard','accent',972,841,823,3)
ring('guard','black',972,203,89,4)
for i in range(24):
    a=i*TAU/24
    stud('guard',972,859*cos(a),859*sin(a),9)
for j in range(6):
    g='spin'+str(j)
    # Identical detachable square bars, two fork collars, sockets and trunnions
    box(g,'steel',0,0,0,1540,32,32,0,1.4)
    for s in [-1,1]:
        cyl(g,'inox',s*783,0,0,37,61)
        cyl(g,'black',s*775,0,0,40,17)
        cyl(g,'steel',s*681,0,0,35,52)
        box(g,'steel',s*679,0,0,22,177,23,0,3)
        for q in [-1,1]:
            cyl(g,'steel',s*589,74*q,0,7,191,'x',0,12)
        cyl(g,'iron',s*761,0,0,7,92,'z',0,12)
        cyl(g,'steel',s*761,0,46,13,6,'z',0,6)
    cyl(g,'titanium',-856,0,0,25,93)
    cyl(g,'black',-905,0,0,33,13)
    cyl(g,'accent',-914,0,0,25,6)
    box(g,'ink',-918,12,0,2,22,6,0,0)
    cyl(g,'titanium',877,0,0,25,134)
    # Each pinion is clocked individually to mesh with the fixed sun.
    phase=((sun+planet)*(j*TAU/6)+pi)/planet
    gear(g,925,planet,phase)
    ring(g,'iron',945,65,25,10)
    cyl(g,'steel',949,0,0,30,13,'x',0,6)
    radial(g,'accent',952,47,0,5,27,12,1)
# Data reusable for engineering export and online scene
data=dict(groups=parts,H=H,R=R,sun=sun,planet=planet,ratio=ratio,module=module,
          gears={sun:gearpath(sun),planet:gearpath(planet)})
if __name__=='__main__':
    (root/'model.json').write_text(json.dumps(data,separators=(',',':')))
    print(sum(map(len,parts.values())),'solids')
