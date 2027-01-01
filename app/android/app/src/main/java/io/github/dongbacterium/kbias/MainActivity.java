package io.github.dongbacterium.kbias;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final String SITE = "https://dongbacterium.github.io/k-bias/";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (savedInstanceState == null) openShared(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        openShared(intent);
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
