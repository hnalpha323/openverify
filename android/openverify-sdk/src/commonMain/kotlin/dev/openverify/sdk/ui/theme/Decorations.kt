package dev.openverify.sdk.ui.theme

import androidx.compose.runtime.ProvidableCompositionLocal
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color

/**
 * The colours of the security-printing identity's decorations (the guilloché line-work, the rosette,
 * the stamp and the viewfinder stage). They are not palette tokens and never carry text a person must
 * read or meaning (each decoration is hidden from screen readers), so they have no contrast
 * requirement:
 * - [line]: the guilloché and rosette strokes, drawn at low opacity;
 * - [stamp]: the stamp's ink;
 * - [stage]: the camera's stage behind the preview, dark in both variants, with [onStage] for the frame
 *   and the corner marks drawn on it.
 *
 * With the built-in theme ([builtIn]) the line is guilloché teal and the stamp violet. With an
 * operator's theme both are the operator's `primary`, so a branded flow never shows OpenVerify's
 * accents.
 */
internal data class Decorations(
    internal val line: Color,
    internal val stamp: Color,
    internal val stage: Color,
    internal val onStage: Color,
    internal val builtIn: Boolean,
)

/** The viewfinder stage, the same in both variants. */
private val STAGE = Color(0xff0c1517)

/** The decorations of a [variant], from the built-in accents or the operator's [primary]. */
internal fun decorationsOf(variant: ThemeVariant, builtIn: Boolean, primary: Color): Decorations {
    val dark = variant == ThemeVariant.DARK
    return Decorations(
        line = if (!builtIn) primary else if (dark) Color(0xff4fd1c1) else Color(0xff2b7774),
        stamp = if (!builtIn) primary else if (dark) Color(0xffc4a2ff) else Color(0xff5b3a9e),
        stage = STAGE,
        onStage = Color.White,
        builtIn = builtIn,
    )
}

/** The applied theme's decorations, provided by `OpenVerifyTheme`; the built-in light ones outside it. */
internal val LocalDecorations: ProvidableCompositionLocal<Decorations> = staticCompositionLocalOf {
    decorationsOf(ThemeVariant.LIGHT, builtIn = true, primary = BUILTIN_PALETTES.getValue(ThemeVariant.LIGHT)[ThemeToken.PRIMARY])
}
