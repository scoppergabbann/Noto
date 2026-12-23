package expo.modules.noto

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.WindowManager
import android.widget.Button
import android.widget.FrameLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.camera.core.CameraSelector
import androidx.camera.core.ImageCapture
import androidx.camera.core.ImageCaptureException
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.core.content.ContextCompat
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions

// No image file, JS image preview, result intent or saved instance state.
class ReceiptScan : ComponentActivity() {
  companion object {
    @Volatile var callback: ((String, String) -> Unit)? = null
    fun cancel() {
      val pending = callback
      callback = null
      pending?.invoke("failed", "")
    }
  }

  private val request = callback
  private var choosing = false
  private var completed = false
  private val permission = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
    if (it) camera() else complete("denied")
  }
  private val gallery = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { response ->
    choosing = false
    val uri = response.data?.data
    if (response.resultCode != Activity.RESULT_OK || uri == null) {
      complete("cancelled")
    } else if (uri.scheme != "content") {
      complete("denied")
    } else {
      Thread {
        try {
          val image = InputImage.fromFilePath(applicationContext, uri)
          runOnUiThread { recognize(image) }
        } catch (_: Exception) {
          runOnUiThread { complete("failed") }
        }
      }.start()
    }
  }

  override fun onCreate(state: Bundle?) {
    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
    if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false)
    super.onCreate(state)
    if (request == null || state != null) return complete("cancelled")
    setContentView(TextView(this).apply {
      gravity = Gravity.CENTER
      setText(R.string.noto_reading)
      setTextColor(Color.WHITE)
      setBackgroundColor(Color.rgb(73,54,40))
    })
    try {
      if (intent.action == "camera") permission.launch(Manifest.permission.CAMERA)
      else {
        choosing = true
        gallery.launch(Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
          type = "image/*"
          addCategory(Intent.CATEGORY_OPENABLE)
          putExtra(Intent.EXTRA_LOCAL_ONLY, true)
        })
      }
    } catch (_: Exception) {
      complete("denied")
    }
  }

  private fun camera() {
    val executor = ContextCompat.getMainExecutor(this)
    val view = PreviewView(this)
    val shutter = Button(this).apply {
      setText(R.string.noto_capture)
      isEnabled = false
    }
    val margin = (48 * resources.displayMetrics.density).toInt()
    setContentView(FrameLayout(this).apply {
      addView(view)
      addView(shutter, FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL).apply {
        bottomMargin = margin
      })
    })
    val provider = ProcessCameraProvider.getInstance(this)
    provider.addListener({
      if (isDestroyed || isFinishing) return@addListener
      try {
        val preview = Preview.Builder().build().also { it.setSurfaceProvider(view.surfaceProvider) }
        val capture = ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY).build()
        provider.get().bindToLifecycle(this, CameraSelector.DEFAULT_BACK_CAMERA, preview, capture)
        shutter.isEnabled = true
        shutter.setOnClickListener {
          shutter.isEnabled = false
          shutter.setText(R.string.noto_reading)
          capture.targetRotation = view.display.rotation
          capture.takePicture(executor, object : ImageCapture.OnImageCapturedCallback() {
            override fun onCaptureSuccess(frame: ImageProxy) {
              try {
                recognize(InputImage.fromBitmap(frame.toBitmap(), frame.imageInfo.rotationDegrees))
              } catch (_: Exception) {
                complete("failed")
              } finally {
                frame.close()
              }
            }
            override fun onError(exception: ImageCaptureException) = complete("failed")
          })
        }
      } catch (_: Exception) {
        complete("failed")
      }
    }, executor)
  }

  private fun recognize(image: InputImage) {
    if (isFinishing || isDestroyed || completed) return
    try {
      val reader = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      reader.process(image).addOnCompleteListener { result ->
        reader.close()
        if (!result.isSuccessful) return@addOnCompleteListener complete("failed")
        val lines = result.result.textBlocks.flatMap { it.lines }.sortedBy { it.boundingBox?.centerY() }
        val rows = mutableListOf<MutableList<com.google.mlkit.vision.text.Text.Line>>()
        var lastY = -1000
        for (line in lines.take(100)) {
          val box = line.boundingBox
          if (box == null || rows.isEmpty() || box.centerY() - lastY >= box.height() / 2) {
            rows.add(mutableListOf())
            lastY = box?.centerY() ?: -1000
          }
          rows.last().add(line)
        }
        val text = rows.joinToString("\n") { row ->
          row.sortedBy { it.boundingBox?.left }.joinToString(" ") { it.text }
        }
        complete("ok", text.take(4096))
      }
    } catch (_: Exception) {
      complete("failed")
    }
  }

  private fun complete(status: String, text: String = "") {
    if (completed) return
    completed = true
    if (request === callback) {
      callback = null
      request?.invoke(status, text)
    }
    finish()
  }

  override fun onStop() {
    super.onStop()
    if (!choosing && !completed) complete("cancelled")
  }

  override fun onDestroy() {
    if (request === callback) cancel()
    super.onDestroy()
  }
}
