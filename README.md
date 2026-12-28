# 縁日ピンボール (EnnichiPinball)

**このリポジトリは練習用です。** 開発と Git の練習を目的に公開しています。動作は保証しません。

縁日をテーマにした、スロット付きのピンボールゲームです。ゲーム本体は HTML、CSS、JavaScript で書き、Android アプリ (`net10.0-android`) の WebView で表示します。

## 遊び方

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
