package com.jvergara.viaclara

import android.content.Context
import android.util.Base64
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.InputStream
import java.security.KeyFactory
import java.security.Signature
import java.security.spec.X509EncodedKeySpec

/**
 * VÍA CLARA · v1.0.0 · Autor: Jairo Vergara De La Ossa · Lenguaje: Kotlin
 *
 * Actualización segura de la base normativa (Ley 769 de 2002 y modificaciones).
 *
 * Formato del paquete (lo crea herramientas/firmar_normas.py):
 *   { "formato": "via-clara-normas", "version": "AAAA.MM.DD",
 *     "contenido": "<JSON de normas como texto>", "firma": "<ECDSA P-256 SHA-256 en Base64>" }
 *
 * Reglas: la firma debe verificarse con la llave pública integrada, la versión debe ser más
 * nueva que la que está en uso, el esquema debe ser compatible y el tamaño máximo es 2 MB.
 * Si algo falla, la app sigue usando los datos anteriores.
 */
object NormasUpdater {

    /** Llave pública (X.509 SubjectPublicKeyInfo, Base64). Pareja de herramientas/llave_privada.pem. */
    private const val PUBLIC_KEY =
        "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE6C1c8L6ccnfJHmXNR7Zz8FhXaZ/qyZieKirk+Gj7miDxFKKmb7RFCKLzh/cgXcjZDkWWf3Jvi2IwysDKPDMNTQ=="

    /** Versión de la base que viene dentro de la app (debe coincidir con assets/www normas). */
    const val BUILTIN_VERSION = "2026.12.05"
    private const val SUPPORTED_SCHEMA = 1
    private const val MAX_BYTES = 2_000_000
    private const val FILE_NAME = "normas.json"
    private val VERSION_RX = Regex("^\\d{4}\\.\\d{2}\\.\\d{2}$")

    data class Result(val ok: Boolean, val message: String, val version: String? = null, val same: Boolean = false)

    /** Lee un flujo con límite de tamaño para evitar archivos gigantes. */
    fun readLimited(input: InputStream): ByteArray {
        val out = ByteArrayOutputStream(); val buf = ByteArray(16 * 1024); var total = 0
        while (true) {
            val n = input.read(buf); if (n < 0) break
            total += n; require(total <= MAX_BYTES) { "El archivo supera 2 MB" }
            out.write(buf, 0, n)
        }
        return out.toByteArray()
    }

    private fun file(ctx: Context) = File(ctx.filesDir, FILE_NAME)

    /** Contenido de la base actualizada guardada, o null si se usa la integrada. */
    fun storedContent(ctx: Context): String? = file(ctx).takeIf { it.exists() }?.readText(Charsets.UTF_8)

    /** Versión que está en uso ahora (guardada o integrada). */
    private fun currentVersion(ctx: Context): String =
        storedContent(ctx)?.let { runCatching { JSONObject(it).getString("version") }.getOrNull() } ?: BUILTIN_VERSION

    /** Verifica la firma ECDSA del contenido con la llave pública integrada. */
    private fun verify(contenido: String, firmaB64: String): Boolean = try {
        val key = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(Base64.decode(PUBLIC_KEY, Base64.DEFAULT)))
        Signature.getInstance("SHA256withECDSA").run {
            initVerify(key); update(contenido.toByteArray(Charsets.UTF_8)); verify(Base64.decode(firmaB64, Base64.DEFAULT))
        }
    } catch (e: Exception) { false }

    /** Valida e instala un paquete. Escribe primero en un archivo temporal y luego lo reemplaza. */
    fun install(ctx: Context, packageText: String): Result {
        val pkg = try { JSONObject(packageText) } catch (e: Exception) { return Result(false, "El archivo no es un paquete de normas válido.") }
        if (pkg.optString("formato") != "via-clara-normas") return Result(false, "Formato de paquete desconocido.")
        val contenido = pkg.optString("contenido"); val firma = pkg.optString("firma")
        if (contenido.isEmpty() || firma.isEmpty()) return Result(false, "Al paquete le falta el contenido o la firma.")
        if (!verify(contenido, firma)) return Result(false, "⚠️ La firma digital no es válida. El paquete fue rechazado por seguridad.")
        val data = try { JSONObject(contenido) } catch (e: Exception) { return Result(false, "El contenido firmado está dañado.") }
        val version = data.optString("version")
        if (!VERSION_RX.matches(version)) return Result(false, "Versión no válida: $version")
        if (data.optInt("esquema", 1) > SUPPORTED_SCHEMA) return Result(false, "Este paquete requiere una versión más nueva de la app.")
        for (campo in listOf("uvb", "tipos", "situaciones", "leyes")) if (!data.has(campo)) return Result(false, "Falta el campo obligatorio «$campo».")
        val actual = currentVersion(ctx)
        if (version <= actual) return Result(false, "Ya tiene la versión más reciente ($actual).", actual, same = true)
        val tmp = File(ctx.filesDir, "$FILE_NAME.tmp")
        tmp.writeText(contenido, Charsets.UTF_8)
        if (!tmp.renameTo(file(ctx))) { tmp.delete(); return Result(false, "No se pudo guardar la actualización.") }
        return Result(true, "Normas actualizadas a la versión $version.", version)
    }

    /** Vuelve a la base integrada. */
    fun reset(ctx: Context) { file(ctx).delete() }
}
