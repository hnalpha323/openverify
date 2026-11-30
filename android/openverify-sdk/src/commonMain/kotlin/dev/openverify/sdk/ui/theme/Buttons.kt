package dev.openverify.sdk.ui.theme

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material3.ButtonColors
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/**
 * The SDK's buttons: Material 3's, with the theme's small corner (the session's radius, square-ish in
 * the built-in theme) instead of Material's pill, and a visible height of 48 dp, the touch target
 * itself. Every SDK screen draws its buttons through these.
 */

private val BUTTON_PADDING = PaddingValues(horizontal = 20.dp, vertical = 12.dp)

private val TEXT_BUTTON_PADDING = PaddingValues(horizontal = 12.dp, vertical = 12.dp)

/** A filled button, the screen's primary action. */
@Composable
internal fun Button(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    colors: ButtonColors = ButtonDefaults.buttonColors(),
    content: @Composable RowScope.() -> Unit,
) {
    androidx.compose.material3.Button(
        onClick = onClick,
        modifier = modifier.heightIn(min = 48.dp),
        enabled = enabled,
        shape = MaterialTheme.shapes.small,
        colors = colors,
        contentPadding = BUTTON_PADDING,
        content = content,
    )
}

/** An outlined button, a secondary action, with the theme's `control` outline. */
@Composable
internal fun OutlinedButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable RowScope.() -> Unit,
) {
    androidx.compose.material3.OutlinedButton(
        onClick = onClick,
        modifier = modifier.heightIn(min = 48.dp),
        enabled = enabled,
        shape = MaterialTheme.shapes.small,
        contentPadding = BUTTON_PADDING,
        content = content,
    )
}

/** A text button, the least prominent action (Cancel, Back). */
@Composable
internal fun TextButton(
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    content: @Composable RowScope.() -> Unit,
) {
    androidx.compose.material3.TextButton(
        onClick = onClick,
        modifier = modifier.heightIn(min = 48.dp),
        enabled = enabled,
        shape = MaterialTheme.shapes.small,
        contentPadding = TEXT_BUTTON_PADDING,
        content = content,
    )
}
