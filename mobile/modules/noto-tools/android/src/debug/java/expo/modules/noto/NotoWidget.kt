package expo.modules.noto

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

class NotoWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    val views = RemoteViews(context.packageName, R.layout.noto_quick)
    fun bind(button: Int, action: String) {
      val intent = Intent(action).setClassName(context, context.packageName + ".MainActivity")
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
      views.setOnClickPendingIntent(button, PendingIntent.getActivity(context, button, intent, PendingIntent.FLAG_IMMUTABLE))
    }
    bind(R.id.noto_expense, QuickEntry.EXPENSE)
    bind(R.id.noto_income, QuickEntry.INCOME)
    manager.updateAppWidget(ids, views)
  }
}
