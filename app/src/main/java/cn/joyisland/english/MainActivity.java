package cn.joyisland.english;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

public final class MainActivity extends Activity {
    private static final int WRITE_REPORT = 101;
    private WebView game;
    private String pendingExport;

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(17, 154, 248));
        game = new WebView(this);
        game.setBackgroundColor(Color.TRANSPARENT);
        root.addView(game);
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets edge = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                view.setPadding(edge.left, edge.top, edge.right, edge.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);
        game.setOverScrollMode(View.OVER_SCROLL_NEVER);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        game.addJavascriptInterface(new IslandBridge(this), "Island");
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        game.loadUrl("file:///android_asset/index.html");
    }

    @Override public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        game.evaluateJavascript("typeof goBack === 'function' && goBack()", handled -> {
            if (!"true".equals(handled)) finish();
        });
    }

    @Override protected void onPause() {
        game.evaluateJavascript("window.setPaused && setPaused(true)", null);
        game.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        game.onResume();
        game.evaluateJavascript("window.setPaused && setPaused(false)", null);
    }

    @Override protected void onDestroy() {
        game.removeJavascriptInterface("Island");
        ((ViewGroup) game.getParent()).removeView(game);
        game.destroy();
        super.onDestroy();
    }

    void exportJson(String report) {
        if (isFinishing() || isDestroyed() || pendingExport != null) return;
        pendingExport = report;
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, getString(R.string.export_title));
        try {
            startActivityForResult(intent, WRITE_REPORT);
        } catch (ActivityNotFoundException ex) {
            pendingExport = null;
            message(R.string.save_error);
        }
    }

    private void message(int id) {
        Toast.makeText(getApplicationContext(), id, Toast.LENGTH_SHORT).show();
    }

    @Override protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != WRITE_REPORT) return;
        String json = pendingExport;
        pendingExport = null;
        if (result != RESULT_OK) return;
        Uri uri = data == null ? null : data.getData();
        if (uri == null || json == null || !"content".equals(uri.getScheme())) {
            message(R.string.save_error);
            return;
        }
        new Thread(() -> {
            try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException("No document stream");
                out.write(json.getBytes(StandardCharsets.UTF_8));
            } catch (IOException | SecurityException ex) {
                runOnUiThread(() -> message(R.string.save_error));
                return;
            }
            runOnUiThread(() -> message(R.string.saved));
        }, "island-export").start();
    }
}

final class IslandBridge {
    private final MainActivity owner;
    IslandBridge(MainActivity owner) { this.owner = owner; }

    @JavascriptInterface public void exportReport(String report) {
        owner.runOnUiThread(() -> owner.exportJson(report));
    }

    @JavascriptInterface public void buzz(int milliseconds) {
        Vibrator vibrator = owner.getSystemService(Vibrator.class);
        if (vibrator != null && vibrator.hasVibrator()) {
            vibrator.vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(80, milliseconds)),
                    VibrationEffect.DEFAULT_AMPLITUDE));
        }
    }
}
