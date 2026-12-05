package com.jvergara.viaclara

import android.webkit.JavascriptInterface
import java.net.HttpURLConnection
import java.net.URL
import javax.net.ssl.HttpsURLConnection

/**
 * VÍA CLARA · v1.0.0 · Autor: Jairo Vergara De La Ossa · Lenguaje: Kotlin
 *
 * Puente JavaScript ⇄ Android (en JS: window.ViaClaraAndroid).
 * Expone solo lo necesario y valida cada entrada.
 */
class JsBridge(private val act: MainActivity) {

    /** Devuelve la base normativa actualizada (texto JSON) o cadena vacía si se usa la integrada. */
    @JavascriptInterface
    fun getData(): String = NormasUpdater.storedContent(act) ?: ""

    /** Descarga un paquete de normas desde una dirección https, verifica la firma y lo instala. */
    @JavascriptInterface
    fun checkUpdate(url: String) {
        Thread {
            val result = try {
                val u = URL(url)
                require(u.protocol == "https") { "Solo se permiten direcciones https" }
                val con = (u.openConnection() as HttpsURLConnection).apply {
                    connectTimeout = 12000; readTimeout = 20000; instanceFollowRedirects = true
                    setRequestProperty("Accept", "application/json")
                    setRequestProperty("User-Agent", "ViaClara/${BuildConfig.VERSION_NAME}")
                }
                try {
                    if (con.responseCode != HttpURLConnection.HTTP_OK) throw IllegalStateException("El servidor respondió ${con.responseCode}")
                    val bytes = con.inputStream.use { NormasUpdater.readLimited(it) }
                    NormasUpdater.install(act, String(bytes, Charsets.UTF_8))
                } finally { con.disconnect() }
            } catch (e: Exception) {
                NormasUpdater.Result(false, "No se pudo actualizar: ${e.message ?: "sin conexión"}")
            }
            act.sendResult(result)
        }.start()
    }

    /** Abre el selector de archivos para importar un paquete firmado. */
    @JavascriptInterface
    fun importPackage() { act.runOnUiThread { act.pickPackage() } }

    /** Borra la base actualizada y vuelve a la integrada en la app. */
    @JavascriptInterface
    fun resetData() { NormasUpdater.reset(act) }

    /** Abre enlaces externos permitidos (sitios .gov.co, OpenStreetMap, geo:). */
    @JavascriptInterface
    fun openUrl(url: String) { act.runOnUiThread { act.openExternal(url) } }

    @JavascriptInterface
    fun appVersion(): String = BuildConfig.VERSION_NAME
}
