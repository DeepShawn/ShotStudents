package io.github.deepshawn.astro;

import android.app.Activity;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** A single-origin, offline host. No file access, network permission or JavaScript bridge. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView game;
    private FrameLayout root;
    private LinearLayout status;
    private TextView message;
    private Button retry;
    private boolean ready;

    private static String mime(String path) {
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".woff")) return "font/woff";
        if (path.endsWith(".html")) return "text/html";
        return "application/octet-stream";
    }

    private final class LocalAssets extends WebViewClient {
        private final AssetManager assets;
        LocalAssets(AssetManager assets) { this.assets = assets; }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recover(view);
            return true;
        }

        @Override public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError error) {
            if (req.isForMainFrame()) view.post(() -> recover(view));
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (view != game) return;
            // Module execution populates the dock. A WebView missing JS features should not
            // leave the player on a blank or unresponsive lobby.
            view.evaluateJavascript("!!document.querySelector('#dock button')", result -> {
                if (game != view) return;
                if ("true".equals(result)) {
                    ready = true;
                    status.setVisibility(View.GONE);
                } else {
                    recover(view);
                }
            });
        }

        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return true;
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri uri = req.getUrl();
            String path = uri.getPath();
            if ("https".equals(uri.getScheme()) && HOST.equals(uri.getAuthority()) &&
                    path != null && path.startsWith("/") && !path.contains("..")) {
                try {
                    String type = mime(path);
                    return new WebResourceResponse(type, type.startsWith("text/") ? "UTF-8" : null,
                            assets.open("game" + path));
                } catch (IOException ignored) { /* return local 404 */ }
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(5, 14, 28));
        status = new LinearLayout(this);
        status.setOrientation(LinearLayout.VERTICAL);
        status.setGravity(Gravity.CENTER);
        status.setBackgroundColor(Color.rgb(5, 14, 28));
        status.setClickable(true);
        ImageView logo = new ImageView(this);
        logo.setImageDrawable(getApplicationInfo().loadIcon(getPackageManager()));
        int iconSize = Math.round(getResources().getDisplayMetrics().density * 64);
        status.addView(logo, iconSize, iconSize);
        TextView title = new TextView(this);
        title.setText("星 际 射 手");
        title.setTextSize(25);
        title.setGravity(Gravity.CENTER);
        title.setTextColor(Color.WHITE);
        title.setPadding(0, iconSize / 5, 0, iconSize / 6);
        status.addView(title);
        message = new TextView(this);
        message.setTextSize(15);
        message.setTextColor(Color.rgb(196, 216, 235));
        message.setGravity(Gravity.CENTER);
        message.setPadding(20, 0, 20, iconSize / 4);
        status.addView(message);
        retry = new Button(this);
        retry.setText("重新加载");
        retry.setBackgroundColor(Color.rgb(255, 192, 59));
        retry.setTextColor(Color.rgb(14, 25, 40));
        retry.setOnClickListener(v -> launch());
        status.addView(retry, ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        root.addView(status);
        setContentView(root);
        message.setText("正在加载本地资源…");
        retry.setVisibility(View.GONE);
        root.post(this::launch);
    }

    private void launch() {
        if (isFinishing() || isDestroyed() || game != null) return;
        message.setText("正在加载本地资源…");
        retry.setVisibility(View.GONE);
        try {
            game = new WebView(this);
        } catch (RuntimeException missingProvider) {
            recover(null);
            return;
        }
        game.setBackgroundColor(Color.rgb(5, 14, 28));
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        game.setWebViewClient(new LocalAssets(getAssets()));
        root.addView(game, 0, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        game.loadUrl("https://" + HOST + "/index.html");
    }

    private void releaseGame() {
        ready = false;
        if (game == null) return;
        WebView old = game;
        game = null;
        root.removeView(old);
        old.destroy();
    }

    private void recover(WebView view) {
        if (view != game || isFinishing() || isDestroyed()) return;
        releaseGame();
        message.setText("游戏画面加载失败。请重试，或更新 Android 系统 WebView 后再启动。");
        retry.setVisibility(View.VISIBLE);
        status.setVisibility(View.VISIBLE);
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) return;
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController insets = getWindow().getInsetsController();
            if (insets != null) {
                insets.hide(WindowInsets.Type.systemBars());
                insets.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN |
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                    View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override protected void onPause() {
        if (ready) game.evaluateJavascript("window.dispatchEvent(new Event('astro-pause'))", null);
        if (game != null) game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (game != null) game.onResume();
    }

    @Override public void onBackPressed() {
        if (!ready) { finish(); return; }
        game.evaluateJavascript("(function(){if(!document.getElementById('arena') || " +
                "(document.getElementById('arena').hidden && document.getElementById('shade').hidden))" +
                "return false; window.dispatchEvent(new Event('astro-back'));return true;})()",
                value -> { if (!"true".equals(value)) finish(); });
    }

    @Override protected void onDestroy() {
        releaseGame();
        super.onDestroy();
    }
}
