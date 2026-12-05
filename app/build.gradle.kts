// VÍA CLARA · módulo de la app Android (Kotlin) · Autor: Jairo Vergara De La Ossa
plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.jvergara.viaclara"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.jvergara.viaclara"
        minSdk = 26          // Android 8.0 o superior
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            // Firma de depuración para instalación directa. Para Play Store use su propio keystore.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
    // No comprimir WebP ni JSON dentro del APK (se leen más rápido)
    androidResources { noCompress += listOf("webp", "json") }
}

dependencies {
    // Sin dependencias externas: WebView, org.json y java.security vienen con Android
}
