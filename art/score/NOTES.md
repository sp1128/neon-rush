# 极夜竞速 · 比赛原声

这三首歌为本项目编写英文歌词、旋律、节奏、和声和编曲。人声由普通英语合成语音逐音节调音制成。鼓、贝斯、吉他、合成器及过渡音效由本项目的振荡器、噪声、滤波和延迟代码制作。没有导入第三方歌曲、伴奏、游戏音轨或歌手录音。

| 曲名 | 标识 | 类型 | 节奏 | 长度 | 默认赛道 |
| --- | --- | --- | --- | --- | --- |
| 光痕 · Light Trails | a | 女声电子摇滚 | 160 BPM | 84.00 秒 | 霓虹星港、赤枫山道、幽蓝磁轨 |
| 红区 · Red Sector | b | 男声电子说唱 | 150 BPM | 76.80 秒 | 熔芯基地、极光雪岭、曜金沙海 |
| 失重 · Freefall | c | 女声鼓打贝斯 | 172 BPM | 78.14 秒 | 天穹矩阵、潮汐回廊、黑曜星渊 |

## 来源记录

[语音库作者 Bryce Beattie 的发布页](https://brycebeattie.com/files/tts/) 对 LJSpeech (high)、John 和 Cori (high) 各自标注了 public domain。三者依次用于《光痕》《红区》《失重》。[LJ Speech 数据页](https://keithito.com/LJ-Speech-Dataset/) 也标注了公有领域。John 和 Cori 的训练材料由发布者注明来自 LibriVox。这些信息记录了项目使用的具体来源，公开发布时仍需结合发行地区和平台要求复核。成品歌曲没有被声明为公有领域。

游戏内汽车音效另用到经过剪辑的 CC0 实车录音，文件、作者、取样范围和链接见 [车辆录音清单](../field/CREDITS.md)。实车录音用于游戏音效，单曲文件只有音乐。

## 维护与重建

正常构建只需 npm。运行版使用 assets 下的 mix-a.sfx、mix-b.sfx、mix-c.sfx 和 score.json，均嵌入 HTML。三个 .sfx 文件是带循环保护段的双声道 MP3。游戏按需解码一首，依据实际解码时长补偿编码器延迟。单独试听版为双声道 AAC，末尾有淡出。

如需重新混音，在仓库根目录运行下列命令。需要 Python、NumPy、SciPy、pyworld、praat-parselmouth 和提供 libmp3lame、AAC 的 FFmpeg。takes 下保存了实际使用的合成语音干声及音素时间，因此这些命令无需语音模型。

```sh
python -X utf8 art/score/print_vocals.py
python -X utf8 art/score/arrange.py
python -X utf8 art/score/master.py
python -X utf8 art/score/booklet.py
npm run build
```

- lyrics.py 保存词稿。lines.py 保存每个演唱音节的干声位置、目标拍点、音高和滑音。
- vocals.py、print_vocals.py 对元音和辅音分别调整时长，制作主唱和复唱轨。
- studio.py、arrange.py 生成乐器及歌曲。给 arrange.py 添加 `--stems` 可另存分轨。build/score 中有 PCM 母带和逐句时间表。
- master.py 生成游戏资源。如果项目目录旁有 outputs 文件夹，会在那里另存 M4A 和三首歌的串烧。booklet.py 用相同时间表生成 LRC 和可阅读的歌本。
- speech.py 为可选的干声制作工具。若需要重新录制词稿，需另行准备 Piper TTS、ONNX、ONNX Runtime 和上述语音库。项目没有分发语音模型或模型权重。将三个语音库及配套配置按 lj、john、cori-high 命名，扩展名分别为 .onnx 和 .onnx.json，放在 build/voice 后运行 lyrics.py。干声变化后应重新检查 lines.py 中的音节中心。
