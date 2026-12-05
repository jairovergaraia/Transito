package com.jvergara.viaclara

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.webkit.GeolocationPermissions
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import org.json.JSONObject

/**
 * VÍA CLARA · Código Nacional de Tránsito de Colombia ilustrado
 * Autor   : Jairo Vergara De La Ossa
 * Versión : 1.0.0 (compilación 1)
 * Lenguaje: Kotlin (Android nativo) + JavaScript / HTML5 / CSS3 (interfaz en assets/www)
 *
 * La interfaz se sirve desde un origen https virtual (appassets.androidplatform.net) para que:
 *  - la ubicación (geolocalización) funcione en un contexto seguro,
 *  - los mapas de OpenStreetMap reciban un "Referer" válido,
 *  - el almacenamiento local (ajustes, caché) persista.
 */
class MainActivity : Activity() {

    companion object {
        const val ASSET_HOST = "appassets.androidplatform.net"
        const val START_URL = "https://$ASSET_HOST/assets/www/index.html"
        private const val REQ_LOCATION = 41
        private const val REQ_IMPORT = 42
    }

    lateinit var web: WebView
        private set

    /** Solicitud de ubicación pendiente mientras el usuario responde el permiso. */
    private var geoCallback: GeolocationPermissions.Callback? = null
    private var geoOrigin: String? = null

    /** Crea el WebView, sus ajustes seguros, el puente y los clientes de navegación. */
    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        web = WebView(this)
        web.setBackgroundColor(Color.parseColor("#0B3D91"))
        setContentView(web)

        with(web.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            setGeolocationEnabled(true)
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
            mediaPlaybackRequiresUserGesture = true
            textZoom = 100
            // Identificación de la app ante OpenStreetMap (política de uso de mosaicos)
            userAgentString = "$userAgentString ViaClara/${BuildConfig.VERSION_NAME} (Android)"
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web.addJavascriptInterface(JsBridge(this), "ViaClaraAndroid")

        web.webViewClient = object : WebViewClient() {
            /** Sirve los archivos de assets/ bajo el origen https virtual. */
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                val u = request.url
                if (u.host != ASSET_HOST) return null
                val path = u.path?.removePrefix("/assets/") ?: return null
                if (path.contains("..")) return WebResourceResponse("text/plain", "utf-8", 403, "Prohibido", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
                return try {
                    WebResourceResponse(mimeOf(path), "utf-8", assets.open(path))
                } catch (e: Exception) {
                    WebResourceResponse("text/plain", "utf-8", 404, "No encontrado", emptyMap(), java.io.ByteArrayInputStream(ByteArray(0)))
                }
            }

            /** Solo se navega dentro de la app; los enlaces externos se abren fuera si están permitidos. */
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == ASSET_HOST) return false
                openExternal(request.url.toString())
                return true
            }
        }

        web.webChromeClient = object : WebChromeClient() {
            /** La página pide ubicación: se solicita el permiso de Android si aún no está concedido. */
            override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
                if (!origin.contains(ASSET_HOST)) { callback.invoke(origin, false, false); return }
                if (hasLocation()) { callback.invoke(origin, true, false); return }
                geoCallback = callback; geoOrigin = origin
                requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION), REQ_LOCATION)
            }
        }

        if (savedInstanceState != null) web.restoreState(savedInstanceState) else web.loadUrl(START_URL)
    }

    private fun hasLocation() =
        checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
        checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_LOCATION) {
            val ok = grantResults.any { it == PackageManager.PERMISSION_GRANTED }
            geoCallback?.invoke(geoOrigin, ok, false)
            geoCallback = null; geoOrigin = null
        }
    }

    /** Tipo MIME según la extensión del archivo servido. */
    private fun mimeOf(path: String): String = when (path.substringAfterLast('.').lowercase()) {
        "html" -> "text/html"; "js" -> "application/javascript"; "css" -> "text/css"
        "json" -> "application/json"; "webp" -> "image/webp"; "png" -> "image/png"
        "svg" -> "image/svg+xml"; else -> "application/octet-stream"
    }

    /**
     * Abre enlaces fuera de la app solo si son seguros:
     * https de sitios oficiales (.gov.co), OpenStreetMap, o direcciones geo: para la app de mapas.
     */
    fun openExternal(url: String) {
        val uri = Uri.parse(url)
        val host = uri.host?.lowercase() ?: ""
        val allowed = when (uri.scheme) {
            "geo" -> true
            "https" -> host.endsWith(".gov.co") || host == "gov.co" || host.endsWith("openstreetmap.org") || host == "www.simit.org.co" || host == "simit.org.co"
            else -> false
        }
        if (!allowed) { Toast.makeText(this, getString(R.string.link_blocked), Toast.LENGTH_SHORT).show(); return }
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri))
        } catch (e: ActivityNotFoundException) {
            if (uri.scheme == "geo") {
                // Sin app de mapas: se abre el punto en OpenStreetMap
                val ll = uri.schemeSpecificPart.substringBefore('?')
                val (la, lo) = ll.split(',').let { (it.getOrNull(0) ?: "") to (it.getOrNull(1) ?: "") }
                openExternal("https://www.openstreetmap.org/?mlat=$la&mlon=$lo#map=18/$la/$lo")
            } else Toast.makeText(this, getString(R.string.no_app), Toast.LENGTH_LONG).show()
        }
    }

    /** Abre el selector de archivos para importar un paquete de normas firmado. */
    fun pickPackage() {
        val i = Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*")
            .putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/json", "text/plain", "application/octet-stream"))
        startActivityForResult(i, REQ_IMPORT)
    }

    @Deprecated("Se mantiene por compatibilidad con Android 8 a 12")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_IMPORT || resultCode != RESULT_OK) return
        val uri = data?.data ?: return
        Thread {
            val result = try {
                val bytes = contentResolver.openInputStream(uri)?.use { NormasUpdater.readLimited(it) }
                    ?: throw IllegalStateException("No se pudo leer el archivo")
                NormasUpdater.install(this, String(bytes, Charsets.UTF_8))
            } catch (e: Exception) {
                NormasUpdater.Result(false, e.message ?: "Error al importar")
            }
            sendResult(result)
        }.start()
    }

    /** Envía a JavaScript el resultado de una actualización (window.onUpdateResult). */
    fun sendResult(r: NormasUpdater.Result) {
        val json = JSONObject().put("ok", r.ok).put("message", r.message).put("version", r.version ?: "").put("same", r.same).toString()
        runOnUiThread { web.evaluateJavascript("window.onUpdateResult && window.onUpdateResult($json)", null) }
    }

    @Deprecated("Se mantiene por compatibilidad con Android 8 a 12")
    override fun onBackPressed() {
        // La app web maneja primero el «volver»; si no hay a dónde volver, se cierra.
        web.evaluateJavascript("(window.viaBack && window.viaBack()) ? 'si' : 'no'") { r ->
            if (r == null || !r.contains("si")) finish()
        }
    }

    override fun onSaveInstanceState(outState: Bundle) { super.onSaveInstanceState(outState); web.saveState(outState) }
    override fun onPause() { web.onPause(); super.onPause() }
    override fun onResume() { super.onResume(); web.onResume() }
    override fun onDestroy() { web.destroy(); super.onDestroy() }
}
