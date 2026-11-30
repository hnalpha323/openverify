package dev.openverify.sdk.ui.decor

import androidx.compose.foundation.layout.Spacer
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.dp
import dev.openverify.sdk.ui.theme.LocalDecorations
import kotlin.math.PI
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.sin

/**
 * Guilloché line-work, the security-printing identity's main motif: fine interlaced curves, drawn thin
 * and faint, always decorative. The geometry is pure (and tested); the composables only stroke it.
 */

/** How many strands the header band interlaces. */
internal const val GUILLOCHE_STRANDS: Int = 9

/** The band's sampling step, in pixels. */
private const val BAND_STEP = 4f

/**
 * The header band's strands across a [width] by [height] box, each a polyline from x = 0 to x = [width],
 * sampled at the same x positions. Strand `i` is the sum of two cosines with the opposite phases `φ`
 * and `-2φ`, `φ = 2πi/n`; the mirror of strand `i` is strand `n - i`, so the band as a whole is
 * symmetric about its centre and needs no mirroring in a right-to-left language. Every point stays
 * inside the box. An empty box has no strands.
 */
internal fun guillocheBand(width: Float, height: Float): List<List<Offset>> {
    if (width <= 0f || height <= 0f) return emptyList()
    val samples = ceil(width / BAND_STEP).toInt().coerceAtLeast(1)
    val middle = height / 2
    return List(GUILLOCHE_STRANDS) { strand ->
        val phase = 2 * PI * strand / GUILLOCHE_STRANDS
        List(samples + 1) { index ->
            val x = width * index / samples
            val u = x / width - 0.5
            val envelope = 1 - 0.3 * cos(2 * PI * u)
            val wave = 0.27 * cos(6 * PI * u + phase) + 0.15 * cos(11 * PI * u - 2 * phase)
            Offset(x, (middle + height * envelope / 1.3 * wave).toFloat())
        }
    }
}

/**
 * A rosette of [radius] around (0, 0): two rings of smooth lobed curves, an outer `r(θ) = R(0.74 + 0.24
 * cos 8θ)` and an inner `r(θ) = R(0.40 + 0.14 cos 12θ)`, each curve turned a little from the last, so
 * their crossings read as a security-print medallion. Every point is within [radius]; each curve ends
 * where it starts.
 */
internal fun rosette(radius: Float): List<List<Offset>> {
    val points = 360
    fun ring(curves: Int, base: Double, depth: Double, lobes: Int) = List(curves) { curve ->
        val turn = 2 * PI * curve / (curves * lobes)
        List(points + 1) { index ->
            val theta = 2 * PI * index / points
            val r = radius * (base + depth * cos(lobes * theta))
            Offset((r * cos(theta + turn)).toFloat(), (r * sin(theta + turn)).toFloat())
        }
    }
    return ring(curves = 8, base = 0.74, depth = 0.24, lobes = 8) + ring(curves = 6, base = 0.40, depth = 0.14, lobes = 12)
}

/** A polyline as a path. */
internal fun List<Offset>.toPath(origin: Offset = Offset.Zero): Path = Path().also { path ->
    forEachIndexed { index, point ->
        if (index == 0) path.moveTo(origin.x + point.x, origin.y + point.y) else path.lineTo(origin.x + point.x, origin.y + point.y)
    }
}

/**
 * The guilloché band behind every screen's header: the strands in the decorations' line colour at low
 * opacity. Decorative: it has no semantics a screen reader could reach.
 */
@Composable
internal fun GuillocheBand(modifier: Modifier = Modifier) {
    val line = LocalDecorations.current.line
    Spacer(
        modifier
            .testTag(DecorTags.GUILLOCHE)
            .clearAndSetSemantics { }
            .drawWithCache {
                val paths = guillocheBand(size.width, size.height).map { it.toPath() }
                val stroke = Stroke(width = 0.8.dp.toPx())
                onDrawBehind { paths.forEach { drawPath(it, line, alpha = 0.42f, style = stroke) } }
            },
    )
}

/** A rosette centred in its box, as large as the box allows. Decorative, like the band. */
@Composable
internal fun Rosette(modifier: Modifier = Modifier, alpha: Float = 0.3f) {
    val line = LocalDecorations.current.line
    Spacer(
        modifier
            .clearAndSetSemantics { }
            .drawWithCache {
                val centre = Offset(size.width / 2, size.height / 2)
                val paths = rosette(minOf(size.width, size.height) / 2).map { it.toPath(centre) }
                val stroke = Stroke(width = 0.7.dp.toPx())
                onDrawBehind { paths.forEach { drawPath(it, line, alpha = alpha, style = stroke) } }
            },
    )
}
