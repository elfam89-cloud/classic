# 렌더 결과(PNG)를 앱이 쓰는 이미지로 바꾼다: 표지 1100px, 건반만 크게 자른 작은 그림 320px, 첫 화면, 앱 아이콘
import os
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get('COVER_OUT', HERE + '/out/')
ASSETS = os.path.join(HERE, '..', '..', 'assets')
COVERS = 'right left both butterfly star jingle ode first beyer czerny100 czerny30'.split()

def load(name):
    path = f'{SRC}{name}.png'
    return Image.open(path).convert('RGB') if os.path.exists(path) else None

def save(im, path, quality):
    # 매끈한 벽의 색 단계가 압축에서 띠로 보이지 않게, 눈에 안 보일 만큼 고운 입자를 섞는다.
    a = np.asarray(im).astype(int)
    grain = np.random.default_rng(7).integers(-1, 2, a.shape[:2] + (1,))
    Image.fromarray(np.clip(a + grain, 0, 255).astype('uint8')).save(path, quality=quality, method=6)

os.makedirs(ASSETS + '/covers', exist_ok=True)
for name in COVERS:
    if (im := load(name)) is None: continue
    im = im.resize((1100, 1100), Image.LANCZOS)
    save(im, f'{ASSETS}/covers/{name}.webp', 92)
    im.crop((190, 290, 1000, 1100)).resize((320, 320), Image.LANCZOS).save(f'{ASSETS}/covers/{name}-s.webp', quality=84, method=6)
for name, out in (('welcome', 'welcome'), ('welcomewide', 'welcome-wide')):
    if (im := load(name)): save(im, f'{ASSETS}/covers/{out}.webp', 90)
if (im := load('icon')): im.resize((180, 180), Image.LANCZOS).save(ASSETS + '/icon-180.png')
