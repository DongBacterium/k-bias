package io.github.dongbacterium.kbias;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** 속보 알림. 서버 없이 기기가 15분마다 작은 파일(data/alert.json)을 읽어, 처음 보는 큰 소식만 알린다 */
final class Alerts {

    static final String PATH = "path";
    private static final String FILE = MainActivity.SITE + "data/alert.json", CHANNEL = "breaking";
    private static final int JOB = 1;
    private static final long MIN = 60_000L;

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("alerts", Context.MODE_PRIVATE);
    }

    static boolean isOn(Context c) {
        return prefs(c).getBoolean("on", false);
    }

    static boolean allowed(Context c) {
        return c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    static void turnOn(Context c) {
        prefs(c).edit().putBoolean("on", true).apply();
        c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(CHANNEL, c.getString(R.string.alert_channel), NotificationManager.IMPORTANCE_DEFAULT));
        JobInfo job = new JobInfo.Builder(JOB, new ComponentName(c, AlertJob.class)).setPeriodic(15 * MIN).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build();
        c.getSystemService(JobScheduler.class).schedule(job);
        // 켜자마자 지난 소식이 쏟아지지 않게, 지금 있는 것은 본 것으로 적어 둔다
        new Thread(() -> check(c, true)).start();
    }

    static void turnOff(Context c) {
        prefs(c).edit().putBoolean("on", false).apply();
        c.getSystemService(JobScheduler.class).cancel(JOB);
    }

    /** 새 소식이 있으면 가장 많이 보도된 것 하나만 알린다. 밤 11시부터 아침 7시까지, 그리고 앞선 알림 뒤 30분 동안은 쉰다 */
    static void check(Context c, boolean quiet) {
        try {
            SharedPreferences p = prefs(c);
            long now = System.currentTimeMillis();
            int hour = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
            if (!quiet && (!isOn(c) || !allowed(c) || hour >= 23 || hour < 7 || now - p.getLong("last", 0) < 30 * MIN)) return;
            JSONArray list = new JSONArray(read(FILE + "?t=" + now / MIN));
            List<String> seen = new ArrayList<>(Arrays.asList(p.getString("seen", "").split(" ")));
            JSONObject top = null;
            for (int i = 0; i < list.length(); i++) {
                JSONObject o = list.getJSONObject(i);
                if (seen.contains(o.getString("x"))) continue;
                seen.add(o.getString("x"));
                if (top == null && now - o.getLong("d") < 180 * MIN) top = o;
            }
            SharedPreferences.Editor e = p.edit().putString("seen", String.join(" ", seen.subList(Math.max(0, seen.size() - 300), seen.size())));
            if (top != null && !quiet) {
                show(c, top);
                e.putLong("last", now);
            }
            e.apply();
        } catch (Exception ignored) {
            // 연결이 안 되면 다음 차례에 다시 본다
        }
    }

    private static void show(Context c, JSONObject o) throws Exception {
        String id = o.getString("x"), title = o.getString("t"), body = o.getString("b");
        Intent open = new Intent(c, MainActivity.class).setAction(Intent.ACTION_VIEW).putExtra(PATH, "/issue/" + id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(c, id.hashCode(), open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new Notification.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_alert).setColor(0xFF7058E0).setContentTitle(title).setContentText(body)
            .setStyle(new Notification.BigTextStyle().setBigContentTitle(title).bigText(body)).setContentIntent(tap).setAutoCancel(true).build();
        c.getSystemService(NotificationManager.class).notify(id.hashCode(), n);
    }

    private static String read(String url) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(10_000);
        h.setReadTimeout(10_000);
        try (InputStream in = h.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int k; (k = in.read(b)) > 0 && out.size() < 200_000; ) out.write(b, 0, k);
            return out.toString("UTF-8");
        } finally {
            h.disconnect();
        }
    }

    private Alerts() {}
}
