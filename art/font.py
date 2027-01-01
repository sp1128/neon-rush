"""Subset the open Noto Sans SC typeface to the strings needed in-game."""
import sys,os,re,pathlib,logging
os.chdir(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0,'lib')
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib.instancer import instantiateVariableFont
logging.basicConfig(level=logging.ERROR)
base=pathlib.Path('..')
src=''.join(p.read_text(encoding='utf-8') for p in (base/'src').glob('*') if p.suffix in ['.js','.css','.html'])
text=''.join(sorted(set(c for c in src if ord(c)>=0x3000 or c in '·×，。：？！—，。；「」、“”')))
print('CJK glyphs',len(text))
font=TTFont(os.getenv('NEON_HAN_FONT') or os.path.join(os.getenv('WINDIR',''), 'Fonts', 'NotoSansSC-VF.ttf'))
op=subset.Options()
op.layout_features=['ccmp','locl']
op.name_IDs=[0,1,2,3,4,5,6,13,14]
op.name_languages=['*']
s=subset.Subsetter(op)
s.populate(text=text)
s.subset(font)
font=instantiateVariableFont(font,{'wght':(400,900)},inplace=True)
for n in font['name'].names:
    if n.nameID in [1,3,4,6,16]:
        n.string=('NightRushHan' if n.nameID==6 else 'Night Rush Han').encode(n.getEncoding())
font.flavor='woff2'
font.save(base/'assets'/'han.woff2')
