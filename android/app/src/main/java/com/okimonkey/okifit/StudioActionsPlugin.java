package com.okimonkey.okifit;
import android.content.Intent;
import android.speech.tts.TextToSpeech;
import java.util.Locale;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "StudioActions")
public class StudioActionsPlugin extends Plugin {
    private TextToSpeech tts;
    private boolean ready = false;
    @Override public void load() {
        tts = new TextToSpeech(getContext(), status -> { ready = status == TextToSpeech.SUCCESS; });
    }
    @PluginMethod public void speak(PluginCall call) {
        if (!ready || tts == null) { call.reject("Speech engine not ready"); return; }
        String text = call.getString("text", "");
        if (text.isEmpty() || text.length() > 240) { call.reject("Invalid cue"); return; }
        Locale locale = "zh-CN".equals(call.getString("lang")) ? Locale.SIMPLIFIED_CHINESE : Locale.US;
        if (tts.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) { call.reject("Voice language unavailable"); return; }
        if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "oki-cue") == TextToSpeech.ERROR) { call.reject("Speech unavailable"); return; }
        call.resolve();
    }
    @PluginMethod public void stop(PluginCall call) { if (tts != null) tts.stop(); call.resolve(); }
    @PluginMethod public void consumeRoute(PluginCall call) {
        Intent intent = getActivity().getIntent();
        String route = intent == null ? null : intent.getStringExtra("okiRoute");
        if (intent != null) intent.removeExtra("okiRoute");
        JSObject result = new JSObject();
        if (allowed(route)) result.put("route", route);
        call.resolve(result);
    }
    private boolean allowed(String route) { return "/".equals(route) || "/train".equals(route) || "/nutrition".equals(route); }
    @Override protected void handleOnNewIntent(Intent intent) {
        String route = intent == null ? null : intent.getStringExtra("okiRoute");
        if (allowed(route)) {
            JSObject data = new JSObject(); data.put("route", route);
            notifyListeners("widgetRoute", data, true);
        }
    }
    @Override protected void handleOnDestroy() { if (tts != null) { tts.stop(); tts.shutdown(); } }
}
