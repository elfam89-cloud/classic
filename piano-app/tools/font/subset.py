# 프리텐다드에서 한글 2,350자(KS X 1001)와 영문·기호만 남긴 가벼운 글꼴을 만든다.
# OFL의 '예약 글꼴 이름' 조항 때문에 수정본은 Pretendard 라는 이름을 쓸 수 없어 이름을 바꾼다.
# 사용법: pip install fonttools brotli
#        python subset.py PretendardVariable.woff2 ../../vendor/fonts/DasiSans.woff2 ../..
# 화면에 새로 쓰는 글자가 빠지면 '빠진 글자'에 나온다.
import sys, glob
from fontTools import subset
from fontTools.ttLib import TTFont
src, dst, app = sys.argv[1:4]
hangul = []
for hi in range(0xB0, 0xC9):
    for lo in range(0xA1, 0xFF):
        try: hangul.append(ord(bytes([hi, lo]).decode('euc-kr')))
        except UnicodeDecodeError: pass
codes = set(hangul) | set(range(0x20, 0x7F)) | set(range(0xA0, 0x100)) | set(range(0x2010, 0x2028)) | {0x300C, 0x300D, 0x300E, 0x300F, 0x2190, 0x2192, 0x00D7, 0x00B7}
opt = subset.Options(); opt.layout_features = ['*']; opt.flavor = 'woff2'; opt.name_IDs = ['*']; opt.notdef_outline = True
font = TTFont(src); full = set(font.getBestCmap())
sub = subset.Subsetter(opt); sub.populate(unicodes=codes); sub.subset(font)
for rec in font['name'].names:
    text = rec.toUnicode()
    if rec.nameID in (1, 3, 4, 6, 16, 18, 20, 21, 25) and 'retendard' in text:
        font['name'].setName(text.replace('Pretendard Variable', 'Dasi Sans').replace('PretendardVariable', 'DasiSans').replace('Pretendard', 'Dasi Sans' if rec.nameID != 6 else 'DasiSans'), rec.nameID, rec.platformID, rec.platEncID, rec.langID)
font.flavor = 'woff2'; font.save(dst)
have = set(TTFont(dst).getBestCmap()); used = set()
for f in glob.glob(app + '/js/**/*.js', recursive=True) + [app + '/index.html']: used |= {ord(c) for c in open(f).read()}
print('한글', len(hangul), '빠진 글자:', [chr(c) for c in used if c in full and c not in have])
print([ (r.nameID, r.toUnicode()) for r in TTFont(dst)['name'].names if r.nameID in (1,4,6,16)][:8], 'fvar' in TTFont(dst))
