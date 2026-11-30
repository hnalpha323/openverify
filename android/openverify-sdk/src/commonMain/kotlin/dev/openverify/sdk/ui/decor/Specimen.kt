package dev.openverify.sdk.ui.decor

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import dev.openverify.sdk.ui.theme.LocalDecorations
import dev.openverify.sdk.ui.theme.LocalSessionLook
import dev.openverify.sdk.ui.theme.MonoStyle

/** ID-1 card proportions (85.60 mm x 53.98 mm), the shape of most identity cards and licences. */
internal const val ID1_ASPECT: Float = 85.60f / 53.98f

/**
 * The specimen card's two machine-readable lines: TD1's 30 characters each, for the fictional
 * "Utopia" (`UTO`) that specimen documents use, and the word `SPECIMEN`. Decorative only; never data.
 */
internal val SPECIMEN_MRZ: List<String> = listOf(
    "I<UTO<<<<<<<<<<<<<<<0<<<<<<<<<",
    "SPECIMEN<<<<<<<<<<<<<<<<<<<<<<",
)

/**
 * The word on the specimen card: the organisation's display name, else OpenVerify's own name with the
 * built-in theme only, upper case. An operator's flow with no display name shows no word: it never
 * shows OpenVerify's name.
 */
internal fun specimenWordmark(organization: String?, builtIn: Boolean): String? =
    organization?.trim()?.takeIf { it.isNotEmpty() }?.uppercase() ?: if (builtIn) "OPENVERIFY" else null

/**
 * The consent screen's specimen card: an ID-1 card in the theme's surface with a hairline border, the
 * wordmark, a portrait placeholder, three redacted label and value rows, a rosette, a turned stamp
 * outline and the two machine-readable lines. It is a picture of the kind of document the flow asks
 * for; it carries no data and nothing a screen reader reads. It mirrors in a right-to-left language,
 * except for the machine-readable lines, which are left to right on every document. Its drawing does
 * not follow the font scale.
 */
