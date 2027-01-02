package io.github.dongbacterium.kbias;

import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatDelegate;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    static final String SITE = "https://dongbacterium.github.io/k-bias/";

    @Override
    protected void attachBaseContext(Context base) {
        // 오래된 웹뷰는 어두운 화면을 몰라 글은 밝게, 바탕은 어둡게 나온다. 그때는 모두 밝게 둔다
        if (webView() < 105) AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_NO);
        super.attachBaseContext(base);
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(AlertsPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        paint();
        // 뒤로 가기: 창을 닫거나 앞 화면으로 가고, 첫 화면에서만 앱을 나간다
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null) moveTaskToBack(true);
                else getBridge().getWebView().evaluateJavascript("!!(window.__back && window.__back())", (done) -> { if (!"true".equals(done)) moveTaskToBack(true); });
            }
        });
        if (savedInstanceState == null) open(getIntent());
    }

    private static int webView() {
        try {
            return Integer.parseInt(WebView.getCurrentWebViewPackage().versionName.split("\\.")[0]);
        } catch (RuntimeException e) {
            return 999;
        }
    }

    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        paint();
    }

    /** 글이 뜨기 전과 상태 표시줄 뒤의 바탕을 화면과 같은 색으로 둔다. 어두운 화면으로 바꾸면 함께 바뀐다 */
    private void paint() {
        getWindow().setBackgroundDrawableResource(R.color.page);
        if (getBridge() != null) getBridge().getWebView().setBackgroundColor(getColor(R.color.page));
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        open(intent);
    }

    private void open(Intent intent) {
        String path = intent == null ? null : intent.getStringExtra(Alerts.PATH);
        // 알림을 누르면 그 이슈로 간다. 다른 앱이 아무 주소나 넣지 못하게 모양을 확인한다
        if (path != null && path.matches("/issue/[0-9a-f]{6,16}") && getBridge() != null) getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(SITE + "#" + path));
        else openShared(intent);
    }

    /** 공유로 받은 글을 재보기 화면으로 넘긴다 */
    private void openShared(Intent intent) {
        if (intent == null || !Intent.ACTION_SEND.equals(intent.getAction()) || getBridge() == null) return;
        String title = intent.getStringExtra(Intent.EXTRA_SUBJECT);
        String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        String shared = title != null && !title.trim().isEmpty() ? title : text;
        if (shared == null || shared.trim().isEmpty()) return;
        if (shared.length() > 300) shared = shared.substring(0, 300);
        String url = SITE + "?text=" + Uri.encode(shared);
        getBridge().getWebView().post(() -> getBridge().getWebView().loadUrl(url));
    }
}
