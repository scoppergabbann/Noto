package expo.modules.noto

import android.content.Intent
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.lifecycleScope
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.launch
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NotoToolsModule : Module() {
  private val wake = { sendEvent("quickEntry") }
  override fun definition() = ModuleDefinition {
    Name("NotoTools")
    Events("quickEntry")
    OnStartObserving { QuickEntry.notifyJs = wake }
    OnStopObserving { if (QuickEntry.notifyJs === wake) QuickEntry.notifyJs = null }
    OnDestroy {
      if (QuickEntry.notifyJs === wake) QuickEntry.notifyJs = null
      ReceiptScan.cancel()
    }
    Function("takeQuick") { QuickEntry.pending.getAndSet(null) }
    AsyncFunction("googleToken") { clientId: String, nonce: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity !is LifecycleOwner || activity.packageName != "com.scoppergabbann.noto.internal") {
        promise.resolve(null)
      } else {
        activity.lifecycleScope.launch {
          try {
            val option = GetSignInWithGoogleOption.Builder(clientId).setNonce(nonce).build()
            val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
            val response = CredentialManager.create(activity).getCredential(activity, request)
            promise.resolve(GoogleIdTokenCredential.createFrom(response.credential.data).idToken)
          } catch (_: GetCredentialCancellationException) {
            promise.resolve("")
          } catch (_: Exception) {
            promise.resolve(null)
          }
        }
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("clearGoogle") { promise: Promise ->
      val activity = appContext.currentActivity
      if (activity !is LifecycleOwner) {
        promise.resolve(false)
      } else {
        activity.lifecycleScope.launch {
          try {
            CredentialManager.create(activity).clearCredentialState(ClearCredentialStateRequest())
            promise.resolve(true)
          } catch (_: Exception) {
            promise.resolve(false)
          }
        }
      }
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("scan") { source: String, promise: Promise ->
      val activity = appContext.currentActivity
      if (activity == null || source !in listOf("camera","gallery") || ReceiptScan.callback != null) {
        promise.resolve(mapOf("status" to "failed"))
      } else {
        ReceiptScan.callback = { status, text -> promise.resolve(mapOf("status" to status, "text" to text)) }
        try {
          activity.startActivity(Intent(activity, ReceiptScan::class.java).setAction(source))
        } catch (_: Exception) {
          ReceiptScan.cancel()
        }
      }
    }.runOnQueue(Queues.MAIN)
  }
}
