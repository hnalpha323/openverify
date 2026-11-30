package dev.openverify.demo

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.border
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import kotlin.math.PI
import kotlin.math.cos

/**
 * The demo's own look, in OpenVerify's security-printing identity (the SDK's theme is internal, so a
 * host styles its own screens, plan C190.7): the identity's light and dark palettes, square-ish
 * corners, heavy headlines and letter-spaced micro-labels over the system fonts, and a guilloché band
 * in the header. Decorations are hidden from screen readers.
 */

private val Light = lightColorScheme(
    primary = Color(0xff3354cc),
    onPrimary = Color(0xffffffff),
    primaryContainer = Color(0xffeef1f6),
    onPrimaryContainer = Color(0xff131a29),
    secondaryContainer = Color(0xffdde4f7),
    onSecondaryContainer = Color(0xff131a29),
    background = Color(0xffeef1f6),
    onBackground = Color(0xff131a29),
    surface = Color(0xfffbfcfe),
    onSurface = Color(0xff131a29),
    surfaceVariant = Color(0xffeef1f6),
    onSurfaceVariant = Color(0xff47526a),
    surfaceContainer = Color(0xffeef1f6),
    surfaceContainerHighest = Color(0xfffbfcfe),
    outline = Color(0xff6b768d),
    outlineVariant = Color(0xffd3d9e4),
    error = Color(0xffb0212d),
)

private val Dark = darkColorScheme(
    primary = Color(0xff6a83ef),
    onPrimary = Color(0xff0d121b),
    primaryContainer = Color(0xff141b27),
    onPrimaryContainer = Color(0xffe4e9f2),
    secondaryContainer = Color(0xff253043),
    onSecondaryContainer = Color(0xffe4e9f2),
    background = Color(0xff0d121b),
    onBackground = Color(0xffe4e9f2),
    surface = Color(0xff141b27),
    onSurface = Color(0xffe4e9f2),
    surfaceVariant = Color(0xff141b27),
    onSurfaceVariant = Color(0xffa6b0c3),
    surfaceContainer = Color(0xff0d121b),
    surfaceContainerHighest = Color(0xff141b27),
    outline = Color(0xff7884a0),
    outlineVariant = Color(0xff253043),
    error = Color(0xffff8f85),
)

/** Guilloché teal, a decorative accent only (never text): light and dark. */
private val GuillocheLight = Color(0xff2b7774)
private val GuillocheDark = Color(0xff4fd1c1)

private val DemoTypography = Typography().let { base ->
    base.copy(
        headlineMedium = base.headlineMedium.copy(fontWeight = FontWeight.ExtraBold, letterSpacing = (-0.01).em, fontSize = 30.sp, lineHeight = 36.sp),
        titleMedium = base.titleMedium.copy(fontWeight = FontWeight.Bold),
        titleSmall = base.titleSmall.copy(fontWeight = FontWeight.SemiBold, letterSpacing = 0.1.em),
    )
}

/** The demo's own theme (plan C190.7): the identity's palettes, following the device's dark setting. */
@Composable
internal fun DemoTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (isSystemInDarkTheme()) Dark else Light,
        typography = DemoTypography,
        shapes = Shapes(
            extraSmall = RoundedCornerShape(4.dp),
            small = RoundedCornerShape(6.dp),
            medium = RoundedCornerShape(6.dp),
            large = RoundedCornerShape(8.dp),
            extraLarge = RoundedCornerShape(12.dp),
        ),
        content = content,
    )
}

/** The system monospace for the header's micro-text. */
private val Mono = TextStyle(fontFamily = FontFamily.Monospace, fontSize = 11.sp, letterSpacing = 0.12.em)

/**
 * The header: the guilloché band behind the wordmark and a mono micro-label. The wordmark is the
 * product's name, read once; the band and the micro-label are decorative.
 */
@Composable
internal fun DemoHeader(modifier: Modifier = Modifier) {
    val line = if (isSystemInDarkTheme()) GuillocheDark else GuillocheLight
    Box(modifier.fillMaxWidth().height(96.dp)) {
        Canvas(Modifier.fillMaxWidth().height(96.dp).clearAndSetSemantics { }) {
            val strands = 9
            for (strand in 0 until strands) {
                val phase = 2 * PI * strand / strands
                val path = Path()
                val steps = (size.width / 4).toInt().coerceAtLeast(1)
                for (index in 0..steps) {
                    val x = size.width * index / steps
                    val u = x / size.width - 0.5
                    val y = size.height * (0.62 + 0.2 * cos(6 * PI * u + phase) + 0.1 * cos(11 * PI * u - 2 * phase))
                    if (index == 0) path.moveTo(x, y.toFloat()) else path.lineTo(x, y.toFloat())
                }
                drawPath(path, line, alpha = 0.4f, style = Stroke(width = 0.8.dp.toPx()))
            }
            drawLine(line, Offset(0f, size.height - 1), Offset(size.width, size.height - 1), alpha = 0.25f)
        }
        Row(
            Modifier.padding(horizontal = 20.dp, vertical = 18.dp),
            verticalAlignment = Alignment.Bottom,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                text = "OPENVERIFY",
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Black, letterSpacing = 0.14.em),
                color = MaterialTheme.colorScheme.onBackground,
            )
            Text(
                text = "DEMO",
                style = Mono,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(bottom = 3.dp).clearAndSetSemantics { },
            )
        }
    }
}

/** A section's micro-label: letter-spaced, semibold, in the muted ink. */
@Composable
internal fun MicroLabel(text: String, modifier: Modifier = Modifier) {
    Text(text = text, style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = modifier)
}

/** A document-like panel: the surface with a hairline border, square-ish corners and no shadow. */
@Composable
internal fun Panel(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    Surface(
        color = MaterialTheme.colorScheme.surface,
        shape = MaterialTheme.shapes.medium,
        modifier = modifier.fillMaxWidth().border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.medium),
    ) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(14.dp), content = content)
    }
}

/** The page's footer rule: two machine-readable lines for the fictional Utopia, decorative only. */
@Composable
internal fun MrzFooter(modifier: Modifier = Modifier) {
    Column(modifier.fillMaxWidth().clearAndSetSemantics { }) {
        listOf("I<UTO<<<<<<<<<<<<<<<0<<<<<<<<<", "DEMO<<SANDBOX<<HARNESS<<<<<<<<").forEach {
            Text(text = it, style = Mono, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        }
    }
}
