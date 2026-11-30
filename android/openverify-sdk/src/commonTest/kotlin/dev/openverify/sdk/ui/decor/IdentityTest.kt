package dev.openverify.sdk.ui.decor

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.font.SystemFontFamily
import androidx.compose.ui.unit.em
import dev.openverify.sdk.ui.theme.BUILTIN_PALETTES
import dev.openverify.sdk.ui.theme.Decorations
import dev.openverify.sdk.ui.theme.MonoStyle
import dev.openverify.sdk.ui.theme.OpenVerifyTypography
import dev.openverify.sdk.ui.theme.ThemeToken
import dev.openverify.sdk.ui.theme.ThemeVariant
import dev.openverify.sdk.ui.theme.decorationsOf
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * The security-printing identity's pure parts (docs/tdd/android-visual-identity.tdd.md): the type scale
 * over the system fonts, the decorative accents and their operator override, the guilloché and rosette
 * geometry, the tile progress, the stamp's landing and the specimen card's lines.
 */
internal class IdentityTest {

    private fun colour(hex: Long) = Color(0xff000000 or hex)

    @Test
    fun headlinesAreHeavyAndTightOverTheSystemFont() {
        for (style in listOf(OpenVerifyTypography.headlineSmall, OpenVerifyTypography.headlineMedium, OpenVerifyTypography.displaySmall)) {
            assertEquals(FontWeight.ExtraBold, style.fontWeight)
            assertEquals((-0.01).em, style.letterSpacing)
            assertTrue(style.fontFamily == null || style.fontFamily is SystemFontFamily, "a system family, never a bundled font")
        }
    }

    @Test
    fun microLabelsAreLetterSpacedAndCodesAreMonospace() {
        for (style in listOf(OpenVerifyTypography.labelSmall, OpenVerifyTypography.labelMedium)) {
            val spacing = style.letterSpacing.value
            assertTrue(style.letterSpacing.isEm && spacing in 0.08f..0.14f, "micro-label tracking $spacing")
        }
        assertEquals(FontFamily.Monospace, MonoStyle.fontFamily)
    }

    @Test
    fun theBuiltInThemeDrawsTheIdentityAccents() {
        val primary = BUILTIN_PALETTES.getValue(ThemeVariant.LIGHT)[ThemeToken.PRIMARY]
        assertEquals(
            Decorations(line = colour(0x2b7774), stamp = colour(0x5b3a9e), stage = colour(0x0c1517), onStage = Color.White, builtIn = true),
            decorationsOf(ThemeVariant.LIGHT, builtIn = true, primary = primary),
        )
        val dark = decorationsOf(ThemeVariant.DARK, builtIn = true, primary = primary)
        assertEquals(colour(0x4fd1c1), dark.line)
        assertEquals(colour(0xc4a2ff), dark.stamp)
        assertEquals(colour(0x0c1517), dark.stage, "the viewfinder stage is dark in both themes")
    }

    @Test
    fun anOperatorThemeDrawsItsOwnPrimaryNeverTheIdentityAccents() {
        val brand = colour(0x0b6e4f)
        for (variant in ThemeVariant.entries) {
            val decorations = decorationsOf(variant, builtIn = false, primary = brand)
            assertEquals(brand, decorations.line)
            assertEquals(brand, decorations.stamp)
            assertEquals(false, decorations.builtIn)
        }
    }

    @Test
    fun theGuillocheBandIsSymmetricSoItNeedsNoMirroringInRightToLeft() {
        val strands = guillocheBand(width = 360f, height = 48f)
        assertEquals(GUILLOCHE_STRANDS, strands.size)
        for ((index, strand) in strands.withIndex()) {
            assertEquals(0f, strand.first().x)
            assertEquals(360f, strand.last().x, 0.001f)
            assertTrue(strand.all { it.y in 0f..48f }, "inside the band")
            // The mirror image of every strand is a strand of the band (strand n - i).
            val mirror = strands[(GUILLOCHE_STRANDS - index) % GUILLOCHE_STRANDS]
            for ((at, point) in strand.withIndex()) {
                val opposite = mirror[strand.lastIndex - at]
                assertEquals(360f - point.x, opposite.x, 0.01f)
                assertEquals(point.y, opposite.y, 0.01f, "strand $index at x=${point.x}")
            }
        }
        assertTrue(strands.any { strand -> strand.any { abs(it.y - 24f) > 12f } }, "the strands are waves, not lines")
        assertEquals(strands, guillocheBand(width = 360f, height = 48f), "deterministic")
        assertEquals(emptyList(), guillocheBand(width = 0f, height = 48f))
    }

    @Test
    fun aRosetteIsClosedCurvesWithinItsRadius() {
        val curves = rosette(radius = 100f)
        assertTrue(curves.isNotEmpty())
        for (curve in curves) {
            assertEquals(curve.first().x, curve.last().x, 0.01f)
            assertEquals(curve.first().y, curve.last().y, 0.01f)
            for (point in curve) assertTrue(hypot(point.x, point.y) <= 100.01f)
        }
        assertTrue(curves.flatten().any { hypot(it.x, it.y) > 80f }, "it reaches its radius")
    }

    @Test
    fun theTileProgressCountsInTwoDigitMonospacePairs() {
        assertEquals("01/06", progressCount(1, 6))
        assertEquals("02/02", progressCount(2, 2))
        assertEquals("12/14", progressCount(12, 14))
        assertEquals(listOf(Tile.DONE, Tile.CURRENT, Tile.PENDING, Tile.PENDING), tilesOf(2, 4))
        assertEquals(listOf(Tile.CURRENT), tilesOf(1, 1))
        assertFailsWith<IllegalArgumentException> { tilesOf(0, 3) }
        assertFailsWith<IllegalArgumentException> { tilesOf(4, 3) }
    }

    @Test
    fun theStampLandsFromLargeAndClearToItsRestingPose() {
        val start = stampPose(0f)
        val end = stampPose(1f)
        assertTrue(start.scale > 1.4f && start.alpha == 0f)
        assertEquals(StampPose(scale = 1f, alpha = 1f, rotation = STAMP_ROTATION), end)
        assertEquals(end, stampPose(2f), "clamped")
        assertTrue(stampPose(0.5f).scale in 1f..start.scale)
    }

    @Test
    fun theSpecimenCarriesOnlyDecorativeMachineReadableLines() {
        assertEquals(2, SPECIMEN_MRZ.size)
        for (line in SPECIMEN_MRZ) {
            assertEquals(30, line.length, "an ID-1 (TD1) line")
            assertTrue(line.all { it in 'A'..'Z' || it in '0'..'9' || it == '<' }, line)
        }
        assertEquals(85.60f / 53.98f, ID1_ASPECT)
    }

    @Test
    fun theSpecimenWordmarkIsTheOrganisationOrTheBuiltInBrandOnly() {
        assertEquals("SYNTHETIC ORG", specimenWordmark("Synthetic Org", builtIn = false))
        assertEquals("OPENVERIFY", specimenWordmark(null, builtIn = true))
        assertNull(specimenWordmark(null, builtIn = false), "an operator's flow never shows OpenVerify's name")
        assertNull(specimenWordmark("  ", builtIn = false))
    }
}
