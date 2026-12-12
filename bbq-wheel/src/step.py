"""Run with cadquery 2.7. STEP layout includes symbolic components, no food or fuel."""
from geometry import *
import cadquery as cq
from functools import lru_cache
import zipfile,time,os
from OCP.STEPControl import STEPControl_Reader
out=root.parent/'ORBIT-06.step'
@lru_cache(None)
def slab(l,h,d):
    return cq.Solid.makeBox(l,h,d,(-l/2,-h/2,-d/2))
@lru_cache(None)
def bush(r,l,axis,ri,n):
    v=dict(x=(1,0,0),y=(0,1,0),z=(0,0,1))[axis]
    def base(k):return tuple(-a*k/2 for a in v)
    if n==6:
        plane=dict(x='YZ',y='XZ',z='XY')[axis]
        solid=cq.Workplane(plane).polygon(6,2*r).extrude(l/2,both=True).val()
    else:solid=cq.Solid.makeCylinder(r,l,base(l),v)
    if ri:solid=solid.cut(cq.Solid.makeCylinder(ri,l+1,base(l+1),v))
    return solid
@lru_cache(None)
def cog(n):
    r,nb,hole,br=(320,8,110,83) if n==sun else (103,5,25,25)
    def circ(u,v,t):return cq.Wire.makeCircle(t,(-14,u,v),(1,0,0))
    holes=[circ(0,0,br)]+[circ(r*cos(TAU*j/nb),r*sin(TAU*j/nb),hole) for j in range(nb)]
    line=cq.Wire.makePolygon([(-14,y,z) for y,z in data['gears'][n]],close=True)
    return cq.Solid.extrudeLinear(line,holes,(28,0,0))
def build(comp):
    t,mat,x,*p=comp
    if t=='g':
        n,a=p;y=z=0;o=cog(n)
    elif t=='b':
        y,z,l,h,d,a,bevel=p;o=slab(l,h,d)
    elif t=='c':
        y,z,r,l,axis,ri,n=p;a=0;o=bush(r,l,axis,ri,n)
    if a:o=o.rotate((0,0,0),(1,0,0),a*180/pi)
    return o.translate((x,y,z))
colors={'steel':'#c2c5c5','inox':'#a0a6a8','titanium':'#686e71','iron':'#42464a','ink':'#18191b','black':'#28282b','void':'#131315','accent':'#ee6025','copper':'#bc7938','rubber':'#101010'}
names=dict(base='01_Frame',motor='02_Gearmotor',rotor='03_Main_shaft',left='04_Wheel_left',right='05_Wheel_right',sun='06_Fixed_sun_104',guard='07_Guard',fire='08_Charcoal_bank',tray='09_Grease_drawer')
a=cq.Assembly(name='ORBIT_06')
for group,comps in parts.items():
    print(group,flush=True)
    pos=(0,0,0)
    if group in ('left','right','rotor','guard','sun'):pos=(0,H,0)
    if group.startswith('spin'):
        j=int(group[-1]);names[group]='10_Spit_%02d_and_planet_32'%(j+1)
        pos=(0,H+R*cos(TAU*j/6),R*sin(TAU*j/6))
    sub=cq.Assembly(name=names[group])
    for mat in sorted(set(c[1] for c in comps)-{'ember'}):
        b=cq.Compound.makeCompound([build(c) for c in comps if c[1]==mat])
        rgb=bytes.fromhex(colors[mat][1:])
        sub.add(b,name=group+'_'+mat,color=cq.Color(*[q/255 for q in rgb]))
    a.add(sub,loc=cq.Location(cq.Vector(*pos)))
a.export(str(out))
print(out,os.stat(out).st_size,flush=True)
with zipfile.ZipFile(out.with_suffix('.step.zip'),'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:z.write(out,out.name)
s=cq.importers.importStep(str(out)).val()
b=s.BoundingBox()
print('REIMPORTED',len(s.Solids()),[round(x,1) for x in (b.xmin,b.xmax,b.ymin,b.ymax,b.zmin,b.zmax)],'VALID',s.isValid(),flush=True)
