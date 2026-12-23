package expo.modules.noto

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.view.WindowManager
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityLifecycleListener
import java.util.concurrent.atomic.AtomicReference

// Consume an action exactly once, even if JS has not started yet. No URI or extras.
internal object QuickEntry {
  const val EXPENSE = "expo.modules.noto.EXPENSE"
  const val INCOME = "expo.modules.noto.INCOME"
  val pending = AtomicReference<String?>(null)
  @Volatile var notifyJs: (() -> Unit)? = null

  fun receive(intent: Intent): Boolean {
    val action = when (intent.action) {
      EXPENSE -> "expense"
      INCOME -> "income"
      else -> return false
    }
    intent.action = Intent.ACTION_MAIN
    intent.data = null
    intent.replaceExtras(null as Bundle?)
    intent.clipData = null
    if (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY == 0) {
      pending.set(action)
      notifyJs?.invoke()
    }
    return true
  }
}

class NotoPackage : Package {
  override fun createReactActivityLifecycleListeners(activityContext: Context) = listOf<ReactActivityLifecycleListener>(
    object : ReactActivityLifecycleListener {
      override fun onCreate(activity: Activity, savedInstanceState: Bundle?) {
        activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
        if (Build.VERSION.SDK_INT >= 33) activity.setRecentsScreenshotEnabled(false)
        activity.intent?.let { QuickEntry.receive(it) }
      }
      override fun onNewIntent(intent: Intent) = QuickEntry.receive(intent)
    }
  )
}
