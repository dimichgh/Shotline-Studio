"""Convert pinhole GPU passes to image-space control layers and optical flow."""
import gzip, json, struct, sys
from pathlib import Path
import cv2
import numpy as np
root = Path(sys.argv[1])
info = json.loads((root/"manifest.json").read_text())
w, h = info["width"], info["height"]
for folder in ["depth","ids","motion","flow","valid"]:
    (root/folder).mkdir(exist_ok=True)
def flo(kind,name,field):
    with (root/kind/(name+".flo")).open("wb") as out:
        out.write(struct.pack("<4sii", b"PIEH",w,h))
        out.write(field.astype("<f4").tobytes())
def gray(i):
    return cv2.imread(str(root/"rgb"/(info["frames"][i]["id"]+".png")),cv2.IMREAD_GRAYSCALE)
def write(path, image):
    if not cv2.imwrite(str(path),image):
        raise IOError(path)
yy,xx=np.mgrid[0:h,0:w].astype('f')
uv=np.stack(((xx+.5)/w-.5,(yy+.5)/h-.5),axis=2)
scale=np.array([w,h],np.float32)
r2=np.sum(uv*uv,axis=2,keepdims=True)
first=gray(0)
for i,frame in enumerate(info["frames"]):
    name=frame["id"]
    raw=root/"raw"/(name+".gz")
    with gzip.open(raw,"rb") as f:
        a=np.frombuffer(f.read(),dtype='<f4').reshape(h,w,4)[::-1]
    k=frame['distortion']
    src=uv*(1+k*r2)/frame["overscan"]
    img=cv2.remap(a,(src+.5)*scale-.5,None,cv2.INTER_NEAREST,borderMode=cv2.BORDER_CONSTANT)
    depth=img[:,:,2]
    np.save(root/'depth'/(name+'.npy'),depth)
    write(root/'depth'/(name+'.png'),np.clip(np.round(depth*1000),0,65535).astype('uint16'))
    write(root/'ids'/(name+'.png'),np.maximum(img[:,:,3],0).astype('uint8'))
    second=gray(i+1) if i+1<info['count'] else first
    if frame["cut"]:
        optical=motion=np.zeros((h,w,2),'f')
        valid=np.zeros((h,w),bool)
    else:
        optical=cv2.calcOpticalFlowFarneback(first,second,None,.5,5,19,4,7,1.5,0)
        target=src+img[:,:,:2]/scale
        dst=target.copy()
        if k:
            for _ in range(8):
                dst=target*frame["overscan"]/np.maximum(.2,1+k*np.sum(dst*dst,axis=2,keepdims=True))
        motion=(dst-uv)*scale
        valid=(np.abs(dst)<=.5).all(axis=2)&(np.abs(src)<=.5).all(axis=2)&((depth>0)|(img[:,:,3]<0))
        motion[~valid]=0
    flo('motion',name,motion)
    flo('flow',name,optical)
    write(root/'valid'/(name+'.png'),valid.astype('uint8')*255)
    first=second
    raw.unlink()
(root/'raw').rmdir()
