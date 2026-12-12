package com.example

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.graphics.Color as AndroidColor
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.material3.Scaffold
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.viewinterop.AndroidView
import com.example.ui.theme.MyApplicationTheme
import java.io.IOException

private const val ASSET_HOST = "appassets.androidplatform.net"
private const val START_URL = "https://$ASSET_HOST/index.html"

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
    )
    setContent {
      MyApplicationTheme(darkTheme = true, dynamicColor = false) {
        CreativeStudioHostScreen()
      }
    }
  }
}

private class AndroidStudioBridge(private val context: Context) {
  @JavascriptInterface
  fun copyToClipboard(text: String) {
    val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
    clipboard?.setPrimaryClip(ClipData.newPlainText("AI Creative Studio", text))
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun CreativeStudioHostScreen() {
  val context = LocalContext.current
  var webViewRef by remember { mutableStateOf<WebView?>(null) }

  BackHandler(enabled = webViewRef?.canGoBack() == true) {
    webViewRef?.goBack()
  }

  Scaffold(
    modifier = Modifier.fillMaxSize(),
    containerColor = Color(0xFF070811),
    contentWindowInsets = WindowInsets.safeDrawing,
  ) { innerPadding ->
    Box(
      modifier = Modifier
        .fillMaxSize()
        .background(Color(0xFF070811))
        .padding(innerPadding),
    ) {
      AndroidView(
        modifier = Modifier
          .fillMaxSize()
          .testTag("studio_webview"),
        factory = { ctx ->
          WebView(ctx).apply {
            setBackgroundColor(AndroidColor.parseColor("#070811"))
            settings.apply {
              javaScriptEnabled = true
              domStorageEnabled = true
              databaseEnabled = true
              allowFileAccess = false
              allowContentAccess = false
              mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
              setSupportZoom(false)
              builtInZoomControls = false
              displayZoomControls = false
              useWideViewPort = true
              loadWithOverviewMode = true
            }
            addJavascriptInterface(AndroidStudioBridge(context.applicationContext), "AndroidBridge")
            webViewClient = object : WebViewClient() {
              override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?,
              ): WebResourceResponse? {
                val uri = request?.url ?: return null
                if (uri.host != ASSET_HOST) return null
                val rawPath = uri.path?.removePrefix("/")?.ifEmpty { "index.html" } ?: "index.html"
                val safePath = rawPath.substringBefore("?").substringBefore("#")
                if (safePath.contains("..")) return null
                return try {
                  val inputStream = ctx.assets.open(safePath)
                  WebResourceResponse(mimeTypeFor(safePath), "UTF-8", inputStream)
                } catch (_: IOException) {
                  null
                }
              }

              override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?,
              ): Boolean {
                val uri = request?.url ?: return false
                if (uri.host == ASSET_HOST || uri.scheme == "about") {
                  return false
                }
                if (uri.scheme == "http" || uri.scheme == "https") {
                  runCatching {
                    ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(uri.toString())))
                  }
                  return true
                }
                return true
              }
            }
            loadUrl(START_URL)
            webViewRef = this
          }
        },
        update = { webView ->
          webViewRef = webView
        },
      )
    }
  }
}

private fun mimeTypeFor(path: String): String =
  when {
    path.endsWith(".html", ignoreCase = true) -> "text/html"
    path.endsWith(".css", ignoreCase = true) -> "text/css"
    path.endsWith(".js", ignoreCase = true) -> "application/javascript"
    path.endsWith(".json", ignoreCase = true) -> "application/json"
    path.endsWith(".svg", ignoreCase = true) -> "image/svg+xml"
    path.endsWith(".png", ignoreCase = true) -> "image/png"
    else -> "application/octet-stream"
  }
