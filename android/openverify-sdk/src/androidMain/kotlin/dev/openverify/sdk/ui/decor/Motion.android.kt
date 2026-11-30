package dev.openverify.sdk.ui.decor

import android.animation.ValueAnimator
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember

/** Android: animators are disabled when the system's animator duration scale is 0. */
@Composable
internal actual fun reduceMotion(): Boolean = remember { !ValueAnimator.areAnimatorsEnabled() }
