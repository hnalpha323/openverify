package dev.openverify.sdk.ui.theme

import androidx.compose.material3.Typography
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp

/** Headlines are set slightly tight (-0.01 em). */
internal val HEADLINE_TRACKING = (-0.01).em

/** Micro-labels are letter-spaced (0.1 em, within the identity's 0.08 to 0.14 em). */
internal val LABEL_TRACKING = 0.1.em

/**
 * The SDK's type scale (the security-printing identity): the system's own font families only, never a
 * bundled or downloaded font (C198.4, CONTRIBUTING.md rule 4). The character comes from weight, size
 * and spacing: large, heavy, slightly tight headlines; letter-spaced micro-labels; and the system's
 * monospace for codes and machine-readable lines ([MonoStyle]). Body text keeps Material's sizes, so a
 * person's font scale applies to every text as before.
 */
internal val OpenVerifyTypography: Typography = Typography().let { base ->
    fun headline(style: TextStyle) = style.copy(fontWeight = FontWeight.ExtraBold, letterSpacing = HEADLINE_TRACKING)
    fun label(style: TextStyle) = style.copy(fontWeight = FontWeight.SemiBold, letterSpacing = LABEL_TRACKING)
    base.copy(
        displayLarge = headline(base.displayLarge),
        displayMedium = headline(base.displayMedium),
        displaySmall = headline(base.displaySmall),
        headlineLarge = headline(base.headlineLarge),
        headlineMedium = headline(base.headlineMedium),
        headlineSmall = headline(base.headlineSmall.copy(fontSize = 28.sp, lineHeight = 34.sp)),
        titleLarge = base.titleLarge.copy(fontWeight = FontWeight.Bold, letterSpacing = HEADLINE_TRACKING),
        titleMedium = base.titleMedium.copy(fontWeight = FontWeight.SemiBold),
        titleSmall = base.titleSmall.copy(fontWeight = FontWeight.SemiBold),
        labelLarge = base.labelLarge.copy(fontWeight = FontWeight.SemiBold, letterSpacing = 0.02.em),
        labelMedium = label(base.labelMedium),
        labelSmall = label(base.labelSmall),
    )
}

/** The system monospace, for codes, counts and the decorative machine-readable lines. */
internal val MonoStyle: TextStyle = TextStyle(fontFamily = FontFamily.Monospace, letterSpacing = 0.04.em)
