# 표지 렌더링. 규칙: 한 가지 색의 건반 위에, 그 곡이 시작하는 음만 다른 색으로 눌려 있다. 위쪽 1/3은 제목이 놓일 빈 바닥이다.
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from piano import *
OUT=os.environ.get('COVER_OUT', os.path.dirname(os.path.abspath(__file__))+'/out/')
STD=dict(view='Standard',look='None')
def matte(w,b,f,p,rough=.42):
    return (mat('w',w,rough,coat=.15,coat_rough=.25),mat('b',b,.36,coat=.25,coat_rough=.2),mat('f',f,.6),mat('p',p,rough,coat=.15,coat_rough=.25))
def light(cx,side=-1,key=26000,fill=7000,amb=.5,back=22000):
    world('#ffffff',amb); area((cx+side*30,-25,45),(cx,6,0),26,key); area((cx-side*45,30,25),(cx,6,0),20,fill)
    area((cx,70,60),(cx,60,-2.6),50,back)
def frame(cx,side,lens=60,up=.17,x=17,y=-23,z=27,aim=2.4,roll=0):
    camera((cx+side*x,y,z),(cx+side*aim,5,-.1),lens=lens,roll=roll); bpy.context.scene.camera.data.shift_y=up
def bookframe(cx,side=0):   # 교본 표지: 정면에서 내려다본 구도. 곡 표지(비스듬한 구도)와 한눈에 구별된다.
    camera((cx,-34,52),(cx,5.4,0),lens=78); bpy.context.scene.camera.data.shift_y=.2
def keys(notes,w,b,f,p,dips=None,lo=36,hi=96,rough=.42):
    a,bb,ff,pp=matte(w,b,f,p,rough); o=keyboard(lo,hi,set(notes),a,bb,mwp=pp,mbp=pp); plane(-2.6,ff)
    if dips:
        for n,d in zip(notes,dips): o[n].matrix_world=Matrix.Identity(4); press(o[n],d)
    return o
X=lambda m: wx(m)+W/2
def right(): keys([60,62,64,65,67],'#DE3A22','#A01F0E','#D9361F','#FFF0E0',[.3,.6,.9,1.25,1.6]); light(X(64)); frame(X(64)-1.5,1); return dict(STD,exposure=-.45)
def left(): keys([48,50,52,53,55],'#2C55E8','#1733A8','#2A50DE','#E4ECFF',[1.6,1.25,.9,.6,.3]); light(X(52),1); frame(X(52)+1.5,-1); return dict(STD,exposure=-.45)
def both(): keys([48,60],'#FFB0C2','#F487A2','#FFA9BC','#C4183E'); light(X(55),key=20000,fill=7000); frame(X(55)+1,1,lens=54); return dict(STD,exposure=-.18)
def butterfly(): keys([64,67],'#FFE9A6','#F5CB5E','#FFE59C','#2348CF'); light(X(65),1,key=20000,fill=7000); frame(X(65)-.5,-1); return dict(STD,exposure=-.12)
def star():
    a=mat('w','#1B2550',.35,coat=.3,coat_rough=.2); b=mat('b','#0E1430',.3,coat=.5,coat_rough=.12); f=mat('f','#161F45',.55); g=mat('g','#FFE9B8',.4)
    p=next(n for n in g.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); p.inputs['Emission Color'].default_value=srgb('#FFCF73'); p.inputs['Emission Strength'].default_value=2.2
    keyboard(36,96,{60,67},a,b,mwp=g); plane(-2.6,f); world('#8FA8FF',.32); cx=X(64); area((cx-30,20,45),(cx,6,0),30,21000,'#9db4ff'); area((cx+45,-20,30),(cx,6,0),20,4000,'#c8b6ff'); frame(X(64),-1); return dict(exposure=.25)
def jingle(): keys([64],'#1F7450','#0E4A30','#1C6A49','#EE3F2E'); light(X(64),key=30000); frame(X(64)+.5,1); return dict(exposure=.1)
def ode():
    a=mat('w','#8E1730',.2,coat=.8,coat_rough=.06); b=mat('b','#4A0A18',.15,coat=1,coat_rough=.04); f=mat('f','#7E1429',.4,coat=.2,coat_rough=.2); g=mat('g','#F6E7D0',.25,coat=.6,coat_rough=.08)
    keyboard(36,96,{64},a,b,mwp=g); plane(-2.6,f); cx=X(64); world('#ffe6da',.4); area((cx-26,26,34),(cx,6,0),22,30000,'#ffe9da'); area((cx+42,-18,26),(cx,6,0),16,14000,'#ffcdb8'); frame(cx,-1); return dict(exposure=.1)
def first(): keys([60],'#F3F2EF','#E3E1DC','#EFEEEA','#F0452A'); light(X(60),key=22000); bookframe(X(60)); return dict(STD,exposure=-.12)
def beyer(): keys([60],'#A9CBEA','#7FAAD2','#A2C5E6','#FFFFFF'); light(X(60),1,key=22000); bookframe(X(60)); return dict(STD,exposure=-.25)
def czerny100(): keys([60],'#8CCBAE','#56A683','#86C6A8','#FFF3D6'); light(X(60),key=22000); bookframe(X(60)); return dict(STD,exposure=-.3)
def czerny30():
    a=mat('w','#1C1C1F',.34,coat=.5,coat_rough=.22); b=mat('b','#09090A',.2,coat=1,coat_rough=.08); f=mat('f','#1A1B1E',.5); g=mat('g','#F6F4EF',.3,coat=.4,coat_rough=.12)
    keyboard(36,96,{60},a,b,mwp=g); plane(-2.6,f); cx=X(60); world('#e6ecff',.4); area((cx-55,-14,42),(cx,6,0),24,30000,'#eef3ff'); area((cx+60,4,30),(cx,6,0),16,15000,'#ffe3cc'); bookframe(cx); return dict(exposure=.6)
def welcome():    # 첫 화면(세로)
    keys([60],'#F3F2EF','#E3E1DC','#EFEEEA','#F0452A',lo=21,hi=108); light(X(60),1,key=22000); frame(X(60)-.5,-1,lens=50,up=.1); bpy.context.scene.camera.data.shift_x=-.03; return dict(STD,exposure=-.12)
def welcomewide():
    keys([60],'#F3F2EF','#E3E1DC','#EFEEEA','#F0452A',lo=21,hi=108); light(X(60),1,key=22000); frame(X(60)-.5,-1,lens=58,up=.14); bpy.context.scene.camera.data.shift_x=-.16; return dict(STD,exposure=-.12)
def icon():
    keys([60],'#F0452A','#B52612','#EE4329','#FFFFFF'); light(X(60),key=22000); frame(X(60)-.2,1,lens=96,up=.02); return dict(STD,exposure=-.35)
ALL='right left both butterfly star jingle ode first beyer czerny100 czerny30'.split()
if __name__=='__main__':
    w,h,sm,suf=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; os.makedirs(OUT,exist_ok=True)
    for n in (sys.argv[5:] or ALL):
        reset(); render(OUT+n+suf+'.png',w,h,sm,**(globals()[n]() or {})); print('DONE',n,flush=True)