@Composable
internal fun SpecimenCard(modifier: Modifier = Modifier) {
    val colours = MaterialTheme.colorScheme
    val decorations = LocalDecorations.current
    val wordmark = specimenWordmark(LocalSessionLook.current.organizationDisplayName, decorations.builtIn)
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val measurer = rememberTextMeasurer()
    val shape = MaterialTheme.shapes.medium
    Spacer(
        modifier
            .testTag(DecorTags.SPECIMEN)
            .clearAndSetSemantics { }
            .widthIn(max = 380.dp)
            .fillMaxWidth()
            .aspectRatio(ID1_ASPECT)
            .clip(shape)
            .background(colours.background)
            .border(1.dp, colours.outlineVariant, shape)
            .drawWithCache {
                val w = size.width
                val h = size.height
                val pad = w * 0.06f
                // x of a box of width [width] whose start edge is [start] from the layout's start.
                fun x(start: Float, width: Float = 0f) = if (rtl) w - start - width else start
                val rosette = rosette(h * 0.34f).map { it.toPath(Offset(x(w * 0.80f), h * 0.44f)) }
                val word = wordmark?.let {
                    measurer.measure(
                        it,
                        TextStyle(fontSize = (h * 0.088f).toSp(), fontWeight = FontWeight.Black, letterSpacing = 0.14.em),
                        overflow = TextOverflow.Ellipsis,
                        maxLines = 1,
                        constraints = Constraints(maxWidth = (w * 0.62f).toInt()),
                    )
                }
                val mrzSize = ((w - 2 * pad) / (SPECIMEN_MRZ[0].length * 0.64f)).toSp()
                // Machine-readable lines are left to right on every document, in every language.
                val mrz = SPECIMEN_MRZ.map { line ->
                    measurer.measure(
                        line,
                        MonoStyle.copy(fontSize = mrzSize, letterSpacing = 0.em, textDirection = TextDirection.Ltr),
                        maxLines = 1,
                        softWrap = false,
                    )
                }
                val hairline = 1.dp.toPx()
                val dashed = Stroke(width = hairline, pathEffect = PathEffect.dashPathEffect(floatArrayOf(4.dp.toPx(), 3.dp.toPx())))
                val portrait = Rect(Offset(x(pad, w * 0.24f), h * 0.27f), Size(w * 0.24f, h * 0.40f))
                val rowsStart = pad + w * 0.29f
                val rows = listOf(0.29f to 0.22f, 0.42f to 0.16f, 0.55f to 0.19f)
                val mrzTop = h - pad * 0.8f - mrz.sumOf { it.size.height }
                onDrawBehind {
                    rosette.forEach { drawPath(it, decorations.line, alpha = 0.28f, style = Stroke(width = 0.7.dp.toPx())) }
                    word?.let { drawText(it, color = colours.onSurface, topLeft = Offset(x(pad, it.size.width.toFloat()), pad * 0.9f)) }
                    // The portrait placeholder: a dashed frame, a head and shoulders.
                    drawRect(colours.outline, portrait.topLeft, portrait.size, style = dashed)
                    val head = Offset(portrait.center.x, portrait.top + portrait.height * 0.40f)
                    drawCircle(colours.outline, radius = portrait.width * 0.17f, center = head, style = Stroke(width = 1.4.dp.toPx()))
                    drawArc(
                        colours.outline,
                        startAngle = 200f,
                        sweepAngle = 140f,
                        useCenter = false,
                        topLeft = Offset(portrait.center.x - portrait.width * 0.32f, portrait.top + portrait.height * 0.64f),
                        size = Size(portrait.width * 0.64f, portrait.height * 0.5f),
                        style = Stroke(width = 1.4.dp.toPx()),
                    )
                    // Redacted rows: a micro-label bar above a value bar.
                    rows.forEach { (top, value) ->
                        drawRoundRect(colours.outline, Offset(x(rowsStart, w * 0.08f), h * top), Size(w * 0.08f, h * 0.02f), CornerRadius(hairline), alpha = 0.5f)
                        drawRoundRect(colours.onSurface, Offset(x(rowsStart, w * value), h * (top + 0.04f)), Size(w * value, h * 0.032f), CornerRadius(hairline), alpha = 0.42f)
                    }
                    // The stamp outline, turned, in the stamp's ink.
                    val stampCentre = Offset(x(w * 0.79f), h * 0.64f)
                    rotate(if (rtl) 12f else -12f, stampCentre) {
                        val stamp = Size(w * 0.22f, h * 0.13f)
                        val corner = stampCentre - Offset(stamp.width / 2, stamp.height / 2)
                        drawRoundRect(decorations.stamp, corner, stamp, CornerRadius(2.dp.toPx()), alpha = 0.75f, style = Stroke(width = 2.dp.toPx()))
                        val inset = 3.5.dp.toPx()
                        drawRoundRect(decorations.stamp, corner + Offset(inset, inset), Size(stamp.width - 2 * inset, stamp.height - 2 * inset), alpha = 0.6f, style = Stroke(width = hairline))
                        for (line in 0..1) {
                            val y = stampCentre.y + (line - 0.5f) * stamp.height * 0.28f
                            drawLine(decorations.stamp, Offset(stampCentre.x - stamp.width * 0.28f, y), Offset(stampCentre.x + stamp.width * 0.28f, y), strokeWidth = 2.dp.toPx(), alpha = 0.6f)
                        }
                    }
                    // The machine-readable zone under a dashed rule.
                    drawLine(colours.outlineVariant, Offset(pad, mrzTop - pad * 0.35f), Offset(w - pad, mrzTop - pad * 0.35f), strokeWidth = hairline, pathEffect = dashed.pathEffect)
                    var top = mrzTop
                    mrz.forEach {
                        drawText(it, color = colours.onSurfaceVariant, topLeft = Offset(pad, top))
                        top += it.size.height
                    }
                }
            },
    )
}
