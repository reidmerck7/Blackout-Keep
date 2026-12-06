"""Paint weathering in material space. Diffuse and roughness can be tuned separately."""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
from pathlib import Path
import random,math
rng=np.random.default_rng(43);random.seed(43)
root=Path(__file__).resolve().parents[1]/'assets'/'characters'
def field(n,sz):
 return np.array(Image.fromarray(np.uint8(rng.uniform(0,255,(n,n)))).resize((sz,sz),Image.Resampling.BICUBIC)).astype(float)/255
def save(name,v):
 Image.fromarray(np.uint8(np.clip(v,0,255))).save(root/name,quality=90)
N=1024
v=np.asarray(Image.open(root/'iven-face.jpg').convert('RGB').resize((N,N)),float)
shade=v@np.array([.30,.55,.15]);tone=.54*field(16,N)+.29*field(64,N)+.17*field(256,N)
face=(shade[:,:,None]*[.88,.85,.73]+(v-shade[:,:,None])*.18)*(1+(tone[:,:,None]-.54)*.7)
yy,xx=np.mgrid[0:N,0:N]/N
for x in [.443,.556]:
 socket=np.exp(-((xx-x)/.043)**2-((yy-.31)/.039)**2)
 face*=1-.48*socket[:,:,None]
face+=np.maximum(0,tone-.57)[:,:,None]*[85,100,99]
im=Image.fromarray(np.uint8(np.clip(face,0,255))).convert('RGBA')
layer=Image.new('RGBA',im.size);d=ImageDraw.Draw(layer)
def line(points,start=22):
 pts=[(int(x*N),int(y*N)) for x,y in points];d.line(pts,fill=(54,44,37,start+33),width=2);d.line([(x,y+2) for x,y in pts],fill=(214,202,166,start),width=2)
for n in range(13):
 y=.139+n*.0075;span=random.uniform(.045,.09)
 line([(.5+j*span/13, y+.004*math.cos(j/3)+.0005*random.random()) for j in range(-13,14)])
for sign in (-1,1):
 for i in range(9):
  line([(.5+sign*(.081+j*.0026),.305+i*.002+j*(i-4)*.00048) for j in range(16)],37)
 for i in range(5):
  line([(.5+sign*(.034+i*.004+.029*math.sin(j/18)),.393+j*.0046) for j in range(20)],37)
 for i in range(75):
  x=.5+sign*random.uniform(.08,.18);y=random.uniform(.15,.56);r=random.uniform(.35,2.7);d.ellipse((x*N-r,y*N-r,x*N+r,y*N+r*.67),fill=(67,55,37,random.randint(30,86)))
im=Image.alpha_composite(im,layer.filter(ImageFilter.GaussianBlur(.55)));im.convert('RGB').save(root/'keeper-aged.jpg',quality=94)
N=768;yy,xx=np.mgrid[0:N,0:N]/N
noise=.46*field(8,N)+.34*field(36,N)+.2*field(128,N)
salt=np.maximum(0,.13-np.abs(yy-(.67+.047*np.sin(xx*14)+.12*field(16,N))))*5
weave=np.sin(xx*N*2.0)*.03+np.sin(yy*N*2.2)*.037
robe=(np.array([66,58,43])*(.62+noise+weave)[:,:,None]+salt[:,:,None]*[60,62,54]+np.maximum(0,noise-.58)[:,:,None]*[100,90,68])
save('keeper-cloth.jpg',robe);save('keeper-rough.jpg',np.clip(192+noise*58-salt*105,50,255))
