package com.okimonkey.okifit;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;

public class OkiQuickWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        for (int id : ids) {
            RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.oki_quick_widget);
            connect(context, v, R.id.widget_today, "/", 11);
            connect(context, v, R.id.widget_train, "/train", 12);
            connect(context, v, R.id.widget_food, "/nutrition", 13);
            manager.updateAppWidget(id, v);
        }
    }
    private void connect(Context context, RemoteViews views, int view, String route, int code) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.putExtra("okiRoute", route);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        views.setOnClickPendingIntent(view, PendingIntent.getActivity(context, code, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
    }
}
