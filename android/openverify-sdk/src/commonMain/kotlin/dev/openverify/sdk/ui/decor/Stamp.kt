package dev.openverify.sdk.ui.decor

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import dev.openverify.sdk.ui.theme.LocalDecorations

/** The stamp's resting angle, in degrees. */
internal const val STAMP_ROTATION: Float = -8f

/** How the stamp is drawn at one moment of its landing. */
internal data class StampPose(val scale: Float, val alpha: Float, val rotation: Float)

/**
 * The stamp's landing at [progress] (0 to 1, clamped): it drops from half again its size and clear,
 * turning a little, onto its resting pose, as a rubber stamp is pressed onto paper.
 */
internal fun stampPose(progress: Float): StampPose {
    val t = progress.coerceIn(0f, 1f)
    val eased = 1 - (1 - t) * (1 - t) * (1 - t)
    return StampPose(
        scale = 1.6f - 0.6f * eased,
        alpha = (t * 2.5f).coerceAtMost(1f),
        rotation = STAMP_ROTATION - 6f * (1 - eased),
    )
}

/**
 * The completion stamp: [text] in upper case inside a double outline, in the decorations' stamp ink,
 * turned [STAMP_ROTATION] degrees. Its one orchestrated motion is the landing ([stampPose]), skipped
 * when the system's animations are off ([reduceMotion]). It repeats the screen's heading as a
 * picture, so it is hidden from screen readers; its size does not follow the font scale (the heading
 * does).
 */
@Composable
internal fun Stamp(text: String, modifier: Modifier = Modifier, animate: Boolean = !reduceMotion()) {
    val ink = LocalDecorations.current.stamp
    val measurer = rememberTextMeasurer()
    val density = LocalDensity.current
    val label = remember(text) { text.uppercase() }
    val layout = remember(label, density, measurer) {
        with(density) {
            measurer.measure(
                text = label,
                style = TextStyle(
                    fontSize = 17.dp.toSp(),
                    lineHeight = 20.dp.toSp(),
                    fontWeight = FontWeight.Black,
                    letterSpacing = 0.12.em,
                    textAlign = TextAlign.Center,
                ),
                overflow = TextOverflow.Ellipsis,
                maxLines = 2,
                constraints = Constraints(maxWidth = 168.dp.roundToPx()),
            )
        }
    }
    val progress = remember { Animatable(if (animate) 0f else 1f) }
    LaunchedEffect(animate) {
        if (animate) progress.animateTo(1f, tween(durationMillis = 520)) else progress.snapTo(1f)
    }
    val width = with(density) { layout.size.width.toDp() } + 40.dp
    val height = with(density) { layout.size.height.toDp() } + 28.dp
    Spacer(
        modifier
            .testTag(DecorTags.STAMP)
            .clearAndSetSemantics { }
            .size(width, height)
            .graphicsLayer {
                val pose = stampPose(progress.value)
                scaleX = pose.scale
                scaleY = pose.scale
                alpha = pose.alpha * 0.9f
                rotationZ = pose.rotation
            }
            .drawWithCache {
                val outer = Stroke(width = 2.5.dp.toPx())
                val inner = Stroke(width = 1.dp.toPx())
                val inset = 5.dp.toPx()
                val corner = CornerRadius(4.dp.toPx())
                onDrawBehind {
                    drawRoundRect(ink, Offset(outer.width / 2, outer.width / 2), Size(size.width - outer.width, size.height - outer.width), corner, style = outer)
                    drawRoundRect(ink, Offset(inset, inset), Size(size.width - 2 * inset, size.height - 2 * inset), CornerRadius(2.dp.toPx()), style = inner)
                    drawText(
                        layout,
                        color = ink,
                        topLeft = Offset((size.width - layout.size.width) / 2, (size.height - layout.size.height) / 2),
                    )
                }
            },
    )
}
