# Conserva los métodos que JavaScript llama en el puente
-keepattributes JavascriptInterface
-keepclassmembers class com.jvergara.viaclara.JsBridge {
    @android.webkit.JavascriptInterface <methods>;
}
