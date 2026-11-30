package dev.openverify.sdk.ui.decor

import android.animation.ValueAnimator
import androidx.compose.material3.MaterialTheme
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onChildren
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.text.font.FontWeight
import dev.openverify.sdk.Appearance
import dev.openverify.sdk.flow.FakeFlowApi
import dev.openverify.sdk.flow.FlowState
import dev.openverify.sdk.model.ConsentStep
import dev.openverify.sdk.model.FileKind
import dev.openverify.sdk.model.InquiryStatus
import dev.openverify.sdk.ui.CaptureScreen
import dev.openverify.sdk.ui.CompletionScreen
import dev.openverify.sdk.ui.ConsentScreen
import dev.openverify.sdk.ui.FakeCaptureCamera
import dev.openverify.sdk.ui.OpenVerifyTheme
import dev.openverify.sdk.ui.scaffold.StepScaffold
import dev.openverify.sdk.ui.theme.Decorations
import dev.openverify.sdk.ui.theme.LocalDecorations
import dev.openverify.sdk.ui.theme.SessionLook
import dev.openverify.sdk.ui.theme.ThemeFixtures
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.GraphicsMode


/**
 * The identity's decorations on the SDK's screens (docs/tdd/android-visual-identity.tdd.md): each is
 * present where it belongs, each is invisible to a screen reader (no text, no description, no
 * children in the semantics tree), the accents follow an operator's primary, the type scale reaches
 * Material, and the stamp does not move when the system's animator duration scale is 0.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
internal class DecorationsUiTest {

    @get:Rule
    val rule = createComposeRule()

    @After
    fun restoreAnimators() = animatorDurationScale(1f)

    private fun assertHidden(tag: String) {
        rule.onNodeWithTag(tag, useUnmergedTree = true)
            .assertExists()
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.Text))
            .assert(SemanticsMatcher.keyNotDefined(SemanticsProperties.ContentDescription))
        // The tree an accessibility service reads: a decoration's own drawing replaces its children's semantics.
        rule.onNodeWithTag(tag).onChildren().assertCountEquals(0)
    }

    @Test
    fun `every screen has the guilloche band in its header, hidden from screen readers`() {
        rule.setContent { OpenVerifyTheme { StepScaffold(FlowState.Loading) {} } }

        assertHidden(DecorTags.GUILLOCHE)
    }

    @Test
    fun `the consent screen shows the specimen card, hidden from screen readers`() {
        val step = ConsentStep("consent", listOf("consent.biometric"), required = true)
        rule.setContent { OpenVerifyTheme { ConsentScreen(FlowState.Consent(step), onAccept = { _, _ -> }, onCancel = {}) } }

        assertHidden(DecorTags.SPECIMEN)
    }

    @Test
    fun `a capture shows its tiles and the mono count beside the photo's place in words`() {
        val state = FlowState.Capture(FakeFlowApi.DEFAULT_FLOW.steps[1], FileKind.BACK, index = 1, count = 2)
        rule.setContent {
            OpenVerifyTheme {
                CaptureScreen(state, FakeCaptureCamera(), { _, _, _ -> }, {}, {}, {}, {})
            }
        }

        assertHidden(DecorTags.TILES)
        rule.onNodeWithText("02/02").assertDoesNotExist()
    }

    @Test
    fun `completion lands the stamp, hidden from screen readers`() {
        rule.setContent { OpenVerifyTheme { CompletionScreen(FlowState.Completed(null, InquiryStatus.COMPLETED), onDone = {}) } }

        assertHidden(DecorTags.STAMP)
    }

    @Test
    fun `the stamp is still when the system turns animations off`() {
        animatorDurationScale(0f)
        var reduced: Boolean? = null
        rule.setContent { reduced = reduceMotion() }
        rule.waitForIdle()

        assertEquals(true, reduced)
    }

    @Test
    fun `the stamp moves when animations are on`() {
        var reduced: Boolean? = null
        rule.setContent { reduced = reduceMotion() }
        rule.waitForIdle()

        assertEquals(false, reduced)
    }

    @Test
    fun `the built-in theme's decorations are the identity's, an operator's follow its primary`() {
        var builtIn: Decorations? = null
        var operator: Decorations? = null
        var heading: FontWeight? = null
        rule.setContent {
            OpenVerifyTheme(appearance = Appearance.LIGHT) {
                builtIn = LocalDecorations.current
                heading = MaterialTheme.typography.headlineSmall.fontWeight
            }
            OpenVerifyTheme(SessionLook(theme = ThemeFixtures.theme()), appearance = Appearance.LIGHT) { operator = LocalDecorations.current }
        }
        rule.waitForIdle()

        assertEquals(Color(0xff2b7774), builtIn?.line)
        assertTrue(builtIn?.builtIn == true)
        assertEquals(Color(0xff0b6e4f), operator?.line)
        assertEquals(Color(0xff0b6e4f), operator?.stamp)
        assertFalse(operator?.builtIn == true)
        assertEquals(FontWeight.ExtraBold, heading)
    }
}

/** The system's animator duration scale, as "Remove animations" sets it (`ValueAnimator`'s hidden test setter). */
private fun animatorDurationScale(scale: Float) {
    ValueAnimator::class.java.getMethod("setDurationScale", Float::class.javaPrimitiveType).invoke(null, scale)
}
