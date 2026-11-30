package dev.openverify.sdk.ui.decor

import androidx.compose.runtime.Composable

/**
 * Whether the person has turned animations off (Android: the animator duration scale is 0, "Remove
 * animations"). The SDK's one orchestrated motion, the completion stamp's landing, is skipped then:
 * the stamp is drawn at rest at once.
 */
@Composable
internal expect fun reduceMotion(): Boolean
