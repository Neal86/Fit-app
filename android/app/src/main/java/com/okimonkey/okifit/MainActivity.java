package com.okimonkey.okifit;
import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
    @Override protected void onCreate(Bundle state) { registerPlugin(StudioActionsPlugin.class); super.onCreate(state); }
    @Override protected void onNewIntent(Intent intent) { setIntent(intent); super.onNewIntent(intent); }
}
