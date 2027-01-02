package io.github.dongbacterium.kbias;

import android.Manifest;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** 화면의 종 버튼이 부르는 다리 */
@CapacitorPlugin(name = "Alerts", permissions = @Permission(alias = "alerts", strings = { Manifest.permission.POST_NOTIFICATIONS }))
public class AlertsPlugin extends Plugin {

    private void answer(PluginCall call) {
        boolean ok = Alerts.allowed(getContext());
        call.resolve(new JSObject().put("on", ok && Alerts.isOn(getContext())).put("blocked", !ok));
    }

    @PluginMethod
    public void state(PluginCall call) {
        answer(call);
    }

    @PluginMethod
    public void turnOn(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("alerts") != PermissionState.GRANTED) requestPermissionForAlias("alerts", call, "asked");
        else asked(call);
    }

    @PermissionCallback
    private void asked(PluginCall call) {
        if (Alerts.allowed(getContext())) Alerts.turnOn(getContext());
        answer(call);
    }

    @PluginMethod
    public void turnOff(PluginCall call) {
        Alerts.turnOff(getContext());
        answer(call);
    }
}
