# 縁日ピンボール (EnnichiPinball)

**Androidアプリ練習用

# 遊び方

PC では `EnnichiPinball/Assets/index.html` をブラウザーで開きます。

| 操作 | PC | スマホ |
|---|---|---|
| 左フリッパー | ← または Z | 画面の左半分をタップ |
| 右フリッパー | → または / | 画面の右半分をタップ |
| 発射 | スペースキーを長押しして離す | 右半分を下に引いて離す |
| 一時停止 | P | 右上のボタン |

Android 端末へのインストール手順は `手順書.html` にまとめています。

## 構成

| 場所 | 内容 |
|---|---|
| `EnnichiPinball/Assets/` | ゲーム本体 |
| `EnnichiPinball/MainActivity.cs` | ゲームを全画面で表示する Activity |
| `EnnichiPinball/Assets/js/config.js` | 難易度と出現率の調整値 |

絵柄は図形で描き、効果音はプログラムで合成しています。
