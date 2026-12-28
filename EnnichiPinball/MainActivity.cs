using Android.Content.PM;
using Android.Graphics;
using Android.Views;
using Android.Webkit;

namespace EnnichiPinball;

/// <summary>Assets/index.html のゲームを全画面で表示するだけの Activity。</summary>
[Activity(
    Label = "@string/app_name",
    MainLauncher = true,
    Theme = "@style/AppTheme",
    ScreenOrientation = ScreenOrientation.Portrait,
    LaunchMode = LaunchMode.SingleTask,
    ConfigurationChanges = ConfigChanges.Orientation | ConfigChanges.ScreenSize | ConfigChanges.SmallestScreenSize
        | ConfigChanges.ScreenLayout | ConfigChanges.Density | ConfigChanges.UiMode
        | ConfigChanges.Keyboard | ConfigChanges.KeyboardHidden | ConfigChanges.Navigation)]
public class MainActivity : Activity
{
    private const string GameUrl = "file:///android_asset/index.html";
    private WebView? _web;

    protected override void OnCreate(Bundle? savedInstanceState)
    {
        base.OnCreate(savedInstanceState);

        var web = new WebView(this);
        web.SetBackgroundColor(Color.Rgb(12, 18, 48));
        web.OverScrollMode = OverScrollMode.Never;
        web.KeepScreenOn = true;                              // 遊んでいる間は画面を消さない

        WebSettings settings = web.Settings;
        settings.JavaScriptEnabled = true;
        settings.DomStorageEnabled = true;                    // 最高得点と設定の保存
        settings.MediaPlaybackRequiresUserGesture = false;
        settings.TextZoom = 100;                              // 端末の文字サイズ設定で崩れないようにする
        settings.SetSupportZoom(false);

        // 画面端のタップが「戻る」ジェスチャーと誤認されにくいようにする
        web.LayoutChange += (_, e) =>
            web.SystemGestureExclusionRects = new List<Rect> { new Rect(0, 0, e.Right - e.Left, e.Bottom - e.Top) };

        SetContentView(web);
        _web = web;
        HideSystemBars();
        web.LoadUrl(GameUrl);
    }

    public override void OnWindowFocusChanged(bool hasFocus)
    {
        base.OnWindowFocusChanged(hasFocus);
        if (hasFocus) HideSystemBars();
    }

    protected override void OnPause()
    {
        _web?.EvaluateJavascript("window.EnnichiApp && EnnichiApp.pause()", null);
        _web?.OnPause();
        base.OnPause();
    }

    protected override void OnResume()
    {
        base.OnResume();
        _web?.OnResume();
        _web?.EvaluateJavascript("window.EnnichiApp && EnnichiApp.resume()", null);
    }

    protected override void OnDestroy()
    {
        _web?.Destroy();
        _web = null;
        base.OnDestroy();
    }

    /// <summary>ステータスバーとナビゲーションバーを隠す。端から引き出すと一時的に表示される。</summary>
    private void HideSystemBars()
    {
        IWindowInsetsController? bars = Window?.InsetsController;
        if (bars is null) return;
        bars.SystemBarsBehavior = (int)WindowInsetsControllerBehavior.ShowTransientBarsBySwipe;
        bars.Hide(WindowInsets.Type.SystemBars());
    }
}
