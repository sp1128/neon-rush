"""Write synchronized lyrics and a small readable booklet from the actual mixes."""
from pathlib import Path
import json,re
root=Path(__file__).resolve().parents[2]
src=Path(__file__).resolve().parent
score=root/'build'/'score'
album=root.parent/'outputs'/'比赛原声' if (root.parent/'outputs').is_dir() else score/'booklet'
album.mkdir(parents=True,exist_ok=True)
info=['极夜竞速  /  NEON RUSH     比赛原声','',
      '设置 → 配乐，可以试听、固定一首或让歌曲随赛道切换。',
      '三首歌均为本项目原创词曲与编曲，使用合成英文人声。鼓、吉他、贝斯和合成器由程序制作。歌曲中没有使用其他游戏的音乐、现成歌曲或第三方伴奏。',
      '',
      '01  光痕 · Light Trails     女声电子摇滚     160 BPM     1 分 24 秒',
      '02  红区 · Red Sector       男声电子说唱     150 BPM     1 分 17 秒',
      '03  失重 · Freefall         女声鼓打贝斯     172 BPM     1 分 18 秒',
      '',
      '人声来源',
      '三首歌的合成干声依次使用 Bryce Beattie 发布的 LJSpeech (high)、John 和 Cori (high) 普通语音库。项目逐个音节设置音高、节奏和延音，加入复唱与和声。作者对这三套语音库均标注 public domain。该标注意指语音库，不代表成品歌曲已被声明为公有领域。',
      'https://brycebeattie.com/files/tts/',
      'https://keithito.com/LJ-Speech-Dataset/',
      '',
      '录音和工程',
      '游戏与演示片里的赛车声含 CC0 实车录音。下方保留作者、来源和取样位置。单曲仅包含配乐。源码包中 art/score 提供词曲、干声及制作代码，art/field 提供录音片段。公开发行前可依据这份记录复核所在地区和发行平台的要求。',
      '']
notes=(src.parent/'field'/'CREDITS.md').read_text('utf8')
notes=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',r'\1  \2',notes).replace('# ','')
def save(name,text):
    (album/name).write_bytes((text.rstrip()+'\n').replace('\n','\r\n').encode('utf-8-sig'))
save('制作与素材来源.txt','\n'.join(info)+notes)
lyrics=['极夜竞速  /  NEON RUSH     英文歌词','']
for name,en,k in [('光痕','Light Trails','a'),('红区','Red Sector','b'),('失重','Freefall','c')]:
    timed=[f'[ti:{name} · {en}]','[al:极夜竞速 · NEON RUSH]']
    lyrics.append(f'{name}  /  {en}')
    events=json.loads((score/(k+'.json')).read_text(encoding='utf8'))
    for n,(when,key) in enumerate(events):
        line=json.loads((src/'takes'/(key+'.json')).read_text('utf8'))['words']
        if n%4==0:lyrics.append('')
        lyrics.append(line)
        units=round(when*100)
        timed.append(f'[{units//6000:02}:{units//100%60:02}.{units%100:02}]'+line)
    save(name+'.lrc','\n'.join(timed))
    lyrics.extend(['',''])
save('英文歌词.txt','\n'.join(lyrics))
print(album)
