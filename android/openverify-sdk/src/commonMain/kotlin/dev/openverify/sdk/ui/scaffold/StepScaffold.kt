package dev.openverify.sdk.ui.scaffold

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import dev.openverify.sdk.flow.FlowState
import dev.openverify.sdk.ui.decor.GuillocheBand
import dev.openverify.sdk.ui.help.HelpSlot
import dev.openverify.sdk.ui.steps.ShareConsentWithdrawalsSlot
import dev.openverify.sdk.ui.theme.LocalOpenVerifyColors
import dev.openverify.sdk.ui.theme.LocalThemeBrand
import dev.openverify.sdk.ui.theme.ThemeBrand

/**
 * Wraps every step's content once, from the dispatcher (review F04), in the same frame on every
 * screen: the header above it (the guilloché band of the security-printing identity, with the theme's
 * brand over it when the theme has a logo; [BrandHeader], C198.3, C198.10), the content in the space
 * between, and the fixed help slot after it ([HelpSlot]: the help and privacy links and the language
 * selector; C197.4, C199.3; WCAG 3.2.6's consistent help). Every [state] gets the same frame, so the
 * slot never moves between steps. Each part reads what `OpenVerifyTheme` provides; outside it (a
 * screen composed alone) the content is shown alone.
 */
@Composable
internal fun StepScaffold(state: FlowState, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxSize()) {
        if (LocalOpenVerifyColors.current != null) Header(LocalThemeBrand.current)
        Box(Modifier.fillMaxWidth().weight(1f)) { content() }
        // C237.6 (Workflow 11A, clients-connect's hook): withdrawing an accepted share, under every later screen.
        ShareConsentWithdrawalsSlot(state)
        HelpSlot()
    }
}

/**
 * The header: the guilloché band, decorative and hidden from screen readers, with the brand header
 * over it when there is a brand, else alone at a slim height; a hairline under both.
 */
@Composable
private fun Header(brand: ThemeBrand?) {
    Box(Modifier.fillMaxWidth()) {
        GuillocheBand(Modifier.matchParentSize())
        if (brand != null) {
            BrandHeader(brand)
        } else {
            Column {
                Spacer(Modifier.fillMaxWidth().height(HEADER_BAND_HEIGHT))
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            }
        }
    }
}

/** The band's height on a screen without a brand. */
private val HEADER_BAND_HEIGHT = 36.dp
