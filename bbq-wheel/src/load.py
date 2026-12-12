"""Organic presentation mesh of a trussed lamb on the X axis. Not a scan or a fabrication part."""
import vtk
from vtk.util import numpy_support as vnp
import numpy as np
import pathlib,base64
from scipy.ndimage import gaussian_filter
step=5
origin=(-670,-260,-260)
xs,ys,zs=[np.arange(a,-a+1,step,dtype='f') for a in origin]
z,y,x=np.ogrid[:len(zs),:len(ys),:len(xs)]
x=xs[x];y=ys[y];z=zs[z]
f=1000.
def oval(X,Y,Z,a,b,c,ang=0,tilt=0,k=22):
    global f
    dx=x-X;dy=y-Y;dz=z-Z
    A=np.deg2rad(ang).astype('f');T=np.deg2rad(tilt).astype('f')
    u=dx*np.cos(A)+dy*np.sin(A);v=dy*np.cos(A)-dx*np.sin(A)
    w=dz*np.cos(T)-u*np.sin(T);u2=u*np.cos(T)+dz*np.sin(T)
    d=(np.sqrt((u2/a)**2+(v/b)**2+(w/c)**2)-1)*min(a,b,c)
    f=np.minimum(f,d)-np.maximum(k-np.abs(f-d),0)**2/(4*k)
# neck, ribcage, breast, back, loin
oval(-467,14,0,173,73,68,-10)
oval(-608,41,0,30,55,53,-5,k=13)
oval(-162,-18,0,259,155,134,6,k=40)
oval(23,63,0,390,65,98,0,k=45)
oval(112,-2,0,214,114,106,14,k=42)
oval(266,19,0,157,102,106,k=30)
oval(-303,-24,0,132,141,102,-6,k=38)
for s in [-1,1]:
    # shoulder, forearm and shank folded toward the neck
    oval(-261,-47,s*91,91,139,71,-20,k=24)
    oval(-339,-149,s*94,125,44,45,-17,5*s,k=14)
    oval(-467,-95,s*69,104,30,31,-33,9*s,k=11)
    oval(-538,-59,s*57,34,31,29,-22,8*s,k=11)
    # two separated muscular hindquarters and tapered hocks
    oval(301,-5,s*81,131,153,87,-22,k=22)
    oval(344,-80,s*83,115,85,65,16,k=21)
    oval(419,-59,s*82,102,55,50,35,-4*s,k=16)
    oval(495,-7,s*68,87,36,34,17,-10*s,k=11)
    oval(571,9,s*49,71,26,26,10,-9*s,k=11)
    oval(614,14,s*42,24,28,29,k=9)
# subtle rib and skin relief, two cord grooves
f+=2.6*np.sin(.17*x+.024*y)*np.exp(-((x+113.)/147.)**2)*np.clip((abs(z)-76.)/39.,0,1)
f+=4*np.exp(-((x+182)/5)**2)+4*np.exp(-((x-234)/5)**2)
rng=np.random.default_rng(6)
for sc,mag in [(2,1.7),(5,2.4),(.72,.76)]:
    g=gaussian_filter(rng.standard_normal(f.shape).astype('f'),sc)
    f+=mag*g/np.std(g)
data=vtk.vtkImageData();data.SetOrigin(*origin);data.SetSpacing(step,step,step);data.SetDimensions(len(xs),len(ys),len(zs))
data.GetPointData().SetScalars(vnp.numpy_to_vtk(f.ravel(),deep=True))
mc=vtk.vtkFlyingEdges3D();mc.SetInputData(data);mc.SetValue(0,0.);mc.ComputeNormalsOff();mc.Update()
dec=vtk.vtkQuadricDecimation();dec.SetInputData(mc.GetOutput());dec.SetTargetReduction(1-11700/mc.GetOutput().GetNumberOfCells());dec.Update()
poly=dec.GetOutput()
pos=vnp.vtk_to_numpy(poly.GetPoints().GetData())
idx=vnp.vtk_to_numpy(poly.GetPolys().GetConnectivityArray())
print('n',len(pos),len(idx),'min',pos.min(0),'max',pos.max(0),'radius',np.hypot(pos[:,1],pos[:,2]).max())
payload=np.array([len(pos)],'<u2').tobytes()+np.rint(pos*16).astype('<i2').tobytes()+idx.astype('<u2').tobytes()
(root:=pathlib.Path(__file__).resolve().parent/'load.js').write_text("export default '"+base64.b64encode(payload).decode()+"'\n")
